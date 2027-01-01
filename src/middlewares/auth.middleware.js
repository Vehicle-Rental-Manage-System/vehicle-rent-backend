const jwt = require("jsonwebtoken");

const env = require("../config/env");
const { pool } = require("../config/db");

const authenticateToken = async (req, res, next) => {
  const authorization = req.get("authorization");

  if (
    typeof authorization !== "string" ||
    !authorization.toLowerCase().startsWith("bearer ")
  ) {
    return res.status(401).json({
      message: "Authentication token is required",
    });
  }

  const token = authorization.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      message: "Authentication token is required",
    });
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    return res.status(401).json({
      message: "Invalid or expired authentication token",
    });
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    !payload.staffId ||
    typeof payload.role !== "string"
  ) {
    return res.status(401).json({
      message: "Invalid authentication token",
    });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT is_active
       FROM staff
       WHERE staff_id = ?
       LIMIT 1`,
      [payload.staffId],
    );
    if (!rows[0] || Number(rows[0].is_active) !== 1) {
      return res.status(401).json({
        message: "Account is inactive or unavailable",
      });
    }
  } catch (error) {
    return next(error);
  }

  req.user = payload;
  return next();
};

const authorizeRoles =
  (...allowedRoles) =>
  (req, res, next) => {
    const roles =
      allowedRoles.length === 1 && Array.isArray(allowedRoles[0])
        ? allowedRoles[0]
        : allowedRoles;

    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: "You do not have permission to perform this action",
      });
    }

    return next();
  };

module.exports = {
  authenticate: authenticateToken,
  authenticateToken,
  authorizeRoles,
};