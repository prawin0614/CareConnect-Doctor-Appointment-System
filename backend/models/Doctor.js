const mongoose = require("mongoose");

const doctorSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    specialtyIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Specialty",
      },
    ],
    qualifications: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 200,
    },
    registrationNumber: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 100,
    },
    experience: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    consultationFee: {
      type: Number,
      required: true,
      min: 0,
      max: 1000000,
    },
    clinicIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Clinic",
      },
    ],
    languagesSpoken: {
      type: [String],
      default: [],
    },
    consultationTypes: {
      type: [String],
      enum: ["in-person", "telemedicine"],
      default: ["in-person", "telemedicine"],
    },
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    photoUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      validate: {
        validator(value) {
          if (value === undefined) return true;
          try {
            const url = new URL(value);
            return (
              url.protocol === "https:" &&
              Boolean(url.hostname) &&
              !url.username &&
              !url.password
            );
          } catch {
            return false;
          }
        },
        message: "Photo URL must be a valid HTTPS URL.",
      },
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("Doctor", doctorSchema);
