const fs = require("node:fs/promises");
const path = require("node:path");
const { randomBytes } = require("node:crypto");

const imageDirectory = path.join(__dirname, "..", "..", "uploads", "vehicles");
const maximumImageBytes = 5 * 1024 * 1024;

function readImageDataUrl(dataUrl) {
  if (typeof dataUrl !== "string") {
    const error = new Error("Choose a vehicle image");
    error.code = "INVALID_VEHICLE_IMAGE";
    throw error;
  }

  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) {
    const error = new Error("Vehicle image must be PNG, JPEG, or WebP");
    error.code = "INVALID_VEHICLE_IMAGE";
    throw error;
  }

  const [, format, encoded] = match;
  const buffer = Buffer.from(encoded, "base64");
  if (
    buffer.length === 0 ||
    buffer.length > maximumImageBytes ||
    buffer.toString("base64").replace(/=+$/, "") !== encoded.replace(/=+$/, "")
  ) {
    const error = new Error("Vehicle image must be a valid image no larger than 5 MB");
    error.code = "INVALID_VEHICLE_IMAGE";
    throw error;
  }

  const hasValidSignature = format === "png"
    ? buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : format === "jpeg"
      ? buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255
      : buffer.length >= 12 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP";
  if (!hasValidSignature) {
    const error = new Error("The selected file does not match its image format");
    error.code = "INVALID_VEHICLE_IMAGE";
    throw error;
  }

  return { buffer, extension: format === "jpeg" ? "jpg" : format };
}

async function saveVehicleImage(dataUrl) {
  const { buffer, extension } = readImageDataUrl(dataUrl);
  await fs.mkdir(imageDirectory, { recursive: true });
  const fileName = `${randomBytes(16).toString("hex")}.${extension}`;
  const absolutePath = path.join(imageDirectory, fileName);
  await fs.writeFile(absolutePath, buffer, { flag: "wx" });
  return {
    filePath: `/media/vehicles/${fileName}`,
    absolutePath,
  };
}

async function removeVehicleImage(absolutePath) {
  if (path.dirname(path.resolve(absolutePath)) !== path.resolve(imageDirectory)) {
    throw new Error("Refusing to remove a file outside the vehicle image directory");
  }
  await fs.unlink(absolutePath);
}

async function removeVehicleImageByPath(filePath) {
  if (typeof filePath !== "string" || !filePath.startsWith("/media/vehicles/")) {
    return;
  }

  const match = /^\/media\/vehicles\/([a-f0-9]{32}\.(?:png|jpg|webp))$/i.exec(filePath);
  if (!match) {
    throw new Error("Stored vehicle image path is invalid");
  }

  try {
    await removeVehicleImage(path.join(imageDirectory, match[1]));
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

module.exports = {
  saveVehicleImage,
  removeVehicleImage,
  removeVehicleImageByPath,
};
