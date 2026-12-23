import jwt from "jsonwebtoken";
import { extractAuthToken, getClearCookieOptions } from "../utils/authToken.js";

const authAdmin = (req, res, next) => {
  const token = extractAuthToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Not authenticated",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (String(decoded.role || "").toUpperCase() !== "ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Forbidden",
      });
    }

    req.userId = decoded.id;
    next();
  } catch (err) {
    res.clearCookie("token", getClearCookieOptions());

    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

export default authAdmin;
