import express from 'express';
import {
  createNotification,
  getAdminNotifications,
  getFacultyNotifications,
  getStudentNotifications,
  markAsRead,
  markAllReadByRole,
  deleteNotificationById,
  getNotificationHistory
} from '../controllers/notificationController.js';

import authAdmin from '../middlewares/authAdmin.js';
import { facultyAuth } from '../middlewares/authFaculty.js';
import { studentAuth } from '../middlewares/authStudent.js';
import { authAnyRole } from '../middlewares/authAnyRole.js';

const notificationRouter = express.Router();

// --- ADMIN ROUTES ---
notificationRouter.get('/admin', authAdmin, getAdminNotifications);
notificationRouter.get('/admin-history', authAdmin, getNotificationHistory);
notificationRouter.post('/create', authAdmin, createNotification);

// --- FACULTY ROUTES ---
notificationRouter.get('/faculty', facultyAuth, getFacultyNotifications);
notificationRouter.get('/faculty/history', facultyAuth, getNotificationHistory);
notificationRouter.post('/faculty/create', facultyAuth, createNotification);

// --- STUDENT ROUTES ---
notificationRouter.get('/student', studentAuth, getStudentNotifications);
notificationRouter.get('/student/history', studentAuth, getNotificationHistory);
notificationRouter.post('/student/create', studentAuth, createNotification);

// --- SHARED ACTIONS ---
notificationRouter.put('/read-all', authAdmin, markAllReadByRole);
notificationRouter.put('/read/:id', authAdmin, markAsRead);
notificationRouter.put('/faculty/read/:id', facultyAuth, markAsRead);
notificationRouter.put('/faculty/read-all', facultyAuth, markAllReadByRole);
notificationRouter.put('/student/read/:id', studentAuth, markAsRead);
notificationRouter.put('/student/read-all', studentAuth, markAllReadByRole);

// Allow any authenticated role to delete their own sent notifications (Admin can delete any)
notificationRouter.delete('/:id', authAnyRole, deleteNotificationById);

export default notificationRouter;
