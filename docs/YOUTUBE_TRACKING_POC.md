# YouTube Embedded Video Tracking — Proof of Concept & Limitations

**Document Status:** Verified in Phase 02 (`src/modules/learning/video.ts` & `src/components/youtube-player-tracker.tsx`)

---

## 1. Official API & Integration Method

SENU Training Academy embeds company-authorized **unlisted YouTube videos** exclusively through the **official YouTube IFrame Player API** (`https://www.youtube.com/iframe_api` loaded in CSP-permitted origins).
- **No scraping, downloading, or control circumvention:** The LMS never hosts video binaries, never strips YouTube controls/branding/ads, and never proxies media streams.
- **Supported Events Used:** `onReady`, `onStateChange` (`PLAYING=1`, `PAUSED=2`, `ENDED=0`, `BUFFERING=3`), `getCurrentTime()`, `getDuration()`, and `seekTo(resumePositionSec)` on return.

---

## 2. Server-Side Credible Viewing Coverage Algorithm

1. **Periodic Heartbeats:** While `playerState === PLAYING` and the browser tab is visible (`document.visibilityState === "visible"`), the client reports bounded `[segmentStartSec, segmentEndSec]` windows every ~15 seconds (and on `pause`, `ended`, or `visibility_hidden`).
2. **Anti-Skip Validation:** Any single heartbeat claiming a delta `> 45 seconds` (e.g., jumping from `0:05` to `9:55`) is **ignored** (`IMPLAUSIBLE_SEEK_JUMP_IGNORED`) and adds `0%` credit.
3. **Anti-Replay Double-Counting:** The server merges all valid intervals via `mergeWatchedIntervals()` into non-overlapping sorted ranges. Rewatching `0:00–2:00` five times still counts as exactly `120 seconds` of distinct coverage.
4. **Strict 90% Gate:** Gate 1 passes **only** when every required video lesson in the learner's enrolled course version reaches `distinctWatchedSec / durationSec >= 90%` (`89.9%` remains incomplete).
5. **Ownership & Version Isolation:** Every heartbeat verifies `enrollment.userId === actor.userId` and `enrollment.courseVersionNumber === payload.courseVersionNumber`.

---

## 3. Honest Accuracy Caveats & Known Limitations (Disclosed to Owner)

Per Master Prompt & Development Prompt 02, the following technical limitations are explicitly disclosed and surfaced in the UI:
1. **Unlisted YouTube URLs are not private:** Anyone who copies an unlisted link can view it outside the LMS.
2. **Client signals are not tamper-proof:** Because playback occurs in the learner's browser, a technically skilled user could script periodic valid heartbeats without physically watching.
3. **Observed playback ≠ physical attention:** Playing a video in an open visible tab does not prove the learner is looking at the screen.
4. **Network / Browser conditions:** Browser power-saving throttling, ad-blockers, or offline drops can delay heartbeats (mitigated by client retry + resume position).

**Test Media Assumption:** Phase 02 uses synthetic `TEST ONLY` metadata and permissible placeholder test video IDs until Senu Cabs & Tours approves and supplies official unlisted company YouTube links (`DEC-03`).
