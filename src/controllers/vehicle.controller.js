const vehicleModel = require("../models/vehicle.model");
const { parseLocalDateTime } = require("../utils/date.util");
const {
  removeVehicleImage,
  removeVehicleImageByPath,
  saveVehicleImage,
} = require("../services/vehicle-image.service");

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const getVehicles = async (_req, res, next) => {
  try {
    const vehicles = await vehicleModel.findAll();
    return res.status(200).json({ vehicles });
  } catch (error) {
    return next(error);
  }
};

const getAvailableVehicles = async (req, res, next) => {
  const pickup = parseLocalDateTime(req.query.pickupAt);
  const due = parseLocalDateTime(req.query.dueAt);

  if (!pickup || !due || due.timestamp <= pickup.timestamp) {
    return res.status(400).json({
      message: "Valid pickup and return times are required; return must be after pickup",
    });
  }

  try {
    const vehicles = await vehicleModel.findAvailable(
      pickup.sqlValue,
      due.sqlValue,
    );
    return res.status(200).json({ vehicles });
  } catch (error) {
    return next(error);
  }
};

const updateVehicleStatus = async (req, res, next) => {
  const vehicleId = parseId(req.params.id);
  if (!vehicleId) {
    return res.status(400).json({ message: "Invalid vehicle id" });
  }

  const status =
    typeof req.body?.status === "string" ? req.body.status.trim().toLowerCase() : "";
  if (!["available", "maintenance", "damaged", "unavailable"].includes(status)) {
    return res.status(400).json({
      message: "Choose Available, Maintenance, Damaged, or Unavailable",
    });
  }

  try {
    const vehicle = await vehicleModel.updateStatus(vehicleId, status);
    return res.status(200).json({
      message: "Vehicle status updated successfully",
      vehicle,
    });
  } catch (error) {
    if (error.code === "VEHICLE_NOT_FOUND") {
      return res.status(404).json({ message: "Vehicle not found" });
    }
    if (error.code === "VEHICLE_HAS_ACTIVE_RENTAL") {
      return res.status(409).json({ message: error.message });
    }
    return next(error);
  }
};

const deleteVehicle = async (req, res, next) => {
  const vehicleId = parseId(req.params.id);
  if (!vehicleId) {
    return res.status(400).json({ message: "Invalid vehicle id" });
  }

  try {
    const result = await vehicleModel.deleteOrArchive(vehicleId);
    if (result.action === "deleted") {
      try {
        await Promise.all(result.photo_paths.map(removeVehicleImageByPath));
      } catch (cleanupError) {
        const error = new Error(
          `Vehicle was deleted, but an uploaded image could not be removed: ${cleanupError.message}`,
        );
        error.cause = cleanupError;
        return next(error);
      }
    }

    return res.status(200).json({
      action: result.action,
      message: result.action === "archived"
        ? "Vehicle archived from the active fleet; rental history was kept"
        : "Vehicle deleted from the fleet",
    });
  } catch (error) {
    if (error.code === "VEHICLE_NOT_FOUND") {
      return res.status(404).json({ message: "Vehicle not found" });
    }
    if (error.code === "VEHICLE_HAS_OPEN_RENTAL") {
      return res.status(409).json({ message: error.message });
    }
    return next(error);
  }
};

const supportedCategories = [
  "motorcycle",
  "electric-motorcycle",
  "bicycle",
  "electric-bicycle",
];

const parseVehicleInput = (body) => {
  const ratePlanValue = body?.ratePlanId;
  return {
    name: typeof body?.name === "string" ? body.name.trim() : "",
    plateNumber: typeof body?.plateNumber === "string"
      ? body.plateNumber.trim().toUpperCase()
      : "",
    category: typeof body?.category === "string" ? body.category.trim() : "",
    year: body?.year === "" || body?.year == null ? null : Number(body.year),
    color: typeof body?.color === "string" ? body.color.trim() : "",
    ratePlanName: typeof body?.ratePlanName === "string"
      ? body.ratePlanName.trim()
      : "",
    price24h: Number(body?.pricePerDay),
    extraHourRate: Number(body?.extraHourRate),
    depositAmount: Number(body?.deposit),
    kmLimit24h: Number(body?.kmLimit24h),
    ratePlanId: ratePlanValue == null || ratePlanValue === ""
      ? null
      : parseId(ratePlanValue),
    invalidRatePlanId: ratePlanValue != null &&
      ratePlanValue !== "" &&
      !parseId(ratePlanValue),
  };
};

const getVehicleInputError = (input) => {
  if (!input.name || input.name.length > 150 || !input.plateNumber || input.plateNumber.length > 50) {
    return "Vehicle name and a plate number (up to 50 characters) are required";
  }
  if (!supportedCategories.includes(input.category)) {
    return "Choose a supported motorcycle or bicycle category";
  }
  if (input.year !== null && (!Number.isInteger(input.year) || input.year < 1886 || input.year > new Date().getFullYear() + 1)) {
    return "Enter a valid vehicle year";
  }
  if (input.color.length > 50) {
    return "Vehicle color must be at most 50 characters";
  }
  if (!input.ratePlanName || input.ratePlanName.length > 100) {
    return "A rate plan name is required";
  }
  if (!Number.isFinite(input.price24h) || input.price24h <= 0) {
    return "Daily rental price must be greater than zero";
  }
  if (!Number.isFinite(input.extraHourRate) || input.extraHourRate < 0) {
    return "Extra-hour rate must be a non-negative amount";
  }
  if (!Number.isFinite(input.depositAmount) || input.depositAmount <= 0) {
    return "Security deposit must be greater than zero";
  }
  if (!Number.isInteger(input.kmLimit24h) || input.kmLimit24h <= 0) {
    return "Daily distance limit must be a positive whole number";
  }
  if (input.invalidRatePlanId) {
    return "The selected shared rate plan is invalid; reload the vehicle and try again";
  }
  return null;
};

const createVehicle = async (req, res, next) => {
  const input = parseVehicleInput(req.body);
  const inputError = getVehicleInputError(input);
  if (inputError) {
    return res.status(400).json({ message: inputError });
  }

  let savedImage;
  try {
    savedImage = await saveVehicleImage(req.body?.photoDataUrl);
    const vehicle = await vehicleModel.create({
      ...input,
      photoPath: savedImage.filePath,
    });
    return res.status(201).json({
      message: "Vehicle added successfully",
      vehicle,
    });
  } catch (error) {
    if (savedImage) {
      await removeVehicleImage(savedImage.absolutePath);
    }
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "A vehicle with that plate number already exists" });
    }
    if (error.code === "INVALID_VEHICLE_IMAGE" || error.code === "INVALID_VEHICLE_CATEGORY") {
      return res.status(400).json({ message: error.message });
    }
    return next(error);
  }
};

const updateVehicle = async (req, res, next) => {
  const vehicleId = parseId(req.params.id);
  if (!vehicleId) {
    return res.status(400).json({ message: "Invalid vehicle id" });
  }

  const input = parseVehicleInput(req.body);
  const inputError = getVehicleInputError(input);
  if (inputError) {
    return res.status(400).json({ message: inputError });
  }

  let savedImage;
  let result;
  try {
    if (req.body?.photoDataUrl !== undefined) {
      savedImage = await saveVehicleImage(req.body.photoDataUrl);
    }
    result = await vehicleModel.update({
      vehicleId,
      ...input,
      photoPath: savedImage?.filePath,
    });
  } catch (error) {
    if (savedImage) {
      try {
        await removeVehicleImage(savedImage.absolutePath);
      } catch (cleanupError) {
        return next(cleanupError);
      }
    }
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "A vehicle with that plate number already exists" });
    }
    if (error.code === "VEHICLE_NOT_FOUND") {
      return res.status(404).json({ message: "Vehicle not found" });
    }
    if (error.code === "VEHICLE_HAS_RENTAL_HISTORY") {
      return res.status(409).json({ message: error.message });
    }
    if (
      error.code === "INVALID_VEHICLE_IMAGE" ||
      error.code === "INVALID_VEHICLE_CATEGORY" ||
      error.code === "VEHICLE_RATE_PLAN_NOT_FOUND"
    ) {
      return res.status(400).json({ message: error.message });
    }
    return next(error);
  }

  if (result.old_photo_path) {
    try {
      await removeVehicleImageByPath(result.old_photo_path);
    } catch (cleanupError) {
      const error = new Error(
        `Vehicle details were updated, but the previous uploaded image could not be removed: ${cleanupError.message}`,
      );
      error.cause = cleanupError;
      return next(error);
    }
  }

  return res.status(200).json({
    message: "Vehicle information updated successfully",
    vehicleId,
  });
};

module.exports = {
  getVehicles,
  getAvailableVehicles,
  updateVehicleStatus,
  updateVehicle,
  deleteVehicle,
  createVehicle,
};