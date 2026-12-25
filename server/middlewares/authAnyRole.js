import jwt from "jsonwebtoken";
import Admin from "../models/Admin.js";
import Faculty from "../models/Faculty.js";
import Student from "../models/Student.js";
import { extractAuthToken, getClearCookieOptions } from "../utils/authToken.js";

/**
 * Shared JWT authentication middleware allowing any valid VisOra role (Admin, Faculty, Student).
 * Populates verified server-side identity fields so downstream controllers never trust
 * client-supplied `req.query.userId` or `req.query.role`:
 *   - req.userId (string)
 *   - req.userRole ('Admin' | 'Faculty' | 'Student')
 *   - req.userName (string)
 *   - req.admin / req.faculty / req.student (matching lean document)
 */
export const authAnyRole = async (req, res, next) => {
  const token = extractAuthToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Not authenticated. Please sign in.",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const upperRole = String(decoded.role || "").toUpperCase();

    if (upperRole === "ADMIN") {
      const admin = await Admin.findById(decoded.id).select("-password1 -password2").lean();
      if (!admin) {
        res.clearCookie("token", getClearCookieOptions());
        return res.status(401).json({ success: false, message: "Admin session no longer valid." });
      }
      req.userId = admin._id.toString();
      req.userRole = "Admin";
      req.userName = admin.name || "Administrator";
      req.admin = admin;
      return next();
    }

    if (upperRole === "FACULTY") {
      const faculty = await Faculty.findById(decoded.id).select("-password").lean();
      if (!faculty) {
        res.clearCookie("token", getClearCookieOptions());
        return res.status(401).json({ success: false, message: "Faculty session no longer valid." });
      }
      req.userId = faculty._id.toString();
      req.userRole = "Faculty";
      req.userName = faculty.name || "Faculty";
      req.faculty = faculty;
      return next();
    }

    if (upperRole === "STUDENT") {
      const student = await Student.findById(decoded.id).select("-password").lean();
      if (!student) {
        res.clearCookie("token", getClearCookieOptions());
        return res.status(401).json({ success: false, message: "Student session no longer valid." });
      }
      req.userId = student._id.toString();
      req.userRole = "Student";
      req.userName = student.name || "Student";
      req.student = student;
      return next();
    }

    return res.status(403).json({ success: false, message: "Forbidden role." });
  } catch (err) {
    if (err.name === "TokenExpiredError" || err.name === "JsonWebTokenError") {
      res.clearCookie("token", getClearCookieOptions());
    }
    return res.status(401).json({
      success: false,
      message: "Invalid or expired session. Please sign in again.",
    });
  }
};

export default authAnyRole;
