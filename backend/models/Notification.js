const mongoose = require("mongoose");

const notificationStatuses = ["pending", "processing", "sent", "failed", "obsolete"];

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
    },
    reminderType: {
      type: String,
      enum: ["24h", "1h"],
      required: true,
    },
    appointmentSlotStart: {
      type: Date,
      required: true,
    },
    scheduledFor: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: notificationStatuses,
      default: "pending",
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lockedAt: Date,
    deliveredAt: Date,
    lastErrorCode: String,
  },
  { timestamps: true },
);

notificationSchema.index(
  { appointmentId: 1, reminderType: 1 },
  { unique: true },
);
notificationSchema.index({ status: 1, scheduledFor: 1 });
notificationSchema.index({ recipientId: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
