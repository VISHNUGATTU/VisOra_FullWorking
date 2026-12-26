import express from "express";
import {
  loginFaculty,
  isFacultyAuth,
  logoutFaculty,
  addFaculty,
  searchFaculty,
  updateFaculty,
  deleteFacultyById,
  addScheduleSlot,
  getMySchedule,
  deleteSchedule,
  updateFacultyProfile,
  getStudentsBySection,
  markAttendance,
  getSectionAnalytics,
  getAttendanceStatus,
  getFacultyClasses,
  changeFacultyPassword,
  notifyDefaultersEmail,
  markNeuralAttendance,
  getNeuralEngineStatus,
  getAllFacultyList,
  scheduleNeuralTrigger,
  getNeuralScheduledSlots,
  reactivateNeuralSession,
  createNeuralAuditSession,
  proxyNeuralAuditFrame,
  proxyNeuralAuditTiled,
  getSessionPresenceBreakdown,
  getNeuralConsolidatedAttendance,
  sendTelegramAttendanceReport,
  triggerEODFinalization,
  resolveDispute
} from "../controllers/facultyController.js";

import { facultyAuth } from "../middlewares/authFaculty.js";
import authAdmin from "../middlewares/authAdmin.js";
import { authAnyRole } from "../middlewares/authAnyRole.js";
import { upload } from "../configs/multer.js";
import { authRateLimiter } from "../middlewares/rateLimiter.js";

const facultyRouter = express.Router();

facultyRouter.post("/login", authRateLimiter, loginFaculty);
facultyRouter.get("/is-auth", facultyAuth, isFacultyAuth);
facultyRouter.post("/logout", facultyAuth, logoutFaculty);
facultyRouter.post("/add", authAdmin, upload.single("image"), addFaculty);
facultyRouter.get("/search", authAnyRole, searchFaculty);
facultyRouter.put("/update/:facultyId", authAdmin, upload.single("image"), updateFaculty);
facultyRouter.post("/change-password", facultyAuth, changeFacultyPassword);
facultyRouter.delete("/delete/:facultyId", authAdmin, deleteFacultyById);
facultyRouter.post("/add-schedule", facultyAuth, addScheduleSlot);
facultyRouter.get("/schedule", facultyAuth, getMySchedule);
facultyRouter.delete("/schedule/:id", facultyAuth, deleteSchedule);
facultyRouter.put("/update-profile", facultyAuth, upload.single("image"), updateFacultyProfile);
facultyRouter.get("/students-by-section", facultyAuth, getStudentsBySection);
facultyRouter.post("/mark-attendance", facultyAuth, markAttendance);
facultyRouter.get("/analytics", facultyAuth, getSectionAnalytics);
facultyRouter.get("/attendance-status", facultyAuth, getAttendanceStatus);
facultyRouter.get("/classes", facultyAuth, getFacultyClasses);
facultyRouter.get("/all", facultyAuth, getAllFacultyList);
facultyRouter.post("/notify-email", facultyAuth, notifyDefaultersEmail);
facultyRouter.post("/auto-attendance", facultyAuth, markNeuralAttendance);
facultyRouter.get("/engine-status", facultyAuth, getNeuralEngineStatus);
facultyRouter.post("/schedule-neural-trigger", facultyAuth, scheduleNeuralTrigger);
facultyRouter.get("/neural-scheduled-slots", facultyAuth, getNeuralScheduledSlots);
facultyRouter.post("/reactivate-session", facultyAuth, reactivateNeuralSession);
facultyRouter.post("/neural/session/create", facultyAuth, createNeuralAuditSession);
facultyRouter.post("/neural/audit-frame", facultyAuth, proxyNeuralAuditFrame);
facultyRouter.post("/neural/audit-tiled", facultyAuth, proxyNeuralAuditTiled);
facultyRouter.get("/session-presence/:sessionId", facultyAuth, getSessionPresenceBreakdown);
facultyRouter.get("/neural-consolidated-attendance", facultyAuth, getNeuralConsolidatedAttendance);
facultyRouter.post("/send-telegram-report", facultyAuth, sendTelegramAttendanceReport);
facultyRouter.post("/eod-finalize", facultyAuth, triggerEODFinalization);
facultyRouter.post("/resolve-dispute", facultyAuth, resolveDispute);

export default facultyRouter;
