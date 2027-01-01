const { pool } = require("../config/db");

const findAll = async () => {
  const [rows] = await pool.execute(
    `SELECT staff_id, full_name, email, phone, role, is_active
     FROM staff
     WHERE LOWER(role) IN ('staff', 'manager')
     ORDER BY full_name, staff_id`,
  );

  return rows;
};

const findById = async (id) => {
  const [rows] = await pool.execute(
    `SELECT staff_id, full_name, email, phone, role, is_active
     FROM staff
     WHERE staff_id = ?
     LIMIT 1`,
    [id],
  );

  return rows[0] || null;
};

const create = async ({ fullName, email, phone, passwordHash }) => {
  const [result] = await pool.execute(
    `INSERT INTO staff (full_name, role, phone, email, password_hash, is_active)
     VALUES (?, 'staff', ?, ?, ?, TRUE)`,
    [fullName, phone || null, email, passwordHash],
  );

  return findById(result.insertId);
};

const setActive = async (id, isActive) => {
  await pool.execute(
    `UPDATE staff
     SET is_active = ?
     WHERE staff_id = ? AND LOWER(role) = 'staff'`,
    [isActive, id],
  );

  const staff = await findById(id);
  return staff && String(staff.role).toLowerCase() === "staff"
    ? staff
    : null;
};

module.exports = {
  findAll,
  create,
  setActive,
};
