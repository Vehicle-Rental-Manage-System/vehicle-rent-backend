const bcrypt = require("bcryptjs");

const staffModel = require("../models/staff.model");

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const getStaff = async (_req, res, next) => {
  try {
    const staff = await staffModel.findAll();
    return res.status(200).json({ staff });
  } catch (error) {
    return next(error);
  }
};

const createStaff = async (req, res, next) => {
  const fullName =
    typeof req.body?.fullName === "string" ? req.body.fullName.trim() : "";
  const email =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  const phone =
    typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";

  if (!fullName || fullName.length > 150) {
    return res.status(400).json({
      message: "Full name is required and must be at most 150 characters",
    });
  }
  if (
    !email ||
    email.length > 150 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return res.status(400).json({ message: "A valid email is required" });
  }
  if (phone.length > 30) {
    return res.status(400).json({
      message: "Phone must be at most 30 characters",
    });
  }
  if (
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({
      message: "Password must be at least 8 characters and at most 72 bytes",
    });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const staff = await staffModel.create({
      fullName,
      email,
      phone,
      passwordHash,
    });
    return res.status(201).json({
      message: "Staff account created successfully",
      staff,
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "An account with that email already exists",
      });
    }
    return next(error);
  }
};

const setStaffActive = async (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "Invalid staff id" });
  }
  if (typeof req.body?.isActive !== "boolean") {
    return res.status(400).json({ message: "isActive must be a boolean" });
  }

  try {
    const staff = await staffModel.setActive(id, req.body.isActive);
    if (!staff) {
      return res.status(404).json({ message: "Staff account not found" });
    }
    return res.status(200).json({
      message: `Staff account ${req.body.isActive ? "activated" : "deactivated"} successfully`,
      staff,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getStaff,
  createStaff,
  setStaffActive,
};
