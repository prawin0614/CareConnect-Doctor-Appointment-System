const mongoose = require("mongoose");

const appointmentStatuses = [
  "REQUESTED",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
  "CANCELLED",
  "RESCHEDULED",
  "DECLINED",
  "NO_SHOW",
  "PAYMENT_PENDING",
];
const reservingAppointmentStatuses = [
  "REQUESTED",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "PAYMENT_PENDING",
];

const appointmentSchema = new mongoose.Schema(
  {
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
    clinicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Clinic",
      required: true,
    },
    slotStart: {
      type: Date,
      required: true,
    },
    slotEnd: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: appointmentStatuses,
      default: "REQUESTED",
      required: true,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 1000,
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    consultationType: {
      type: String,
      enum: ["in-person", "telemedicine"],
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

appointmentSchema.index(
  { doctorId: 1, slotStart: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: reservingAppointmentStatuses },
    },
  },
);
appointmentSchema.index({ patientId: 1, slotStart: -1, status: 1 });
appointmentSchema.index({ doctorId: 1, slotStart: -1, status: 1 });
appointmentSchema.index({ status: 1, slotStart: 1 });

module.exports = mongoose.model("Appointment", appointmentSchema);
