import Notification from '../models/Notification.js';

/**
 * Helper to determine if a notification is read for a specific user.
 * For BROADCAST notifications, read status is tracked per-user in `readBy[]`
 * so one user marking a broadcast read never affects other users on campus.
 */
const isNotificationReadForUser = (notif, userId) => {
  const uid = String(userId || '');
  if (notif.recipient?.userId === 'BROADCAST') {
    const readBy = Array.isArray(notif.readBy) ? notif.readBy : [];
    return readBy.includes(uid);
  }
  return Boolean(notif.isRead);
};

/* ===============================================================
   1. CREATE NOTIFICATION (Enforces Sender/Recipient Rules)
=============================================================== */
export const createNotification = async (req, res) => {
  try {
    const { title, message, type, recipient } = req.body;

    if (!title || !message || !recipient?.role || !Array.isArray(recipient?.userIds) || recipient.userIds.length === 0) {
      return res.status(400).json({ success: false, message: "Missing required fields." });
    }

    const { userIds, role: targetRole } = recipient;
    const isBroadcast = userIds.includes('BROADCAST');

    // --- IDENTIFY SENDER FROM VERIFIED AUTH MIDDLEWARE ---
    let senderRole, senderName;
    if (req.faculty) {
      senderRole = 'Faculty';
      senderName = req.faculty.name;
    } else if (req.student) {
      senderRole = 'Student';
      senderName = req.student.name;
    } else {
      senderRole = 'Admin';
      senderName = req.admin?.name || 'Administrator';
    }

    const senderData = {
      id: req.userId,
      role: senderRole,
      name: senderName
    };

    // --- ENFORCE STRICT COMMUNICATION RULES ---
    if (senderRole === 'Admin') {
      if (targetRole === 'Student' && !isBroadcast) {
        return res.status(403).json({ success: false, message: "Admins can only send broadcast notifications to all students." });
      }
    } else if (senderRole === 'Faculty') {
      if (targetRole === 'Faculty') {
        return res.status(403).json({ success: false, message: "Faculty cannot send notifications to other faculty members." });
      }
      if (targetRole === 'Admin' && !isBroadcast) {
        return res.status(403).json({ success: false, message: "Faculty can only send general notifications to the Admin." });
      }
    } else if (senderRole === 'Student') {
      if (targetRole !== 'Faculty' || isBroadcast) {
        return res.status(403).json({ success: false, message: "Students can only send notifications to specific faculty members." });
      }
    }

    const safeType = ['Info', 'Warning', 'Success'].includes(type) ? type : 'Info';

    // CASE 1: Broadcast
    if (isBroadcast) {
      const broadcast = await Notification.create({
        title: String(title).trim(),
        message: String(message).trim(),
        type: safeType,
        sender: senderData,
        recipient: { role: targetRole, userId: 'BROADCAST' }
      });
      return res.status(201).json({ success: true, data: broadcast });
    }

    // CASE 2: Deduplicated Multiple/Single Specific Users
    const uniqueUserIds = [...new Set(userIds.map((id) => String(id)))];
    const notifications = uniqueUserIds.map((id) => ({
      title: String(title).trim(),
      message: String(message).trim(),
      type: safeType,
      sender: senderData,
      recipient: { role: targetRole, userId: id }
    }));

    await Notification.insertMany(notifications);
    res.status(201).json({ success: true, message: `Alerts sent successfully to ${notifications.length} recipient(s).` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ===============================================================
   2. GET HISTORY (Sender's View - The "Sent" Tab)
=============================================================== */
export const getNotificationHistory = async (req, res) => {
  try {
    let query = {};

    if (req.faculty) {
      query = { 'sender.id': req.userId, 'sender.role': 'Faculty' };
    } else if (req.student) {
      query = { 'sender.id': req.userId, 'sender.role': 'Student' };
    } else {
      query = { 'sender.role': 'Admin' };
    }

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    const formattedHistory = notifications.map((notif) => ({
      _id: notif._id,
      when: notif.createdAt,
      createdAt: notif.createdAt,
      type: notif.type,
      title: notif.title,
      message: notif.message,
      byWhom: { name: notif.sender?.name || "System Admin", role: notif.sender?.role || "Admin" },
      senderId: notif.sender?.id ? String(notif.sender.id) : null,
      toWhom: { role: notif.recipient?.role, userId: notif.recipient?.userId },
      status: notif.isRead ? 'Read' : 'Unread'
    }));

    return res.status(200).json({ success: true, data: formattedHistory });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/* ===============================================================
   3. GET USER NOTIFICATIONS (Recipient's View - Inbox)
=============================================================== */
const getUserNotifications = async (req, res, role) => {
  try {
    const userId = String(req.userId || '');
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });

    const notifications = await Notification.find({
      'recipient.role': role,
      $or: [
        { 'recipient.userId': userId },
        { 'recipient.userId': 'BROADCAST' }
      ]
    })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    // Compute per-user read state (prevents User A reading a broadcast from marking it read for everyone)
    const personalized = notifications.map((n) => {
      const readForUser = isNotificationReadForUser(n, userId);
      return {
        ...n,
        isRead: readForUser,
        status: readForUser ? 'Read' : 'Unread',
      };
    });

    const unreadCount = personalized.filter((n) => !n.isRead).length;
    return res.status(200).json({ success: true, unread: unreadCount, data: personalized });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getAdminNotifications = (req, res) => getUserNotifications(req, res, 'Admin');
export const getFacultyNotifications = (req, res) => getUserNotifications(req, res, 'Faculty');
export const getStudentNotifications = (req, res) => getUserNotifications(req, res, 'Student');

/* ===============================================================
   4. MARK AS READ (Multi-User Safe Broadcast & Direct Support)
=============================================================== */
export const markAsRead = async (req, res) => {
  try {
    const userId = String(req.userId || '');
    const role = req.faculty ? 'Faculty' : req.student ? 'Student' : 'Admin';

    const existing = await Notification.findOne({
      _id: req.params.id,
      'recipient.role': role,
      $or: [
        { 'recipient.userId': userId },
        { 'recipient.userId': 'BROADCAST' },
      ],
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: "Notification not found or unauthorized to read." });
    }

    let updated;
    if (existing.recipient?.userId === 'BROADCAST') {
      // Multi-user safe: add ONLY this user to `readBy` without touching global `isRead`
      updated = await Notification.findByIdAndUpdate(
        existing._id,
        { $addToSet: { readBy: userId } },
        { new: true }
      ).lean();
      updated.isRead = true;
    } else {
      updated = await Notification.findByIdAndUpdate(
        existing._id,
        { $set: { isRead: true, readAt: new Date() } },
        { new: true }
      ).lean();
    }

    return res.status(200).json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const markAllReadByRole = async (req, res) => {
  try {
    const userId = String(req.userId || '');
    // Derive role from verified auth middleware (never trust arbitrary body.role across roles)
    const role = req.faculty ? 'Faculty' : req.student ? 'Student' : 'Admin';

    // 1. Mark direct messages as read
    const directPromise = Notification.updateMany(
      {
        'recipient.role': role,
        'recipient.userId': userId,
        isRead: false
      },
      { $set: { isRead: true, readAt: new Date() } }
    );

    // 2. Add this user to `readBy` on unread broadcasts (does NOT affect other users!)
    const broadcastPromise = Notification.updateMany(
      {
        'recipient.role': role,
        'recipient.userId': 'BROADCAST',
        readBy: { $ne: userId }
      },
      { $addToSet: { readBy: userId } }
    );

    await Promise.all([directPromise, broadcastPromise]);

    return res.status(200).json({ success: true, message: `All ${role} notifications marked as read.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/* ===============================================================
   5. DELETE NOTIFICATION (JWT-Verified Owner or Admin Only)
=============================================================== */
export const deleteNotificationById = async (req, res) => {
  try {
    const { id } = req.params;
    const authUserId = String(req.userId || '');
    const authRole = String(req.userRole || '').toLowerCase();

    if (!authUserId) {
      return res.status(401).json({ success: false, message: "Unauthorized." });
    }

    const notification = await Notification.findById(id);
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found." });
    }

    const isAdmin = authRole === 'admin';
    const isSender = notification.sender?.id && String(notification.sender.id) === authUserId;

    if (!isAdmin && !isSender) {
      return res.status(403).json({
        success: false,
        message: "Access Denied: You can only delete notifications you created."
      });
    }

    await Notification.findByIdAndDelete(id);
    return res.status(200).json({ success: true, message: "Deleted successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
