import express from 'express';
import {
  createReport,
  getAdminReports,
  getFacultyReports,
  getSystemReports,
  deleteReportById,
  deleteAdminReports,
  deleteFacultyReports,
  getReports
} from '../controllers/reportController.js';
import { upload } from '../configs/multer.js';
import authAdmin from '../middlewares/authAdmin.js';
import { authAnyRole } from '../middlewares/authAnyRole.js';

const reportRouter = express.Router();

// Any authenticated user can upload a report or view their own inbox/sent reports
reportRouter.post('/create', authAnyRole, upload.single('file'), createReport);
reportRouter.get('/all', authAnyRole, getReports);

// Role-filtered institutional report listings (Admin governance)
reportRouter.get('/admin', authAdmin, getAdminReports);
reportRouter.get('/faculty', authAdmin, getFacultyReports);
reportRouter.get('/system', authAdmin, getSystemReports);

// Bulk deletions restricted strictly to Admin
reportRouter.delete('/admin', authAdmin, deleteAdminReports);
reportRouter.delete('/faculty', authAdmin, deleteFacultyReports);

// Single report deletion: owner OR Admin (enforced via verified JWT in controller)
reportRouter.delete('/:id', authAnyRole, deleteReportById);

export default reportRouter;
