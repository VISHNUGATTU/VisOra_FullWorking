import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    username: {
      type: String,
      unique: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    year: {
      type: Number,
      required: true,
      enum: [1, 2, 3, 4, 5], // 5 represents graduated Alumni
    },
    branch: {
      type: String,
      required: true,
    },
    section: {
      type: String,
      required: true,
      enum: ["A", "B", "C", "D"],
    },
    rollno: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    image: {
      type: String,
      default: "",
    },
    mail: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email address"],
    },
    phno: {
      type: String,
      required: true,
    },
    isGraduated: {
      type: Boolean,
      default: false,
    },
    biometricEnrolled: {
      type: Boolean,
      default: false,
    },
    biometricEnrolledAt: {
      type: Date,
    },
    faceEmbedding: {
      type: [Number],
      default: [],
      select: false,
    },
    settings: {
      notifications: { type: Boolean, default: true },
      theme: { type: String, default: "light" },
      language: { type: String, default: "en" },
    },
    attendanceSummary: {
      totalClasses: { type: Number, default: 0 },
      presentClasses: { type: Number, default: 0 },
      percentage: { type: Number, default: 100 },
    },
    attendanceRecord: [
      {
        subject: { type: String },
        totalClasses: { type: Number, default: 0 },
        presentClasses: { type: Number, default: 0 },
        percentage: { type: Number, default: 0 },
      },
    ],
  },
  { timestamps: true }
);

// Compound indexes for high-concurrency classroom & defaulter queries
studentSchema.index({ branch: 1, year: 1, section: 1, isGraduated: 1 });
studentSchema.index({ "attendanceSummary.percentage": 1 });

// Encrypt password before save
studentSchema.pre("save", async function (next) {
  if (!this.username) {
    this.username = this.rollno;
  }

  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

export default mongoose.model("Student", studentSchema);
