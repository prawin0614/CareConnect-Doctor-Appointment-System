const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
      unique: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: {
        validator: Number.isInteger,
        message: "Rating must be a whole number.",
      },
    },
    comment: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    moderationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "visible", "hidden"],
      default: "pending",
      required: true,
    },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    moderatedAt: {
      type: Date,
    },
    moderationAction: {
      type: String,
      enum: ["approved", "rejected", "visible", "hidden"],
    },
  },
  {
    timestamps: true,
  },
);

reviewSchema.index({ doctorId: 1, moderationStatus: 1, createdAt: -1 });
reviewSchema.index({ patientId: 1, createdAt: -1 });

module.exports = mongoose.model("Review", reviewSchema);
