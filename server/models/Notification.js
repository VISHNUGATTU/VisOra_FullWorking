import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { type: String, enum: ['Info', 'Warning', 'Success'], default: 'Info' },

  sender: {
    id: { type: mongoose.Schema.Types.ObjectId, refPath: 'sender.role' },
    role: { type: String, enum: ['Student', 'Faculty', 'Admin'], required: true },
    name: { type: String }
  },

  recipient: {
    userId: { type: String, required: true },
    role: { type: String, required: true }
  },

  // Direct message read state
  isRead: { type: Boolean, default: false },
  readAt: { type: Date },
  // Per-user read tracking for BROADCAST notifications so User A reading does not clear User B's badge
  readBy: { type: [String], default: [] },
  actionLink: { type: String },
  metadata: { type: Object }
}, { timestamps: true });

notificationSchema.index({ 'recipient.role': 1, 'recipient.userId': 1, createdAt: -1 });
notificationSchema.index({ 'recipient.userId': 1, isRead: 1 });
notificationSchema.index({ 'sender.id': 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
