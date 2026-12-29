"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, PlayCircle } from "lucide-react";

interface YouTubePlayerTrackerProps {
  enrollmentId: string;
  lessonId: string;
  courseVersionNumber: number;
  youtubeVideoId: string;
  initialCoveragePct?: number;
  initialResumeSec?: number;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement | string,
        opts: {
          videoId: string;
          playerVars?: Record<string, unknown>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState: { PLAYING: number; PAUSED: number; ENDED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  getCurrentTime(): number;
  getDuration(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  destroy(): void;
}

export function YouTubePlayerTracker({
  enrollmentId,
  lessonId,
  courseVersionNumber,
  youtubeVideoId,
  initialCoveragePct = 0,
  initialResumeSec = 0,
}: YouTubePlayerTrackerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const lastReportedPosRef = useRef<number>(initialResumeSec);
  const [coveragePct, setCoveragePct] = useState(initialCoveragePct);
  const [gatePassed, setGatePassed] = useState(initialCoveragePct >= 90);
  const [statusMsg, setStatusMsg] = useState<string>("Ready");

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | null = null;

    async function sendHeartbeat(
      eventType: "heartbeat" | "pause" | "ended" | "visibility_hidden"
    ) {
      const player = playerRef.current;
      if (!player) return;
      const current = player.getCurrentTime();
      const duration = player.getDuration();
      if (!duration || duration <= 0) return;

      const startSec = lastReportedPosRef.current;
      const endSec = current;
      lastReportedPosRef.current = current;

      try {
        const res = await fetch("/api/learning/video-progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            enrollmentId,
            lessonId,
            courseVersionNumber,
            segmentStartSec: Math.min(startSec, endSec),
            segmentEndSec: Math.max(startSec, endSec),
            currentPositionSec: current,
            durationSec: duration,
            eventType,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setCoveragePct(data.coveragePct);
          setGatePassed(data.videoGatePassed);
          setStatusMsg(
            data.skippedReason
              ? "Seek jump ignored — watch continuously for credit."
              : `Saved (${data.coveragePct}%)`
          );
        }
      } catch {
        setStatusMsg("Network offline — will retry on next heartbeat.");
      }
    }

    function initPlayer() {
      if (!containerRef.current || !window.YT?.Player) return;
      playerRef.current = new window.YT.Player(containerRef.current, {
        videoId: youtubeVideoId,
        playerVars: { rel: 0, modestbranding: 1 },
        events: {
          onReady: (e) => {
            if (initialResumeSec > 2) {
              e.target.seekTo(initialResumeSec, true);
            }
          },
          onStateChange: (e) => {
            if (e.data === window.YT?.PlayerState.PLAYING) {
              lastReportedPosRef.current = e.target.getCurrentTime();
              if (!intervalId) {
                intervalId = setInterval(() => {
                  if (document.visibilityState === "visible") {
                    void sendHeartbeat("heartbeat");
                  }
                }, 15000);
              }
            } else if (e.data === window.YT?.PlayerState.PAUSED) {
              if (intervalId) clearInterval(intervalId);
              intervalId = null;
              void sendHeartbeat("pause");
            } else if (e.data === window.YT?.PlayerState.ENDED) {
              if (intervalId) clearInterval(intervalId);
              intervalId = null;
              void sendHeartbeat("ended");
            }
          },
        },
      });
    }

    if (window.YT?.Player) {
      initPlayer();
    } else {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      window.onYouTubeIframeAPIReady = initPlayer;
      document.body.appendChild(tag);
    }

    const onVisChange = () => {
      if (document.visibilityState === "hidden") {
        void sendHeartbeat("visibility_hidden");
      }
    };
    document.addEventListener("visibilitychange", onVisChange);

    return () => {
      if (intervalId) clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisChange);
      playerRef.current?.destroy();
    };
  }, [courseVersionNumber, enrollmentId, initialResumeSec, lessonId, youtubeVideoId]);

  return (
    <div className="space-y-3">
      <div className="aspect-video w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-black">
        <div ref={containerRef} className="h-full w-full" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-white p-3 text-sm">
        <div className="flex items-center gap-2">
          {gatePassed ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          ) : (
            <PlayCircle className="h-5 w-5 text-[var(--brand-primary)]" />
          )}
          <span className="font-semibold">
            Distinct Watched Coverage: {coveragePct}% (Required ≥ 90%)
          </span>
        </div>
        <span className="text-xs text-[var(--text-muted)]">{statusMsg}</span>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong>Tracking Notice:</strong> Official YouTube embed is used. Skipping ahead does not
          award credit. Unlisted YouTube links are not strictly private and playback events do not
          guarantee physical attention.
        </p>
      </div>
    </div>
  );
}
