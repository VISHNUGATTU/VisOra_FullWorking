import jwt from "jsonwebtoken";
import Faculty from "../models/Faculty.js";
import { extractAuthToken, getClearCookieOptions } from "../utils/authToken.js";

export const facultyAuth = async (req, res, next) => {
  const token = extractAuthToken(req);

  if (!token) {
    return res.status(401).json({ success: false, message: "Not Authorized. Login Again" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (String(decoded.role || "").toUpperCase() !== "FACULTY") {
      return res.status(403).json({ success: false, message: "Access Denied" });
    }

    const faculty = await Faculty.findById(decoded.id).select("-password").lean();

    if (!faculty) {
      res.clearCookie("token", getClearCookieOptions());
      return res.status(401).json({ success: false, message: "Faculty session no longer valid. Please login again." });
    }

    req.userId = faculty._id.toString();
    req.faculty = faculty;

    if (req.path === "/is-auth" || req.path.endsWith("/is-auth")) {
      return res.json({ success: true, faculty });
    }

    next();
  } catch (error) {
    if (error.name === "TokenExpiredError" || error.name === "JsonWebTokenError") {
      res.clearCookie("token", getClearCookieOptions());
    }
    return res.status(401).json({ success: false, message: "Session expired. Please login." });
  }
};
