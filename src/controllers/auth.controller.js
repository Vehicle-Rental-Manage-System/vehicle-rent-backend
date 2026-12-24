const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const env = require("../config/env");
const { pool } = require("../config/db");

const authConfig = {
  jwtSecret: env.JWT_SECRET,
  jwtExpiresIn: env.JWT_EXPIRES_IN,
};

const login = async (req, res, next) => {
  const email =
    typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";

  if (!email || !password) {
    return res.status(400).json({
      message: "Email and password are required",
    });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT staff_id, full_name, email, role, password_hash, is_active
       FROM staff
       WHERE email = ?
       LIMIT 1`,
      [email],
    );

    const staff = rows[0];
    const passwordMatches =
      staff && staff.password_hash
        ? await bcrypt.compare(password, staff.password_hash)
        : false;

    if (!staff || !staff.is_active || !passwordMatches) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      {
        staffId: staff.staff_id,
        role: staff.role,
        email: staff.email,
      },
      authConfig.jwtSecret,
      { expiresIn: authConfig.jwtExpiresIn },
    );

    return res.status(200).json({
      message: "Login successful",
      token,
      user: {
        staffId: staff.staff_id,
        fullName: staff.full_name,
        email: staff.email,
        role: staff.role,
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { authConfig, login };
