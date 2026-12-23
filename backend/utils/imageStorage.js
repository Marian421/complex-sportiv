const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const multer = require("multer");
const config = require("../config");

const extensions = { "image/jpeg": ".jpg", "image/png": ".png" };

// The file stays in memory until the request has passed validation.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, file.mimetype in extensions),
});

const saveLocal = async (file) => {
  const name = crypto.randomUUID() + extensions[file.mimetype];
  const dir = path.join(config.images.dir, "fields");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), file.buffer);
  return `${config.images.publicBase}/fields/${name}`;
};

const saveCloudinary = (file) =>
  new Promise((resolve, reject) => {
    const cloudinary = require("cloudinary").v2; // reads CLOUDINARY_URL
    cloudinary.uploader
      .upload_stream({ folder: "fields" }, (err, result) =>
        err ? reject(err) : resolve(result.secure_url),
      )
      .end(file.buffer);
  });

const saveImage =
  config.images.storage === "local" ? saveLocal : saveCloudinary;

module.exports = { upload, saveImage };
