const multer = require("multer");

const maximumImageSize = 5 * 1024 * 1024;
const supportedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const parseDoctorPhoto = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maximumImageSize,
    files: 1,
    fields: 0,
    parts: 1,
  },
  fileFilter(req, file, callback) {
    if (!supportedMimeTypes.has(file.mimetype)) {
      const error = new Error("Only JPEG, PNG, and WebP images are allowed.");
      error.code = "UNSUPPORTED_IMAGE_TYPE";
      callback(error);
      return;
    }
    callback(null, true);
  },
});

function doctorPhotoUpload(req, res, next) {
  parseDoctorPhoto.single("photo")(req, res, (error) => {
    if (!error) return next();

    if (
      error instanceof multer.MulterError &&
      error.code === "LIMIT_FILE_SIZE"
    ) {
      return res.status(413).json({
        message: "Doctor profile photos must be 5 MB or smaller.",
      });
    }
    if (error.code === "UNSUPPORTED_IMAGE_TYPE") {
      return res.status(415).json({
        message: "Only JPEG, PNG, and WebP images are allowed.",
      });
    }
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ message: "Invalid image upload." });
    }
    return res.status(400).json({ message: "Invalid image upload." });
  });
}

module.exports = doctorPhotoUpload;
