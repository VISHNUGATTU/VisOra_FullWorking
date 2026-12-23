import jwt from "jsonwebtoken";
import Student from "../models/Student.js";
import { extractAuthToken, getClearCookieOptions } from "../utils/authToken.js";

export const studentAuth = async (req, res, next) => {
  try {
    const token = extractAuthToken(req);

    if (!token) {
      return res.status(401).json({ success: false, message: "Not authorized. Please login." });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (String(decoded.role || "").toUpperCase() !== "STUDENT") {
      return res.status(403).json({ success: false, message: "Access Denied: Students only" });
    }

    const student = await Student.findById(decoded.id).select("-password").lean();

    if (!student) {
      res.clearCookie("token", getClearCookieOptions());
      return res.status(401).json({ success: false, message: "Student session no longer valid. Please login again." });
    }

    req.userId = student._id.toString();
    req.student = student;

    if (req.path === "/is-auth" || req.path.endsWith("/is-auth")) {
      return res.json({ success: true, student });
    }

    next();
  } catch (error) {
    res.clearCookie("token", getClearCookieOptions());
    return res.status(401).json({ success: false, message: "Session expired" });
  }
};
