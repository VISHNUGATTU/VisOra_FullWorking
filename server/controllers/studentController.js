import Student from "../models/Student.js";
import Attendance from "../models/Attendance.js";
import FacultySchedule from "../models/FacultySchedule.js";
import Notification from "../models/Notification.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { v2 as cloudinary } from "cloudinary";
import { logAction } from "../configs/logger.js"; // ✅ Imported Logger
import neuralService from "../services/neuralService.js"; // 🧠 VisOra Neural Identity Engine
import { getCookieOptions, getClearCookieOptions } from "../utils/authToken.js";
import { escapeRegex } from "../utils/attendanceSync.js";


/* ============================
   LOGIN STUDENT
============================ */
export const loginStudent = async (req, res) => {
  try {
    const { mail, password } = req.body;

    if (
      typeof mail !== "string" ||
      typeof password !== "string" ||
      !mail.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const cleanMail = mail.trim().toLowerCase();
    const student = await Student.findOne({ mail: cleanMail });
    if (!student) {
      // 📝 Log Failed Attempt
      await logAction({
        actionType: 'AUTH_FAILURE',
        title: 'Student Login Failed',
        message: `Invalid email attempt: ${mail}`,
        status: 'Failed'
      });
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    const isMatch = await bcrypt.compare(password, student.password);
    if (!isMatch) {
      // 📝 Log Failed Attempt
      await logAction({
        actionType: 'AUTH_FAILURE',
        title: 'Student Login Failed',
        message: `Wrong password for: ${mail}`,
        actor: { userId: student._id, role: 'Student', name: student.name },
        status: 'Failed'
      });
      return res.status(401).json({
        success: false,
        message: "Invalid password",
      });
    }

    const token = jwt.sign(
      { id: student._id, role: "STUDENT" },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.cookie("token", token, getCookieOptions());

    // 📝 Log Success
    await logAction({
      actionType: 'LOGIN',
      title: 'Student Login Success',
      message: `${student.name} (${student.rollno}) logged in.`,
      actor: { userId: student._id, role: 'Student', name: student.name, ipAddress: req.ip }
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      student: {
        id: student._id,
        name: student.name,
        mail: student.mail,
        rollno: student.rollno,
        branch: student.branch,
        year: student.year,
        section: student.section,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/* ============================
   LOGOUT STUDENT
============================ */
export const logoutStudent = async (req, res) => {
  // 📝 Log Logout
  await logAction({
    actionType: 'LOGOUT',
    title: 'Student Logged Out',
    actor: { userId: req.userId, role: 'Student', ipAddress: req.ip }
  });

  res.clearCookie("token", getClearCookieOptions());

  return res.status(200).json({
    success: true,
    message: "Logout successful",
  });
};

/* ============================
   ADD STUDENT
============================ */
export const addStudent = async (req, res) => {
  try {
    let { name, password, branch, rollno, mail, phno, year, section, image } = req.body;

    if (!name || !password || !branch || !rollno || !mail || !phno || !year || !section) {
      return res.status(400).json({ success: false, message: "All text fields are mandatory" });
    }
    if (!req.file && !image) {
      return res.status(400).json({ success: false, message: "Profile image is mandatory" });
    }

    name = name.trim();
    branch = branch.trim().toUpperCase();
    rollno = rollno.trim().toUpperCase();
    mail = mail.trim().toLowerCase();
    phno = phno.trim();
    section = section.trim().toUpperCase();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(mail)) return res.status(400).json({ success: false, message: "Invalid email format" });

    const phoneRegex = /^\d{10}$/;
    if (!phoneRegex.test(phno)) return res.status(400).json({ success: false, message: "Phone must be 10 digits" });

    const exists = await Student.findOne({
      $or: [{ rollno }, { mail }, { phno }],
    });

    if (exists) {
      let field = exists.rollno === rollno ? "Roll Number"
        : exists.mail === mail ? "Email"
          : "Phone Number";
      return res.status(409).json({ success: false, message: `${field} already exists.` });
    }

    let imageUrl = "";
    if (req.file) {
      const uploadResult = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: "student_profiles" },
          (error, result) => {
            if (error) reject(error); else resolve(result);
          }
        );
        stream.end(req.file.buffer);
      });
      imageUrl = uploadResult.secure_url;
    } else if (image) {
      imageUrl = image;
    }

    const student = await Student.create({
      name,
      password,
      branch,
      year: Number(year),
      section,
      rollno,
      mail,
      phno,
      image: imageUrl,
    });

    // 📝 Log Creation
    await logAction({
      actionType: 'CREATE_USER',
      title: 'New Student Added',
      message: `Student ${name} (${rollno}) added to ${branch} ${year}-${section}`,
      actor: { userId: req.userId, role: 'Admin' }, // Typically added by Admin
      metadata: { rollno, branch, year }
    });

    // 🧠 VisOra Neural Identity Engine: Enroll 512D ArcFace Vector into FAISS & persist in MongoDB
    let biometricSynced = false;
    if (imageUrl) {
      try {
        const enrollRes = await neuralService.enrollStudent({
          studentId: student._id,
          rollno: student.rollno,
          name: student.name,
          branch: student.branch,
          year: student.year,
          section: student.section,
          imageUrl: imageUrl
        });
        if (enrollRes && enrollRes.success) {
          biometricSynced = true;
          const bioUpdate = { biometricEnrolled: true, biometricEnrolledAt: new Date() };
          if (Array.isArray(enrollRes.data?.embedding) && enrollRes.data.embedding.length === 512) {
            bioUpdate.faceEmbedding = enrollRes.data.embedding;
          }
          await Student.findByIdAndUpdate(student._id, { $set: bioUpdate });
        }
      } catch (err) {
        console.warn("[NeuralEnroll] Enrollment error:", err.message);
      }
    }

    return res.status(201).json({
      success: true,
      message: biometricSynced
        ? "Student added & 512D face vector enrolled in FAISS"
        : "Student added successfully (biometric sync pending)",
      biometricSynced,
      student: { name: student.name, rollno: student.rollno },
    });

  } catch (error) {
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return res.status(409).json({ success: false, message: `Duplicate detected: ${field} already in use.` });
    }
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

/* ============================
   UPDATE STUDENT BY ROLL
============================ */
export const updateStudentByRoll = async (req, res) => {
  try {
    const { rollno: oldRollno } = req.params;

    if (!oldRollno) {
      return res.status(400).json({ success: false, message: "Roll Number is required in URL" });
    }

    const { name, password, branch, mail, phno, rollno: newRollno, year, section, image } = req.body;
    const updateData = {};

    if (name) updateData.name = name.trim();
    if (branch) updateData.branch = branch.trim().toUpperCase();
    if (year) updateData.year = Number(year);
    if (section) updateData.section = section.trim().toUpperCase();

    const conflictQuery = {
      $and: [
        { rollno: { $ne: oldRollno } },
        { $or: [] }
      ]
    };

    if (mail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(mail)) return res.status(400).json({ success: false, message: "Invalid email format" });
      updateData.mail = mail.trim().toLowerCase();
      conflictQuery.$and[1].$or.push({ mail: updateData.mail });
    }

    if (phno) {
      const phoneRegex = /^\d{10}$/;
      if (!phoneRegex.test(phno)) return res.status(400).json({ success: false, message: "Phone must be 10 digits" });
      updateData.phno = phno.trim();
      conflictQuery.$and[1].$or.push({ phno: updateData.phno });
    }

    if (newRollno) {
      const cleanRoll = newRollno.trim().toUpperCase();
      if (cleanRoll !== oldRollno) {
        updateData.rollno = cleanRoll;
        updateData.username = cleanRoll;
        conflictQuery.$and[1].$or.push({ rollno: cleanRoll });
      }
    }

    if (conflictQuery.$and[1].$or.length > 0) {
      const duplicate = await Student.findOne(conflictQuery);
      if (duplicate) {
        let msg = "Duplicate details found";
        if (duplicate.mail === updateData.mail) msg = "Email already exists";
        else if (duplicate.phno === updateData.phno) msg = "Phone number already exists";
        else if (duplicate.rollno === updateData.rollno) msg = "Roll Number already exists";
        return res.status(409).json({ success: false, message: msg });
      }
    }

    if (password && password.trim().length > 0) {
      if (password.length < 6) return res.status(400).json({ success: false, message: "Password too short" });
      updateData.password = await bcrypt.hash(password, 10);
    }

    if (req.file) {
      try {
        const uploadResult = await new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            { folder: "students" },
            (error, result) => (error ? reject(error) : resolve(result))
          );
          stream.end(req.file.buffer);
        });
        updateData.image = uploadResult.secure_url;
      } catch (err) {
        return res.status(500).json({ success: false, message: "Image upload failed" });
      }
    } else if (image) {
      updateData.image = image;
    }

    const updatedStudent = await Student.findOneAndUpdate(
      { rollno: oldRollno },
      { $set: updateData },
      { new: true, runValidators: true }
    ).select("-password");

    if (!updatedStudent) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }

    // 📝 Log Update
    await logAction({
      actionType: 'UPDATE_USER',
      title: 'Student Profile Updated',
      message: `Admin/System updated profile for ${updatedStudent.name} (${updatedStudent.rollno})`,
      actor: { userId: req.userId, role: 'Admin' },
      metadata: { rollno: updatedStudent.rollno }
    });

    // 🧠 VisOra Neural Engine: Re-enroll vector & persist 512D embedding in MongoDB if image was updated
    let biometricSynced = false;
    if (updateData.image) {
      try {
        const enrollRes = await neuralService.enrollStudent({
          studentId: updatedStudent._id,
          rollno: updatedStudent.rollno,
          name: updatedStudent.name,
          branch: updatedStudent.branch,
          year: updatedStudent.year,
          section: updatedStudent.section,
          imageUrl: updateData.image
        });
        if (enrollRes && enrollRes.success) {
          biometricSynced = true;
          const bioUpdate = { biometricEnrolled: true, biometricEnrolledAt: new Date() };
          if (Array.isArray(enrollRes.data?.embedding) && enrollRes.data.embedding.length === 512) {
            bioUpdate.faceEmbedding = enrollRes.data.embedding;
          }
          await Student.findByIdAndUpdate(updatedStudent._id, { $set: bioUpdate });
        }
      } catch (err) {
        console.warn("[NeuralEnroll] Re-enrollment error:", err.message);
      }
    }

    res.json({
      success: true,
      message: biometricSynced
        ? "Student updated & 512D face vector enrolled in FAISS"
        : "Student updated successfully",
      biometricSynced,
      student: updatedStudent
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

/* ============================
   DELETE STUDENT
============================ */
export const deleteStudentByRoll = async (req, res) => {
  try {
    const id = req.params.id;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Student ID is required",
      });
    }

    const deleted = await Student.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    await Attendance.updateMany(
      { absentees: id },
      { $pull: { absentees: id } }
    );

    // 📝 Log Deletion
    await logAction({
      actionType: 'DELETE_USER',
      title: 'Student Deleted',
      message: `Student ${deleted.name} (${deleted.rollno}) removed from database.`,
      actor: { userId: req.userId, role: 'Admin' },
      metadata: { rollno: deleted.rollno }
    });

    // 🧠 VisOra Neural Engine: Remove 512D vector from FAISS index
    neuralService.removeStudent(deleted._id).catch(err => {
      console.warn("[NeuralEnroll] Background vector removal error:", err.message);
    });


    res.json({
      success: true,
      message: `Student ${deleted.name} (${deleted.rollno}) deleted permanently.`,
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

/* ============================
   PROMOTE STUDENTS
============================ */
export const promoteStudents = async (req, res) => {
  const { targetYear } = req.body;

  if (![1, 2, 3, 4].includes(Number(targetYear))) {
    return res.status(400).json({
      success: false,
      message: "Invalid target year. Please select 1, 2, 3, or 4."
    });
  }

  try {
    let result;
    let message = "";

    if (Number(targetYear) === 4) {
      result = await Student.updateMany(
        { year: 4, isGraduated: false },
        {
          $set: {
            isGraduated: true,
            year: 5
          }
        }
      );
      message = `Successfully graduated ${result.modifiedCount} Final Year students to Alumni status.`;
    }
    else {
      result = await Student.updateMany(
        { year: Number(targetYear), isGraduated: false },
        { $inc: { year: 1 } }
      );
      message = `Successfully promoted ${result.modifiedCount} students from Year ${targetYear} to Year ${targetYear + 1}.`;
    }

    // 📝 Log Bulk Action
    await logAction({
      actionType: 'BATCH_PROMOTION',
      title: 'Students Promoted',
      message: message,
      actor: { userId: req.userId, role: 'Admin' },
      metadata: { targetYear, modifiedCount: result.modifiedCount }
    });

    res.json({
      success: true,
      message: message,
      modifiedCount: result.modifiedCount
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error: Could not complete bulk promotion."
    });
  }
};

/* ============================
   UPDATE STUDENT PASSWORD
============================ */
export const updateStudentPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const studentId = req.userId;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: "Current and new passwords are required." });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ success: false, message: "New password must be at least 6 characters." });
    }

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ success: false, message: "Student not found." });
    }

    const isMatch = await bcrypt.compare(currentPassword, student.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: "Current password does not match." });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await Student.findByIdAndUpdate(studentId, { password: hashedPassword });

    await logAction({
      actionType: 'UPDATE_PASSWORD',
      title: 'Student Password Changed',
      actor: { userId: studentId, role: 'Student', name: student.name, ipAddress: req.ip }
    });

    res.json({ success: true, message: "Password updated successfully!" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error during password update." });
  }
};

/* ============================
   UPDATE STUDENT SETTINGS
============================ */
export const updateStudentSettings = async (req, res) => {
  try {
    const studentId = req.userId;
    const { notifications, theme, language } = req.body;

    const updatedStudent = await Student.findByIdAndUpdate(
      studentId,
      {
        $set: {
          "settings.notifications": notifications,
          "settings.theme": theme,
          "settings.language": language
        }
      },
      { new: true }
    ).select("-password").lean();

    // 📝 Log Settings Change
    await logAction({
      actionType: 'UPDATE_SETTINGS',
      title: 'Student Settings Updated',
      actor: { userId: studentId, role: 'Student', name: updatedStudent.name, ipAddress: req.ip }
    });

    res.json({
      success: true,
      message: "Settings updated!",
      settings: updatedStudent.settings
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ============================
   IS AUTH (CHECK SESSION)
============================ */
export const isStudentAuth = async (req, res) => {
  try {
    const student = await Student.findById(req.userId).select("-password");

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    return res.status(200).json({
      success: true,
      student,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/* ============================
   GET STUDENT PROFILE
============================ */
export const getStudentProfile = async (req, res) => {
  try {
    const student = await Student.findById(req.userId).select("-password");

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    return res.status(200).json({
      success: true,
      student,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/* ============================
   GET STUDENT BY ROLL
============================ */
export const getStudentByRoll = async (req, res) => {
  try {
    const student = await Student.findOne({
      rollno: req.params.rollno,
    }).select("-password");

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    res.json({ success: true, student });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ============================
   SEARCH STUDENTS (UPDATED)
============================ */
export const searchStudents = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || !String(q).trim()) return res.json({ success: true, students: [] });

    const safeQ = escapeRegex(String(q).trim());
    const students = await Student.find({
      $or: [
        { name: { $regex: safeQ, $options: "i" } },
        { rollno: { $regex: safeQ, $options: "i" } },
        { mail: { $regex: safeQ, $options: "i" } }
      ]
    })
      .limit(10)
      .select("-password")
      .lean();

    res.json({ success: true, students });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAttendanceHistory = async (req, res) => {
  try {
    const studentId = req.userId;

    const student = await Student.findById(studentId).select("branch year section rollno name").lean();
    if (!student) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }

    const studentYear = Number(student.year);

    // Bounded history query for snappy performance on large databases
    const records = await Attendance.find({
      $or: [
        { branch: student.branch, year: studentYear, section: student.section },
        { absentees: studentId }
      ]
    })
      .sort({ date: -1 })
      .limit(500)
      .populate("facultyId", "name mail image")
      .lean();

    const formattedHistory = records.map((record) => {
      const isAbsent = Array.isArray(record.absentees) &&
        record.absentees.some((absId) => absId.toString() === studentId.toString());

      const status = isAbsent ? "Absent" : "Present";
      const mode = record.consolidationMode || (record.isConsolidated ? "NEURAL_AUTO" : "MANUAL_OVERRIDE");

      let modeLabel = "Manual Faculty";
      if (mode === "NEURAL_AUTO") modeLabel = "Neural 512D ArcFace";
      else if (mode === "EOD_AUTO_COMMIT") modeLabel = "EOD Autonomous";

      return {
        id: record._id,
        date: record.date,
        subject: record.subject || "Class Lecture",
        type: record.type || "Lecture",
        faculty: record.facultyId?.name || "Faculty",
        facultyMail: record.facultyId?.mail || "",
        facultyId: record.facultyId?._id || null,
        status,
        mode,
        modeLabel,
        isBiometricVerified: status === "Present" && mode === "NEURAL_AUTO",
        cryptographicSignature: record.cryptographicSignature || "",
        patentRef: record.patentRef || "202641036876"
      };
    });

    const totalSessions = formattedHistory.length;
    const totalPresent = formattedHistory.filter((r) => r.status === "Present").length;
    const totalAbsent = formattedHistory.filter((r) => r.status === "Absent").length;
    const biometricVerifiedCount = formattedHistory.filter((r) => r.isBiometricVerified).length;
    const percentage = totalSessions > 0 ? Number(((totalPresent / totalSessions) * 100).toFixed(1)) : 100;

    res.json({
      success: true,
      summary: {
        totalSessions,
        totalPresent,
        totalAbsent,
        biometricVerifiedCount,
        percentage
      },
      history: formattedHistory
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ============================
   DISPUTE ATTENDANCE
============================ */
export const disputeAttendance = async (req, res) => {
  try {
    const studentId = req.userId;
    const { attendanceId, reason } = req.body;

    if (!attendanceId) {
      return res.status(400).json({ success: false, message: "Attendance record ID is required." });
    }

    const student = await Student.findById(studentId).select("name rollno branch year section");
    if (!student) return res.status(404).json({ success: false, message: "Student not found" });

    const attendance = await Attendance.findById(attendanceId).populate("facultyId", "name mail _id");
    if (!attendance) return res.status(404).json({ success: false, message: "Attendance record not found" });

    // Verify this student is actually marked absent on this record
    const isActuallyAbsent = Array.isArray(attendance.absentees) &&
      attendance.absentees.some((absId) => String(absId) === String(student._id));
    if (!isActuallyAbsent) {
      return res.status(400).json({ success: false, message: "You are already marked Present for this session." });
    }

    // Prevent duplicate spam disputes for the same session
    const existingDispute = await Notification.findOne({
      "sender.id": student._id,
      "metadata.attendanceId": attendance._id,
    }).lean();
    if (existingDispute) {
      return res.status(409).json({
        success: false,
        message: "You have already submitted a dispute for this session."
      });
    }

    const facultyTargetId = attendance.facultyId?._id || attendance.facultyId;

    // Create Notification for the faculty
    const newNotification = await Notification.create({
      title: `Attendance Dispute: ${student.name} (${student.rollno})`,
      message: `${student.name} (${student.rollno}, ${student.branch} Year ${student.year}-${student.section}) disputed their absence for "${attendance.subject || 'Lecture'}" on ${new Date(attendance.date).toLocaleDateString()}. Claim/Reason: "${reason || 'Student claimed presence during session.'}"`,
      type: "Warning",
      sender: {
        id: student._id,
        role: "Student",
        name: student.name
      },
      recipient: {
        userId: String(facultyTargetId),
        role: "Faculty"
      },
      metadata: {
        attendanceId: attendance._id,
        studentId: student._id,
        rollno: student.rollno,
        date: attendance.date,
        subject: attendance.subject,
        reason: reason || "Claimed presence during session."
      }
    });

    // 📝 Log Audit Action
    await logAction({
      actionType: "ATTENDANCE_DISPUTE",
      title: "Student Raised Attendance Dispute",
      message: `${student.name} (${student.rollno}) disputed absence for ${attendance.subject}`,
      actor: { userId: student._id, role: "Student", name: student.name, ipAddress: req.ip },
      metadata: { attendanceId: attendance._id, facultyId: facultyTargetId }
    });

    res.json({
      success: true,
      message: "Dispute submitted! Your faculty member has been notified for review.",
      notification: newNotification
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getStudentHomeData = async (req, res) => {
  try {
    const studentId = req.userId;
    if (!studentId) return res.status(401).json({ success: false, message: "Unauthorized" });

    const student = req.student;
    const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

    // Use Number() to match types
    if (!student) return res.status(404).json({ success: false, message: "Student not found" });


    // 🔥 FIX: Explicitly cast to Number for the query to prevent type-mismatch 500 errors
    const studentYear = Number(student.year);

    const schedules = await FacultySchedule.find({
      "timetable.day": todayName,
      "timetable.year": studentYear,
      "timetable.branch": student.branch,
      "timetable.section": student.section
    }).lean();

    let todaysClasses = [];
    schedules.forEach(doc => {
      // Filter the timetable array for slots matching THIS student
      const mySlots = doc.timetable.filter(slot =>
        slot.day === todayName &&
        Number(slot.year) === studentYear &&
        slot.branch === student.branch &&
        slot.section === student.section
      );
      todaysClasses.push(...mySlots);
    });

    // Sort by periodIndex (or pIndex)
    todaysClasses.sort((a, b) => (a.periodIndex || 0) - (b.periodIndex || 0));

    res.json({
      success: true,
      greeting: student.name ? student.name.split(' ')[0] : "Student",
      overallPercentage: student.attendanceSummary?.percentage || 0,
      todaysClasses: todaysClasses || [], // Ensure this is never null/undefined
      summary: student.attendanceSummary || { totalClasses: 0, presentClasses: 0 },
      biometricEnrolled: student.biometricEnrolled || false,
      biometricEnrolledAt: student.biometricEnrolledAt || null,
      rollno: student.rollno,
      branch: student.branch,
      year: student.year
    });
  } catch (error) {
    console.error("Home Data Error:", error);
    // Return an empty array instead of crashing the frontend
    res.status(500).json({ success: false, message: error.message, todaysClasses: [] });
  }
};

export const getStudentDashboard = async (req, res) => {
  try {
    const studentId = req.userId;

    // Fetch student and exclude sensitive data
    const student = await Student.findById(studentId)
      .select("name rollno branch year section attendanceSummary attendanceRecord image biometricEnrolled biometricEnrolledAt")
      .lean();

    if (!student) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }

    // Process the attendance record to add "Status" and "Classes to Attend"
    const processedSubjects = (student.attendanceRecord || []).map(sub => {
      const percentage = sub.percentage || 0;
      let classesToAttend = 0;

      // Logic: If below 75%, calculate how many more classes needed to reach 75%
      if (percentage < 75) {
        // Formula: (0.75 * Total - Present) / 0.25
        classesToAttend = Math.ceil((0.75 * sub.totalClasses - sub.presentClasses) / 0.25);
      }

      return {
        ...sub,
        percentage: Number(percentage.toFixed(1)),
        status: percentage < 75 ? "Critical" : "Safe",
        classesToAttend: classesToAttend > 0 ? classesToAttend : 0
      };
    });

    res.json({
      success: true,
      profile: {
        name: student.name,
        rollno: student.rollno,
        branch: student.branch,
        year: student.year,
        section: student.section,
        image: student.image,
        biometricEnrolled: student.biometricEnrolled || false,
        biometricEnrolledAt: student.biometricEnrolledAt || null
      },
      overall: student.attendanceSummary || { totalClasses: 0, presentClasses: 0, percentage: 0 },
      subjects: processedSubjects
    });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getStudentFullSchedule = async (req, res) => {
  try {
    const student = req.student;

    // We find schedules and populate faculty contact details
    const schedules = await FacultySchedule.find({
      "timetable.year": Number(student.year),
      "timetable.branch": student.branch,
      "timetable.section": student.section
    })
      .populate("faculty", "name phno mail image") // 🔥 Pulling contact info here
      .lean();

    const fullWeek = {
      Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: []
    };

    schedules.forEach(doc => {
      doc.timetable.forEach(slot => {
        if (
          Number(slot.year) === Number(student.year) &&
          slot.branch === student.branch &&
          slot.section === student.section &&
          fullWeek[slot.day]
        ) {
          fullWeek[slot.day].push({
            subject: slot.subject,
            room: slot.room,
            type: slot.type,
            periodIndex: slot.periodIndex,
            // 🔥 EXPLICIT TIME MAPPING
            time: slot.time || `${slot.startTime} - ${slot.endTime}`,
            facultyName: doc.faculty?.name || "Professor",
            facultyPhone: doc.faculty?.phno || "N/A",
            facultyEmail: doc.faculty?.mail || "N/A",
            facultyImage: doc.faculty?.image || ""
          });
        }
      });
    });

    Object.keys(fullWeek).forEach(day => {
      fullWeek[day].sort((a, b) => (a.periodIndex || 0) - (b.periodIndex || 0));
    });

    res.json({ success: true, schedule: fullWeek });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getSettings = async (req, res) => {
  try {
    // 🔥 We don't need to query the database here! 
    // Your auth middleware already fetched the student and attached it to req.student
    const student = req.student;

    res.status(200).json({
      success: true,
      settings: {
        profile: {
          name: student.name,
          mail: student.mail,
          phno: student.phno,
          rollno: student.rollno,
          branch: student.branch,
          year: student.year,
          section: student.section
        }
      }
    });
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// @desc    Update student profile (Mail & Phno only)
// @route   PUT /api/student/settings/profile
export const updateProfile = async (req, res) => {
  try {
    const { mail, phno } = req.body;
    const updates = {};

    if (mail !== undefined) {
      const cleanMail = String(mail).trim().toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(cleanMail)) {
        return res.status(400).json({ success: false, message: 'Invalid email format' });
      }
      const mailConflict = await Student.findOne({ mail: cleanMail, _id: { $ne: req.userId } }).lean();
      if (mailConflict) {
        return res.status(409).json({ success: false, message: 'Email address is already in use' });
      }
      updates.mail = cleanMail;
    }

    if (phno !== undefined) {
      const cleanPhno = String(phno).trim();
      if (!/^\d{10}$/.test(cleanPhno)) {
        return res.status(400).json({ success: false, message: 'Phone number must be exactly 10 digits' });
      }
      const phoneConflict = await Student.findOne({ phno: cleanPhno, _id: { $ne: req.userId } }).lean();
      if (phoneConflict) {
        return res.status(409).json({ success: false, message: 'Phone number is already in use' });
      }
      updates.phno = cleanPhno;
    }

    const updatedStudent = await Student.findByIdAndUpdate(
      req.userId,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("-password").lean();

    if (!updatedStudent) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    await logAction({
      actionType: 'UPDATE_PROFILE',
      title: 'Student Profile Updated',
      actor: { userId: req.userId, role: 'Student', name: updatedStudent.name, ipAddress: req.ip }
    });

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      student: updatedStudent
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ success: false, message: 'Server error while updating profile' });
  }
};

// @desc    Update student password
// @route   PUT /api/student/settings/security
export const updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'Please provide all password fields' });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New passwords do not match' });
    }

    // ✅ Changed req.user.id to req.userId
    // We must re-fetch here because your middleware uses .select("-password")
    const student = await Student.findById(req.userId);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, student.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Incorrect current password' });
    }

    // Assign new password. Your schema's pre("save") hook will automatically hash it!
    student.password = newPassword;
    await student.save();

    res.status(200).json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    console.error('Error updating password:', error);
    res.status(500).json({ success: false, message: 'Server error while updating password' });
  }
};

/* =========================================================
   🧠 VISORA NEURAL IDENTITY ENGINE: BATCH SYNC & STATUS
========================================================= */

export const syncAllStudentsToNeural = async (req, res) => {
  try {
    const studentsWithPhotos = await Student.find({
      image: { $exists: true, $ne: "" },
      isGraduated: false
    }).select("_id rollno name branch year section image biometricEnrolled");

    if (!studentsWithPhotos.length) {
      return res.json({ success: true, message: "No students with profile photos found.", count: 0 });
    }

    let enrolledCount = 0;
    let failedCount = 0;
    const errors = [];

    // High-throughput chunked atomic batch enrollment (20 students per FAISS persistence flush)
    const CHUNK_SIZE = 20;
    for (let i = 0; i < studentsWithPhotos.length; i += CHUNK_SIZE) {
      const chunk = studentsWithPhotos.slice(i, i + CHUNK_SIZE);
      const batchRes = await neuralService.batchEnrollStudents(
        chunk.map((s) => ({
          studentId: s._id,
          rollno: s.rollno,
          name: s.name,
          branch: s.branch,
          year: s.year,
          section: s.section,
          imageUrl: s.image,
        }))
      );

      if (batchRes.success && batchRes.data) {
        const failedIds = new Set((batchRes.data.errors || []).map((e) => String(e.student_id)));
        const succeededIds = chunk
          .filter((s) => !failedIds.has(String(s._id)))
          .map((s) => s._id);

        if (succeededIds.length > 0) {
          await Student.updateMany(
            { _id: { $in: succeededIds } },
            { $set: { biometricEnrolled: true, biometricEnrolledAt: new Date() } }
          );
        }

        enrolledCount += Number(batchRes.data.enrolled || succeededIds.length);
        failedCount += Number(batchRes.data.failed || failedIds.size);
        for (const errItem of batchRes.data.errors || []) {
          errors.push({ rollno: errItem.rollno, error: errItem.error });
        }
      } else {
        // Graceful fallback to per-student enrollment if batch endpoint unavailable
        for (const student of chunk) {
          try {
            const result = await neuralService.enrollStudent({
              studentId: student._id,
              rollno: student.rollno,
              name: student.name,
              branch: student.branch,
              year: student.year,
              section: student.section,
              imageUrl: student.image,
            });

            if (result && result.success) {
              enrolledCount++;
              student.biometricEnrolled = true;
              student.biometricEnrolledAt = new Date();
              await student.save();
            } else {
              failedCount++;
              errors.push({ rollno: student.rollno, error: result?.error || "Enrollment failed" });
            }
          } catch (err) {
            failedCount++;
            errors.push({ rollno: student.rollno, error: err.message });
          }
        }
      }
    }

    await logAction({
      actionType: 'AI_BATCH_SYNC',
      title: 'Neural Biometric Index Synchronized',
      message: `Synced ${enrolledCount}/${studentsWithPhotos.length} student face vectors into FAISS`,
      actor: { userId: req.userId, role: 'Admin' },
      metadata: { enrolledCount, failedCount, total: studentsWithPhotos.length }
    });

    return res.json({
      success: true,
      message: `Neural sync complete: ${enrolledCount} enrolled, ${failedCount} failed.`,
      total: studentsWithPhotos.length,
      enrolled: enrolledCount,
      synced: enrolledCount,
      failed: failedCount,
      errors: errors.slice(0, 10)
    });
  } catch (error) {
    console.error("[NeuralSync] Error:", error);
    res.status(500).json({ success: false, message: "Failed to sync students to neural engine" });
  }
};

export const getNeuralStatus = async (req, res) => {
  try {
    const health = await neuralService.checkHealth();
    res.json({ success: true, ...health });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
