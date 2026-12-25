import FacultySchedule from "../models/FacultySchedule.js";
import Attendance from "../models/Attendance.js";
import Student from "../models/Student.js";
import Faculty from "../models/Faculty.js";
import neuralService from "../services/neuralService.js";
import telegramService from "../services/telegramService.js";
import { logAction } from "../configs/logger.js";
import { commitClassAttendance, normalizeDate } from "../utils/attendanceSync.js";
import crypto from "crypto";

/**
 * End-of-Day (EOD) Auto-Finalization Worker (Patent Claim 6, 7 & 10h).
 * Scans FacultySchedule bucket documents for classes held today where faculty
 * did not perform manual overrides, retrieves the accumulated neural session
 * buffer, and atomically commits attendance to permanent institutional records.
 */
let lastExecutedDate = null;
let eodInFlightPromise = null;

export const runEODFinalization = async (customDate = null) => {
  if (eodInFlightPromise) {
    return eodInFlightPromise;
  }

  eodInFlightPromise = (async () => {
    const attendanceDate = normalizeDate(customDate || new Date());
    const dateStr = attendanceDate.toISOString().slice(0, 10);
    const dayName = attendanceDate.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });

    console.log(`\n[*] [EODWorker] Starting End-of-Day Auto-Finalization for ${dayName}, ${dateStr}...`);

    // Bucket Pattern Query: find all FacultySchedule docs containing slots for `dayName`
    const scheduleDocs = await FacultySchedule.find({
      "timetable.day": dayName,
      isActive: { $ne: false }
    }).lean();

    // Flatten individual non-leisure class slots for today
    const todaySlots = [];
    for (const doc of scheduleDocs) {
      for (const slot of (doc.timetable || [])) {
        if (slot.day === dayName && slot.type !== "Leisure") {
          todaySlots.push({
            ...slot,
            facultyId: doc.faculty,
          });
        }
      }
    }

    console.log(`[*] [EODWorker] Found ${todaySlots.length} timetable slot(s) for ${dayName}.`);

    const results = {
      date: dateStr,
      day: dayName,
      totalScheduled: todaySlots.length,
      autoCommitted: 0,
      alreadyFinalized: 0,
      noNeuralData: 0,
      classes: []
    };

    const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
    const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);

    for (const slot of todaySlots) {
      const classId = slot._id;
      const branch = slot.branch;
      const year = Number(slot.year);
      const section = slot.section || String(slot.batch || "A");
      const subject = slot.subject;
      const slotType = slot.type || "Lecture";

      // Skip if attendance was already finalized today
      const existing = await Attendance.findOne({
        scheduleId: classId,
        date: { $gte: startOfDay, $lte: endOfDay }
      }).lean();

      if (existing) {
        results.alreadyFinalized++;
        results.classes.push({
          subject,
          classCode: `${branch}-${year}${section}`,
          status: "ALREADY_FINALIZED",
          mode: existing.consolidationMode || "MANUAL_OVERRIDE"
        });
        continue;
      }

      // Query Neural Engine temporary storage buffer for this class
      const neuralRes = await neuralService.getConsolidatedAttendance({
        branch,
        year,
        section,
        subject
      });

      if (!neuralRes.success || !neuralRes.data?.found) {
        results.noNeuralData++;
        results.classes.push({
          subject,
          classCode: `${branch}-${year}${section}`,
          status: "NO_NEURAL_DATA_SKIPPED"
        });
        continue;
      }

      const summary = neuralRes.data.summary;
      const students = await Student.find({
        branch,
        year,
        section,
        isGraduated: false
      }).select("_id rollno name").lean();

      if (!students.length) {
        results.noNeuralData++;
        continue;
      }

      const verifiedRollSet = new Set(
        (summary.present_students || []).map((s) => (s.rollno || "").toUpperCase())
      );
      const verifiedIdSet = new Set(
        (summary.present_students || []).map((s) => String(s.student_id || ""))
      );

      const absentStudentIds = [];
      const absentRollNos = [];

      students.forEach((std) => {
        const isVerified =
          (std.rollno && verifiedRollSet.has(std.rollno.toUpperCase())) ||
          verifiedIdSet.has(String(std._id));
        if (!isVerified) {
          absentStudentIds.push(std._id);
          if (std.rollno) absentRollNos.push(std.rollno);
        }
      });

      const presentCount = students.length - absentStudentIds.length;
      const absentCount = absentStudentIds.length;

      const verificationPayload = `${classId}_${dateStr}_${presentCount}_${absentCount}`;
      const cryptographicSignature = crypto
        .createHash("sha256")
        .update(verificationPayload)
        .digest("hex")
        .slice(0, 16);

      // Atomic, race-free attendance commit & student subject delta sync
      await commitClassAttendance({
        scheduleId: classId,
        facultyId: slot.facultyId,
        date: attendanceDate,
        branch,
        year,
        section,
        subject,
        type: slotType,
        students,
        absentIds: absentStudentIds,
        consolidationMode: "EOD_AUTO_COMMIT",
        isConsolidated: true,
        telegramDispatched: true,
        cryptographicSignature,
      });

      const faculty = await Faculty.findById(slot.facultyId).select("name").lean();

      try {
        await telegramService.sendAttendanceReport({
          subject,
          branch,
          year,
          section,
          facultyName: faculty?.name || "Faculty Member",
          presentCount,
          absentCount,
          totalStudents: students.length,
          absentRollNumbers: absentRollNos,
          randomOffsetMin: summary.random_offset_min || 15,
          date: dateStr,
          timeSlot: slot.startTime && slot.endTime ? `${slot.startTime} - ${slot.endTime}` : "Scheduled Slot"
        });
      } catch (tgErr) {
        console.warn("[EODWorker] Telegram dispatch skipped:", tgErr.message);
      }

      // Log with schema-valid 'System' role
      await logAction({
        actionType: "EOD_AUTO_FINALIZATION",
        title: "End-of-Day Auto-Commit Executed",
        message: `Patent Claim 7 auto-finalized ${subject} (${branch}-${year}${section}): ${presentCount} Present, ${absentCount} Absent.`,
        actor: { role: "System", name: "VisOra EOD Worker" },
        metadata: {
          scheduleId: classId,
          date: dateStr,
          presentCount,
          absentCount,
          cryptographicSignature,
          patentRef: "202641036876"
        }
      });

      results.autoCommitted++;
      results.classes.push({
        subject,
        classCode: `${branch}-${year}${section}`,
        status: "EOD_AUTO_COMMITTED",
        presentCount,
        absentCount,
        cryptographicSignature
      });
    }

    console.log(
      `[+] [EODWorker] Auto-Finalization complete: ${results.autoCommitted} committed, ${results.alreadyFinalized} already finalized.`
    );
    return results;
  })();

  try {
    return await eodInFlightPromise;
  } finally {
    eodInFlightPromise = null;
  }
};

/**
 * Initializes the background scheduler checking once every 60 seconds for 23:59 EOD window.
 */
export const initEODWorker = () => {
  console.log("[+] [EODWorker] Initializing VisOra End-of-Day Auto-Commit Scheduler (Patent Claim 6, 7 & 10h)...");

  setInterval(async () => {
    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const todayStr = now.toISOString().slice(0, 10);

    if (hours === 23 && minutes === 59 && lastExecutedDate !== todayStr) {
      lastExecutedDate = todayStr;
      try {
        await runEODFinalization(todayStr);
      } catch (err) {
        console.error("[!] [EODWorker] Error during automatic EOD finalization:", err.message);
      }
    }
  }, 60000).unref();
};

export default { runEODFinalization, initEODWorker };
