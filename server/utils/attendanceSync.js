import Attendance from "../models/Attendance.js";
import Student from "../models/Student.js";

/**
 * Escapes special RegExp characters in user-supplied search queries to prevent
 * MongoDB 500 regex syntax errors (e.g., searching "C++" or "(test") and ReDoS.
 */
export const escapeRegex = (str = "") =>
  String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Normalizes any date string / Date object to UTC midnight (`00:00:00.000Z`)
 * so attendance lookups and unique `(scheduleId, date)` indexes stay consistent.
 */
export const normalizeDate = (dateInput) => {
  if (!dateInput) {
    const now = new Date();
    now.setUTCHours(0, 0, 0, 0);
    return now;
  }
  const str = typeof dateInput === "string" ? dateInput.trim() : "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return new Date(`${str}T00:00:00.000Z`);
  }
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setUTCHours(0, 0, 0, 0);
    return fallback;
  }
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

/**
 * Per-`(scheduleId, date)` in-process async mutex so concurrent double-clicks or
 * simultaneous Faculty + EOD Worker commits for the SAME lecture serialize cleanly.
 * Different lectures / classrooms proceed in full parallel!
 */
const activeClassLocks = new Map();

export const withClassLock = async (lockKey, fn) => {
  const prev = activeClassLocks.get(lockKey) || Promise.resolve();
  let release;
  const next = new Promise((resolve) => {
    release = resolve;
  });
  const queued = prev.then(() => next);
  activeClassLocks.set(lockKey, queued);

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (activeClassLocks.get(lockKey) === queued) {
      activeClassLocks.delete(lockKey);
    }
  }
};

/**
 * Builds an atomic MongoDB aggregation-pipeline update for a single student's
 * `(subject, deltaTotal, deltaPresent)`.
 *
 * WHY THIS IS CRITICAL FOR MULTI-USER CONCURRENCY:
 * Replacing the entire `attendanceRecord` array via `$set: { attendanceRecord: [...] }`
 * causes a classic lost-update race condition when Faculty A marks "Data Structures"
 * and Faculty B marks "Operating Systems" for the SAME student cohort simultaneously.
 *
 * This pipeline executes atomically inside MongoDB's per-document write lock:
 *   1. Updates ONLY the matching subject element (or appends it if missing).
 *   2. Clamps `presentClasses` to `[0, totalClasses]` and `totalClasses >= 0`.
 *   3. Recomputes `attendanceSummary` (`totalClasses`, `presentClasses`, `percentage`)
 *      from the updated `attendanceRecord` array in the exact same atomic operation.
 */
export const buildAtomicSubjectDeltaPipeline = ({ subject, deltaTotal = 0, deltaPresent = 0 }) => {
  const cleanSubject = String(subject || "General").trim();
  const lowerSubject = cleanSubject.toLowerCase();

  return [
    // Stage 1: Ensure attendanceRecord is an array
    {
      $set: {
        attendanceRecord: { $ifNull: ["$attendanceRecord", []] },
      },
    },
    // Stage 2: Update matching subject entry OR append new entry if not present yet
    {
      $set: {
        attendanceRecord: {
          $let: {
            vars: {
              hasMatch: {
                $gt: [
                  {
                    $size: {
                      $filter: {
                        input: "$attendanceRecord",
                        as: "rec",
                        cond: {
                          $eq: [
                            { $toLower: { $trim: { input: { $ifNull: ["$$rec.subject", ""] } } } },
                            lowerSubject,
                          ],
                        },
                      },
                    },
                  },
                  0,
                ],
              },
            },
            in: {
              $cond: {
                if: "$$hasMatch",
                then: {
                  $map: {
                    input: "$attendanceRecord",
                    as: "rec",
                    in: {
                      $cond: {
                        if: {
                          $eq: [
                            { $toLower: { $trim: { input: { $ifNull: ["$$rec.subject", ""] } } } },
                            lowerSubject,
                          ],
                        },
                        then: {
                          $let: {
                            vars: {
                              newTotal: {
                                $max: [0, { $add: [{ $ifNull: ["$$rec.totalClasses", 0] }, deltaTotal] }],
                              },
                              rawPresent: {
                                $add: [{ $ifNull: ["$$rec.presentClasses", 0] }, deltaPresent],
                              },
                            },
                            in: {
                              $let: {
                                vars: {
                                  clampedPresent: {
                                    $max: [0, { $min: ["$$newTotal", "$$rawPresent"] }],
                                  },
                                },
                                in: {
                                  $mergeObjects: [
                                    "$$rec",
                                    {
                                      totalClasses: "$$newTotal",
                                      presentClasses: "$$clampedPresent",
                                      percentage: {
                                        $cond: [
                                          { $gt: ["$$newTotal", 0] },
                                          {
                                            $round: [
                                              { $multiply: [{ $divide: ["$$clampedPresent", "$$newTotal"] }, 100] },
                                              2,
                                            ],
                                          },
                                          100,
                                        ],
                                      },
                                    },
                                  ],
                                },
                              },
                            },
                          },
                        },
                        else: "$$rec",
                      },
                    },
                  },
                },
                else: {
                  $let: {
                    vars: {
                      initTotal: Math.max(0, deltaTotal),
                      initPresent: Math.max(0, Math.min(Math.max(0, deltaTotal), deltaPresent)),
                    },
                    in: {
                      $concatArrays: [
                        "$attendanceRecord",
                        [
                          {
                            subject: cleanSubject,
                            totalClasses: "$$initTotal",
                            presentClasses: "$$initPresent",
                            percentage: {
                              $cond: [
                                { $gt: ["$$initTotal", 0] },
                                {
                                  $round: [
                                    { $multiply: [{ $divide: ["$$initPresent", "$$initTotal"] }, 100] },
                                    2,
                                  ],
                                },
                                100,
                              ],
                            },
                          },
                        ],
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    // Stage 3: Atomically recompute attendanceSummary from updated attendanceRecord
    {
      $set: {
        attendanceSummary: {
          $let: {
            vars: {
              totals: {
                $reduce: {
                  input: "$attendanceRecord",
                  initialValue: { total: 0, present: 0 },
                  in: {
                    total: { $add: ["$$value.total", { $ifNull: ["$$this.totalClasses", 0] }] },
                    present: { $add: ["$$value.present", { $ifNull: ["$$this.presentClasses", 0] }] },
                  },
                },
              },
            },
            in: {
              totalClasses: "$$totals.total",
              presentClasses: "$$totals.present",
              percentage: {
                $cond: [
                  { $gt: ["$$totals.total", 0] },
                  {
                    $round: [
                      { $multiply: [{ $divide: ["$$totals.present", "$$totals.total"] }, 100] },
                      2,
                    ],
                  },
                  100,
                ],
              },
            },
          },
        },
      },
    },
  ];
};

/**
 * Atomically upserts an Attendance document and updates affected students' cumulative
 * subject and overall counters with zero double-counting and zero multi-subject lost updates.
 */
export const commitClassAttendance = async ({
  scheduleId,
  facultyId,
  date,
  branch,
  year,
  section,
  subject,
  type = "Lecture",
  students,
  absentIds,
  consolidationMode = "MANUAL_OVERRIDE",
  isConsolidated = true,
  telegramDispatched = false,
  cryptographicSignature = "",
}) => {
  const attendanceDate = normalizeDate(date);
  const classWeight = type === "Lab" ? 3 : 1;
  const newAbsentSet = new Set(absentIds.map((id) => String(id)));
  const uniqueAbsentIds = Array.from(newAbsentSet);
  const lockKey = `${String(scheduleId)}:${attendanceDate.toISOString()}`;

  return withClassLock(lockKey, async () => {
    const updateDoc = {
      facultyId,
      branch,
      year: Number(year),
      section: String(section),
      subject,
      type,
      absentees: uniqueAbsentIds,
      isConsolidated,
      consolidationMode,
      telegramDispatched,
      ...(cryptographicSignature ? { cryptographicSignature } : {}),
      patentRef: "202641036876",
    };

    // Atomic upsert returning the PREVIOUS document (null if brand-new session)
    let prevDoc = null;
    try {
      prevDoc = await Attendance.findOneAndUpdate(
        { scheduleId, date: attendanceDate },
        { $set: updateDoc },
        { upsert: true, new: false }
      ).lean();
    } catch (err) {
      // Handle rare cross-process concurrent upsert E11000 cleanly by retrying update
      if (err && err.code === 11000) {
        prevDoc = await Attendance.findOneAndUpdate(
          { scheduleId, date: attendanceDate },
          { $set: updateDoc },
          { upsert: false, new: false }
        ).lean();
      } else {
        throw err;
      }
    }

    const isUpdate = Boolean(prevDoc);
    const oldAbsentSet = new Set((prevDoc?.absentees || []).map((id) => String(id)));

    const bulkOps = [];
    for (const student of students) {
      const sid = String(student._id);
      const isNowAbsent = newAbsentSet.has(sid);

      let deltaTotal = 0;
      let deltaPresent = 0;

      if (!isUpdate) {
        deltaTotal = classWeight;
        deltaPresent = isNowAbsent ? 0 : classWeight;
      } else {
        const wasAbsent = oldAbsentSet.has(sid);
        if (wasAbsent && !isNowAbsent) {
          deltaPresent = classWeight;
        } else if (!wasAbsent && isNowAbsent) {
          deltaPresent = -classWeight;
        } else {
          // Status unchanged for this student on re-save -> no delta needed!
          continue;
        }
      }

      bulkOps.push({
        updateOne: {
          filter: { _id: student._id },
          update: buildAtomicSubjectDeltaPipeline({
            subject,
            deltaTotal,
            deltaPresent,
          }),
        },
      });
    }

    if (bulkOps.length > 0) {
      await Student.bulkWrite(bulkOps, { ordered: false });
    }

    return { isUpdate, attendanceDate, classWeight, updatedStudentsCount: bulkOps.length };
  });
};
