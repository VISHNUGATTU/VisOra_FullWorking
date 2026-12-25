import express from 'express';
import {
  getAdminLogs,
  getFacultyLogs,
  getStudentLogs,
  deleteLogById,
  deleteAdminLogs,
  deleteFacultyLogs,
  deleteStudentLogs,
  createLog
} from '../controllers/logController.js';
import authAdmin from '../middlewares/authAdmin.js';
import { facultyAuth } from '../middlewares/authFaculty.js';
import { studentAuth } from '../middlewares/authStudent.js';
import { authAnyRole } from '../middlewares/authAnyRole.js';

const logRouter = express.Router();

// Manual log creation restricted to Admin
logRouter.post('/create', authAdmin, createLog);

// Role-scoped log retrieval (strict per-user isolation for Faculty & Student)
logRouter.get('/admin', authAdmin, getAdminLogs);
logRouter.get('/faculty', facultyAuth, getFacultyLogs);
logRouter.get('/student', studentAuth, getStudentLogs);

// Role-scoped bulk log clearing (Faculty & Student clear ONLY their own logs!)
logRouter.delete('/admin', authAdmin, deleteAdminLogs);
logRouter.delete('/faculty', facultyAuth, deleteFacultyLogs);
logRouter.delete('/student', studentAuth, deleteStudentLogs);

// Single log deletion (owner OR Admin enforced in controller)
logRouter.delete('/:id', authAnyRole, deleteLogById);

export default logRouter;
