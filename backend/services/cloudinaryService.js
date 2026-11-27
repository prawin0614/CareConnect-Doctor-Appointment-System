const { v2: cloudinary } = require("cloudinary");

function getCloudinaryConfiguration() {
  const cloud_name = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const api_key = process.env.CLOUDINARY_API_KEY?.trim();
  const api_secret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloud_name || !api_key || !api_secret) {
    const error = new Error("Cloudinary is not configured.");
    error.code = "CLOUDINARY_NOT_CONFIGURED";
    throw error;
  }
  return { cloud_name, api_key, api_secret, secure: true };
}

async function uploadDoctorProfilePhoto(imageBuffer, doctorId) {
  if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
    throw new Error("A non-empty image buffer is required.");
  }

  cloudinary.config(getCloudinaryConfiguration());
  const result = await new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        {
          folder: "careconnect/doctor-profiles",
          public_id: String(doctorId),
          overwrite: true,
          invalidate: true,
          resource_type: "image",
          allowed_formats: ["jpg", "png", "webp"],
        },
        (error, uploaded) => {
          if (error) {
            reject(error);
            return;
          }
          resolve(uploaded);
        },
      )
      .end(imageBuffer);
  });

  if (typeof result?.secure_url !== "string") {
    throw new Error("Cloudinary did not return a secure image URL.");
  }
  try {
    if (new URL(result.secure_url).protocol !== "https:") {
      throw new Error("Cloudinary returned an insecure image URL.");
    }
  } catch {
    throw new Error("Cloudinary did not return a valid secure image URL.");
  }
  return result.secure_url;
}

module.exports = { uploadDoctorProfilePhoto };
