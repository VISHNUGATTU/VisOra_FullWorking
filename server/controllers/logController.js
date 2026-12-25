import Log from '../models/Log.js';
import { escapeRegex } from '../utils/attendanceSync.js';

// --- CREATE LOG (Admin Only) ---
export const createLog = async (req, res) => {
  try {
    const { actionType, title, message, actor, metadata, status } = req.body;
    if (!actionType || !title) {
      return res.status(400).json({ success: false, message: "actionType and title are required." });
    }

    const safeActor = actor || { userId: req.userId, role: 'Admin', name: req.admin?.name || 'Admin' };

    const newLog = await Log.create({
      actionType,
      title,
      message,
      actor: safeActor,
      metadata,
      status
    });
    res.status(201).json({ success: true, message: "Log created", data: newLog });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAdminLogs = async (req, res) => {
  try {
    const { role, actionType, status, search, limit = 250 } = req.query;
    const filter = {};

    if (role && role !== 'all') {
      filter['actor.role'] = new RegExp(`^${escapeRegex(role)}$`, 'i');
    }

    if (actionType && actionType !== 'all') {
      filter.actionType = String(actionType).toUpperCase();
    }

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (search && search.trim()) {
      const safeQ = escapeRegex(search.trim());
      filter.$or = [
        { title: { $regex: safeQ, $options: 'i' } },
        { message: { $regex: safeQ, $options: 'i' } },
        { 'actor.name': { $regex: safeQ, $options: 'i' } },
        { actionType: { $regex: safeQ, $options: 'i' } }
      ];
    }

    const safeLimit = Math.min(Math.max(1, Number(limit) || 250), 500);
    const logs = await Log.find(filter)
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .lean();

    res.status(200).json({ success: true, count: logs.length, data: logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getFacultyLogs = async (req, res) => {
  try {
    const facultyId = req.userId;

    const logs = await Log.find({
      'actor.userId': facultyId,
      'actor.role': 'Faculty'
    })
      .sort({ createdAt: -1 })
      .limit(250)
      .lean();

    res.status(200).json({
      success: true,
      count: logs.length,
      data: logs
    });
  } catch (error) {
    console.error("Log Retrieval Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getStudentLogs = async (req, res) => {
  try {
    // STRICT PER-USER ISOLATION: students see ONLY their own activity logs!
    const studentId = req.userId;

    const logs = await Log.find({
      'actor.userId': studentId,
      'actor.role': 'Student'
    })
      .sort({ createdAt: -1 })
      .limit(250)
      .lean();

    res.status(200).json({ success: true, count: logs.length, data: logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteLogById = async (req, res) => {
  try {
    const log = await Log.findById(req.params.id);
    if (!log) {
      return res.status(404).json({ success: false, message: "Log not found" });
    }

    const isAdmin = String(req.userRole || '').toLowerCase() === 'admin';
    const isOwner = log.actor?.userId && String(log.actor.userId) === String(req.userId);

    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        success: false,
        message: "Access Denied: You can only delete your own activity logs."
      });
    }

    await Log.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: "Log deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteAdminLogs = async (req, res) => {
  try {
    const result = await Log.deleteMany({ 'actor.role': 'Admin' });
    res.status(200).json({ success: true, message: `Deleted ${result.deletedCount} Admin logs` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteFacultyLogs = async (req, res) => {
  try {
    // MULTI-USER SAFE: Clears ONLY the authenticated faculty member's own logs!
    const result = await Log.deleteMany({
      'actor.userId': req.userId,
      'actor.role': 'Faculty'
    });
    res.status(200).json({ success: true, message: `Deleted ${result.deletedCount} of your activity logs` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteStudentLogs = async (req, res) => {
  try {
    // MULTI-USER SAFE: Clears ONLY the authenticated student's own logs!
    const result = await Log.deleteMany({
      'actor.userId': req.userId,
      'actor.role': 'Student'
    });
    res.status(200).json({ success: true, message: `Deleted ${result.deletedCount} of your activity logs` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
