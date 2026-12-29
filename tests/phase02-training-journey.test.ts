import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient } from "mongodb";
import { setTestDb } from "@/lib/db";
import { applyPhase01Indexes } from "@/lib/migrations";
import { clearDevSentEmails, getDevSentEmails } from "@/lib/email";
import {
  approveRegistration,
  completePasswordSetup,
  submitRegistration,
} from "@/modules/identity/service";
import { createCourse, publishCourse } from "@/modules/content/service";
import {
  createAssignmentRule,
  evaluateAutoAssignmentsForUser,
  listLearnerEnrollments,
} from "@/modules/assignments/service";
import { recordVideoProgress } from "@/modules/learning/video";
import {
  createQuestionBank,
  grantExtraExamAttempts,
  startExamAttempt,
  submitExamAttempt,
} from "@/modules/exams/service";
import {
  evaluatePracticalSubmission,
  submitPracticalEvidence,
} from "@/modules/practical/service";
import {
  decideFinalCourseCompletion,
  renderAuthorizedCertificatePdf,
} from "@/modules/completion/service";
import { createSupervisorDelegation } from "@/modules/organization/service";
import { listDomainEvents } from "@/modules/events/service";
import { ROLE_DEFAULT_PERMISSIONS, type AuthActor } from "@/modules/rbac/types";

let mongod: MongoMemoryServer;
let client: MongoClient;

const SUPER_ADMIN: AuthActor = {
  userId: "000000000000000000000001",
  lmsId: "LMS-000000",
  username: "root_admin",
  email: "root@example.invalid",
  fullName: "Test Super Admin",
  role: "SUPER_ADMIN",
  permissions: ROLE_DEFAULT_PERMISSIONS.SUPER_ADMIN,
  orgScope: { global: true },
  sessionId: "sess-root",
  sessionVersion: 1,
};

async function createActiveLearner(index: number, departmentId: string): Promise<AuthActor> {
  clearDevSentEmails();
  const reg = await submitRegistration({
    fullName: `Learner ${index}`,
    nic: `19960000${String(index).padStart(4, "0")}`,
    dob: "1996-03-10",
    profilePhotoFileId: `photo-${index}`,
    mobile: `+9477200${String(index).padStart(4, "0")}`,
    whatsapp: `+9477200${String(index).padStart(4, "0")}`,
    email: `p2learner${index}@example.invalid`,
    residentialAddress: `${index} Academy Rd, Colombo`,
    requestedUserType: "EMPLOYEE",
  });
  const approved = await approveRegistration(SUPER_ADMIN, reg.id, {
    role: "EMPLOYEE",
    departmentId,
    designationId: "CC_AGENT",
    employeeLevelId: "L1",
  });
  const token = decodeURIComponent(
    getDevSentEmails()[0].text.match(/token=([^\s]+)/)![1]
  );
  await completePasswordSetup(token, "LearnerPass@2026");

  return {
    userId: approved.userId,
    lmsId: approved.lmsId,
    username: approved.username,
    email: `p2learner${index}@example.invalid`,
    fullName: `Learner ${index}`,
    role: "EMPLOYEE",
    permissions: ROLE_DEFAULT_PERMISSIONS.EMPLOYEE,
    orgScope: {},
    sessionId: `sess-${index}`,
    sessionVersion: 1,
  };
}

describe("Phase 02 End-to-End Training Journey: Assignments -> Video 90% -> MCQ -> Practical -> Supervisor Gate 4 -> Certificate", () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    client = new MongoClient(mongod.getUri());
    await client.connect();
    const db = client.db("senu_lms_phase02_test");
    setTestDb(db);
    await applyPhase01Indexes(db, false);
  });

  beforeEach(async () => {
    const db = client.db("senu_lms_phase02_test");
    for (const c of await db.collections()) {
      await c.deleteMany({});
    }
  });

  afterAll(async () => {
    setTestDb(undefined);
    await client?.close();
    await mongod?.stop();
  });

  it("executes full 4-gate journey with negative guards, 89% vs 90% video, MCQ limits, scoped delegation, and PDF certificate", async () => {
    const learnerA = await createActiveLearner(1, "CALL_CENTER");
    const learnerB = await createActiveLearner(2, "CALL_CENTER");

    // 1. Create & publish Base Course + Dependent Course (prerequisite gated)
    const baseCourse = await createCourse(SUPER_ADMIN, {
      code: "TEST-BASE-01",
      title: { en: "[TEST ONLY] Senu Call Handling", si: "[TEST ONLY] ඇමතුම් හැසිරවීම" },
      description: { en: "Base course shell" },
      targetAudience: "CALL_CENTER",
      prerequisites: [],
      approvedLocales: ["en"],
      isTestPlaceholder: true,
      gatesConfig: {
        minVideoCoveragePct: 90,
        mcqRequired: true,
        mcqPassMarkPct: 50,
        mcqTimeLimitMinutes: 20,
        mcqMaxAttempts: 1,
        practicalRequired: true,
        supervisorApprovalRequired: true,
      },
      modules: [
        {
          id: "mod-1",
          order: 1,
          title: { en: "Module 1" },
          lessons: [
            {
              id: "vid-1",
              order: 1,
              type: "youtube",
              title: { en: "Intro Video" },
              requiredForCompletion: true,
              youtubeVideoId: "dQw4w9WgXcQ",
              durationSec: 100,
            },
          ],
        },
      ],
    });
    await publishCourse(SUPER_ADMIN, baseCourse.id);

    const advCourse = await createCourse(SUPER_ADMIN, {
      code: "TEST-ADV-02",
      title: { en: "[TEST ONLY] Advanced Quotations" },
      description: { en: "Requires Base Course" },
      targetAudience: "CALL_CENTER",
      prerequisites: ["TEST-BASE-01"],
      approvedLocales: ["en"],
      isTestPlaceholder: true,
      gatesConfig: {
        minVideoCoveragePct: 90,
        mcqRequired: true,
        mcqPassMarkPct: 70,
        mcqTimeLimitMinutes: 20,
        mcqMaxAttempts: 2,
        practicalRequired: true,
        supervisorApprovalRequired: true,
      },
      modules: [
        {
          id: "mod-adv",
          order: 1,
          title: { en: "Adv Module" },
          lessons: [
            {
              id: "vid-adv",
              order: 1,
              type: "youtube",
              title: { en: "Adv Video" },
              requiredForCompletion: true,
              youtubeVideoId: "dQw4w9WgXcQ",
              durationSec: 100,
            },
          ],
        },
      ],
    });
    await publishCourse(SUPER_ADMIN, advCourse.id);

    // 2. Auto-assignment rules + idempotency
    await createAssignmentRule(SUPER_ADMIN, {
      courseId: baseCourse.id,
      departmentId: "CALL_CENTER",
      designationId: "CC_AGENT",
      employeeLevelId: "L1",
      dueDays: 14,
      active: true,
    });
    await createAssignmentRule(SUPER_ADMIN, {
      courseId: advCourse.id,
      departmentId: "CALL_CENTER",
      dueDays: 30,
      active: true,
    });

    const firstEval = await evaluateAutoAssignmentsForUser(learnerA.userId);
    expect(firstEval.createdCount).toBe(2);
    // Idempotent second run creates 0 duplicates
    const secondEval = await evaluateAutoAssignmentsForUser(learnerA.userId);
    expect(secondEval.createdCount).toBe(0);

    const enrollments = await listLearnerEnrollments(learnerA);
    const baseEnroll = enrollments.find((e) => e.courseCode === "TEST-BASE-01")!;
    const advEnroll = enrollments.find((e) => e.courseCode === "TEST-ADV-02")!;

    // Prerequisite lock prevents Learner A from watching locked Advanced course directly
    await expect(
      recordVideoProgress(learnerA, {
        enrollmentId: advEnroll.id,
        lessonId: "vid-adv",
        courseVersionNumber: 1,
        segmentStartSec: 0,
        segmentEndSec: 15,
        currentPositionSec: 15,
        durationSec: 100,
        eventType: "heartbeat",
      })
    ).rejects.toThrow(/prerequisite/i);

    // 3. Video Tracking PoC: skip jump rejected, replay overlap deduplicated, 89% vs 90%
    const skipAttempt = await recordVideoProgress(learnerA, {
      enrollmentId: baseEnroll.id,
      lessonId: "vid-1",
      courseVersionNumber: 1,
      segmentStartSec: 0,
      segmentEndSec: 95, // Implausible 95s jump in 1 heartbeat
      currentPositionSec: 95,
      durationSec: 100,
      eventType: "heartbeat",
    });
    expect(skipAttempt.skippedReason).toBe("IMPLAUSIBLE_SEEK_JUMP_IGNORED");
    expect(skipAttempt.coveragePct).toBe(0);
    expect(skipAttempt.videoGatePassed).toBe(false);

    // Watch 0..30s twice (replay overlap must stay at 30%, NOT 60%)
    await recordVideoProgress(learnerA, {
      enrollmentId: baseEnroll.id,
      lessonId: "vid-1",
      courseVersionNumber: 1,
      segmentStartSec: 0,
      segmentEndSec: 30,
      currentPositionSec: 30,
      durationSec: 100,
      eventType: "heartbeat",
    });
    const replay = await recordVideoProgress(learnerA, {
      enrollmentId: baseEnroll.id,
      lessonId: "vid-1",
      courseVersionNumber: 1,
      segmentStartSec: 0,
      segmentEndSec: 30,
      currentPositionSec: 30,
      durationSec: 100,
      eventType: "replay",
    });
    expect(replay.coveragePct).toBe(30);
    expect(replay.replayCount).toBe(1);

    // Watch up to 89% (still below 90% gate!)
    await recordVideoProgress(learnerA, {
      enrollmentId: baseEnroll.id,
      lessonId: "vid-1",
      courseVersionNumber: 1,
      segmentStartSec: 30,
      segmentEndSec: 60,
      currentPositionSec: 60,
      durationSec: 100,
      eventType: "heartbeat",
    });
    const at89 = await recordVideoProgress(learnerA, {
      enrollmentId: baseEnroll.id,
      lessonId: "vid-1",
      courseVersionNumber: 1,
      segmentStartSec: 60,
      segmentEndSec: 89,
      currentPositionSec: 89,
      durationSec: 100,
      eventType: "heartbeat",
    });
    expect(at89.coveragePct).toBe(89);
    expect(at89.videoGatePassed).toBe(false);

    // Wrong learner cannot post video heartbeat for Learner A
    await expect(
      recordVideoProgress(learnerB, {
        enrollmentId: baseEnroll.id,
        lessonId: "vid-1",
        courseVersionNumber: 1,
        segmentStartSec: 89,
        segmentEndSec: 95,
        currentPositionSec: 95,
        durationSec: 100,
        eventType: "heartbeat",
      })
    ).rejects.toThrow(/forbidden/i);

    // MCQ blocked at 89% video
    await createQuestionBank(SUPER_ADMIN, {
      courseId: baseCourse.id,
      questionCountPerAttempt: 2,
      isTestPlaceholder: true,
      questions: [
        {
          id: "q1",
          stem: { en: "Test Question 1?" },
          options: [
            { id: "a", label: { en: "Option A" } },
            { id: "b", label: { en: "Option B" } },
          ],
          correctOptionId: "a",
          points: 1,
        },
        {
          id: "q2",
          stem: { en: "Test Question 2?" },
          options: [
            { id: "a", label: { en: "Option A" } },
            { id: "b", label: { en: "Option B" } },
          ],
          correctOptionId: "b",
          points: 1,
        },
      ],
    });
    await expect(startExamAttempt(learnerA, baseEnroll.id)).rejects.toThrow(
      /at least 90%/i
    );

    // Cross 90% boundary -> Gate 1 passes!
    const at92 = await recordVideoProgress(learnerA, {
      enrollmentId: baseEnroll.id,
      lessonId: "vid-1",
      courseVersionNumber: 1,
      segmentStartSec: 89,
      segmentEndSec: 92,
      currentPositionSec: 92,
      durationSec: 100,
      eventType: "ended",
    });
    expect(at92.coveragePct).toBe(92);
    expect(at92.videoGatePassed).toBe(true);

    // 4. MCQ Engine: answer keys stripped, fail attempt 1, hit limit, Admin grants extra attempt, pass attempt 2
    const attempt1 = await startExamAttempt(learnerA, baseEnroll.id);
    expect(attempt1.questions.length).toBe(2);
    // Ensure correctOptionId is NEVER leaked to learner DTO
    expect("correctOptionId" in attempt1.questions[0]).toBe(false);

    const failRes = await submitExamAttempt(learnerA, attempt1.attemptId, {
      q1: "b",
      q2: "a",
    });
    expect(failRes.scorePct).toBe(0);
    expect(failRes.passed).toBe(false);

    // Double submission blocked
    await expect(
      submitExamAttempt(learnerA, attempt1.attemptId, { q1: "a", q2: "b" })
    ).rejects.toThrow(/already been submitted/i);

    // Attempt limit (1) reached
    await expect(startExamAttempt(learnerA, baseEnroll.id)).rejects.toThrow(
      /maximum exam attempts/i
    );

    // Admin grants 1 extra attempt with rationale -> retry succeeds and passes!
    await grantExtraExamAttempts(SUPER_ADMIN, baseEnroll.id, {
      extraAttempts: 1,
      reason: "Network disruption during first attempt",
    });
    const attempt2 = await startExamAttempt(learnerA, baseEnroll.id);
    const passRes = await submitExamAttempt(learnerA, attempt2.attemptId, {
      q1: "a",
      q2: "b",
    });
    expect(passRes.scorePct).toBe(100);
    expect(passRes.passed).toBe(true);

    // 5. Practical & Scoped Supervisor Delegation + Premature Gate 4 block
    const unscopedSup: AuthActor = {
      userId: "sup-partner-only",
      lmsId: "LMS-800001",
      username: "sup_partner",
      email: "sup.partner@example.invalid",
      fullName: "Partner Supervisor",
      role: "SUPERVISOR",
      permissions: ROLE_DEFAULT_PERMISSIONS.SUPERVISOR,
      orgScope: { partnerGroupIds: ["PARTNER_PROG"] },
      sessionId: "s-p",
      sessionVersion: 1,
    };

    // Premature Gate 4 approval before practical passes must fail
    await expect(
      decideFinalCourseCompletion(SUPER_ADMIN, baseEnroll.id, {
        decision: "APPROVE",
        comments: "Trying premature approval",
      })
    ).rejects.toThrow(/mandatory gates incomplete/i);

    const pracSub = await submitPracticalEvidence(learnerA, {
      enrollmentId: baseEnroll.id,
      method: "roleplay",
      notes: "Completed booking roleplay",
      evidenceFileIds: [],
    });

    // Unscoped supervisor cannot evaluate Call Center learner
    await expect(
      evaluatePracticalSubmission(unscopedSup, pracSub.id, {
        criteriaScores: [{ criterion: "Greeting", passed: true }],
        grade: "A",
        comments: "Good",
        passed: true,
      })
    ).rejects.toThrow(/outside your authorized organizational scope/i);

    // Grant active temporary delegation to unscopedSup for CALL_CENTER
    const now = Date.now();
    const del = await createSupervisorDelegation(SUPER_ADMIN, {
      fromSupervisorId: "sup-cc",
      toSupervisorId: unscopedSup.userId,
      scopes: { departmentIds: ["CALL_CENTER"] },
      startAt: new Date(now - 60_000).toISOString(),
      endAt: new Date(now + 3600_000).toISOString(),
      reason: "Covering Call Center supervisor",
    });

    // Delegated supervisor evaluates practical -> PASS with delegationId recorded
    const pracEval = await evaluatePracticalSubmission(unscopedSup, pracSub.id, {
      criteriaScores: [{ criterion: "Booking SOP Roleplay", passed: true, score: 92 }],
      grade: "Distinction",
      comments: "Accurate handling",
      passed: true,
    });
    expect(pracEval.passed).toBe(true);
    expect(pracEval.delegationId).toBe(del.id);

    // 6. Gate 4 Final Approval -> Completed + Single Unique PDF Certificate
    const finalRes = await decideFinalCourseCompletion(unscopedSup, baseEnroll.id, {
      decision: "APPROVE",
      comments: "All 4 gates verified and approved.",
    });
    expect(finalRes.status).toBe("COMPLETED");
    expect(finalRes.certificateId).toBe("CERT-000001");

    // Duplicate final approval blocked
    await expect(
      decideFinalCourseCompletion(unscopedSup, baseEnroll.id, {
        decision: "APPROVE",
        comments: "Duplicate click",
      })
    ).rejects.toThrow(/already completed/i);

    // Learner A downloads valid PDF; Learner B is blocked (403)
    const pdf = await renderAuthorizedCertificatePdf(learnerA, finalRes.certificateId!);
    expect(Buffer.from(pdf.pdfBytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    await expect(
      renderAuthorizedCertificatePdf(learnerB, finalRes.certificateId!)
    ).rejects.toThrow(/outside your authorized organizational scope/i);

    // Durable domain events recorded truthfully as PENDING_DELIVERY
    const events = await listDomainEvents(20);
    expect(events.some((e) => e.type === "certificate.issued" && e.status === "PENDING_DELIVERY")).toBe(
      true
    );
  });
});
