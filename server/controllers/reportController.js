import Report from '../models/Report.js';
import { v2 as cloudinary } from 'cloudinary';
import path from 'path';
import crypto from 'crypto';

// Collision-free Cloudinary upload helper (safe under concurrent multi-user uploads with identical filenames)
const uploadStream = (file) => {
  return new Promise((resolve, reject) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const rawName = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || 'report';
    const uniqueSuffix = `${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: 'raw',
        folder: 'reports',
        public_id: `${rawName}_${uniqueSuffix}${ext}`,
        use_filename: false,
        unique_filename: false,
      },
      (err, result) => {
        if (err) return reject(err);
        resolve(result);
      }
    );
    stream.end(file.buffer);
  });
};

const isSafeExternalUrl = (url) => {
  try {
    const parsed = new URL(String(url).trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export const createReport = async (req, res) => {
  try {
    const { title, type, fileUrl, sentTo } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: "Report title is required." });
    }

    let fileData = {};

    const allowedMimeTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];

    if (req.file) {
      if (!allowedMimeTypes.includes(req.file.mimetype)) {
        return res.status(400).json({
          success: false,
          message: "Invalid file type. Only PDF, Word, and Excel files are allowed."
        });
      }

      const result = await uploadStream(req.file);
      fileData = {
        url: result.secure_url,
        publicId: result.public_id,
        fileName: req.file.originalname,
        fileType: req.file.mimetype,
        size: result.bytes
      };
    } else if (fileUrl) {
      if (!isSafeExternalUrl(fileUrl)) {
        return res.status(400).json({
          success: false,
          message: "Invalid link URL. Only http:// and https:// URLs are allowed."
        });
      }
      fileData = {
        url: String(fileUrl).trim(),
        fileName: 'External Link',
        fileType: 'link',
        size: 0
      };
    } else {
      return res.status(400).json({ success: false, message: "File or URL is required." });
    }

    // Derive authoritative author strictly from verified JWT middleware
    const author = {
      userId: req.userId,
      role: req.userRole || 'System',
      name: req.userName || 'User'
    };

    const newReport = await Report.create({
      title: String(title).trim(),
      type: String(type || 'OTHER').trim().toUpperCase(),
      file: fileData,
      sentTo: sentTo || 'All',
      generatedBy: author,
      status: 'Completed'
    });

    res.status(201).json({ success: true, message: "Report uploaded successfully", data: newReport });
  } catch (error) {
    console.error("Upload Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAdminReports = async (req, res) => {
  try {
    const reports = await Report.find({ 'generatedBy.role': 'Admin' })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.status(200).json({ success: true, count: reports.length, data: reports });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getFacultyReports = async (req, res) => {
  try {
    const reports = await Report.find({ 'generatedBy.role': 'Faculty' })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.status(200).json({ success: true, count: reports.length, data: reports });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getSystemReports = async (req, res) => {
  try {
    const reports = await Report.find({ 'generatedBy.role': 'System' })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.status(200).json({ success: true, count: reports.length, data: reports });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteReportById = async (req, res) => {
  try {
    const { id } = req.params;
    const authUserId = String(req.userId || '');
    const authRole = String(req.userRole || '').toLowerCase();

    if (!authUserId) {
      return res.status(401).json({ success: false, message: "Unauthorized." });
    }

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({ success: false, message: "Report not found." });
    }

    const reportOwnerId = report.generatedBy?.userId ? String(report.generatedBy.userId) : '';
    const isOwner = reportOwnerId && reportOwnerId === authUserId;
    const isAdmin = authRole === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Access Denied: You can only delete your own reports."
      });
    }

    if (report.file && report.file.publicId) {
      try {
        await cloudinary.uploader.destroy(report.file.publicId, { resource_type: 'raw' });
      } catch (cloudErr) {
        console.warn("[ReportDelete] Cloudinary cleanup skipped:", cloudErr.message);
      }
    }

    await Report.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: "Report deleted successfully" });
  } catch (error) {
    console.error("Delete Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Unified Fetching Logic for Inbox vs Sent (strictly scoped to verified JWT identity)
export const getReports = async (req, res) => {
  try {
    const { tab } = req.query;
    const userId = String(req.userId || '');
    const formattedRole = req.userRole || '';

    let query = {};
    if (tab === 'sent') {
      query = { 'generatedBy.userId': userId };
    } else {
      query = {
        'generatedBy.userId': { $ne: userId },
        $or: [
          { sentTo: 'All' },
          { sentTo: formattedRole },
          { sentTo: userId }
        ]
      };
    }

    const reports = await Report.find(query)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.status(200).json({ success: true, data: reports });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteAdminReports = async (req, res) => {
  try {
    const result = await Report.deleteMany({ 'generatedBy.role': 'Admin' });
    res.status(200).json({ success: true, message: `Deleted ${result.deletedCount} Admin reports` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteFacultyReports = async (req, res) => {
  try {
    const result = await Report.deleteMany({ 'generatedBy.role': 'Faculty' });
    res.status(200).json({ success: true, message: `Deleted ${result.deletedCount} Faculty reports` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
