const Appointment = require("../models/Appointment");
const Notification = require("../models/Notification");
const {
  getBusinessDate,
  getBusinessMinutes,
} = require("../utils/timezone");
const { getNotificationProvider } = require("./notificationProvider");

const REMINDER_INTERVALS = [
  { type: "24h", minutes: 24 * 60 },
  { type: "1h", minutes: 60 },
];
const ELIGIBLE_STATUSES = [
  "REQUESTED",
  "CONFIRMED",
  "PAYMENT_PENDING",
];
const MAX_ATTEMPTS = 3;
const PROCESSING_LEASE_MS = 5 * 60 * 1000;

function ensureNotificationStore() {
  if (Notification.db?.readyState !== 1) {
    const error = new Error("Notification store is unavailable.");
    error.code = "NOTIFICATION_STORE_UNAVAILABLE";
    throw error;
  }
}

function appointmentIsEligible(appointment) {
  if (!appointment || !ELIGIBLE_STATUSES.includes(appointment.status)) {
    return false;
  }
  if (!(appointment.slotStart instanceof Date) || Number.isNaN(appointment.slotStart.getTime())) {
    return false;
  }
  if (!(appointment.slotEnd instanceof Date) || Number.isNaN(appointment.slotEnd.getTime())) {
    return false;
  }
  return (
    appointment.slotEnd > appointment.slotStart &&
    getBusinessDate(appointment.slotStart) !== null &&
    getBusinessMinutes(appointment.slotStart) !== null
  );
}

function notificationPayload(notification) {
  return {
    appointmentId: String(notification.appointmentId),
    reminderType: notification.reminderType,
    scheduledFor: notification.scheduledFor.toISOString(),
    appointmentSlotStart: notification.appointmentSlotStart.toISOString(),
  };
}

async function scheduleAppointmentReminders(appointment) {
  if (!appointmentIsEligible(appointment) || appointment.slotStart <= new Date()) {
    return { scheduled: 0 };
  }

  let scheduled = 0;
  ensureNotificationStore();
  for (const reminder of REMINDER_INTERVALS) {
    const scheduledFor = new Date(
      appointment.slotStart.getTime() - reminder.minutes * 60 * 1000,
    );
    try {
      await Notification.updateOne(
        {
          appointmentId: appointment._id,
          reminderType: reminder.type,
        },
        {
          $set: {
            recipientId: appointment.patientId,
            appointmentSlotStart: appointment.slotStart,
            scheduledFor,
            status: "pending",
            attempts: 0,
            lockedAt: null,
            deliveredAt: null,
            lastErrorCode: null,
          },
          $setOnInsert: {
            appointmentId: appointment._id,
            reminderType: reminder.type,
          },
        },
        { upsert: true },
      );
    } catch (error) {
      if (error?.code !== 11000) {
        throw error;
      }
      await Notification.updateOne(
        { appointmentId: appointment._id, reminderType: reminder.type },
        {
          $set: {
            recipientId: appointment.patientId,
            appointmentSlotStart: appointment.slotStart,
            scheduledFor,
            status: "pending",
            attempts: 0,
            lockedAt: null,
            deliveredAt: null,
            lastErrorCode: null,
          },
        },
      );
    }
    scheduled += 1;
  }
  return { scheduled };
}

async function invalidateAppointmentReminders(appointmentId) {
  ensureNotificationStore();
  return Notification.updateMany(
    {
      appointmentId,
      status: { $in: ["pending", "processing"] },
    },
    {
      $set: {
        status: "obsolete",
        lockedAt: null,
      },
    },
  );
}

async function processDueReminder(now = new Date()) {
  ensureNotificationStore();
  const reminder = await Notification.findOneAndUpdate(
    {
      attempts: { $lt: MAX_ATTEMPTS },
      $or: [
        { status: "pending", scheduledFor: { $lte: now } },
        {
          status: "processing",
          lockedAt: { $lte: new Date(now.getTime() - PROCESSING_LEASE_MS) },
        },
      ],
    },
    {
      $set: { status: "processing", lockedAt: now },
      $inc: { attempts: 1 },
    },
    { new: true, sort: { scheduledFor: 1, _id: 1 } },
  ).lean();

  if (!reminder) {
    return { status: "empty" };
  }

  const appointment = await Appointment.findOne({
    _id: reminder.appointmentId,
    patientId: reminder.recipientId,
  })
    .select("_id patientId slotStart slotEnd status")
    .lean();

  if (
    !appointmentIsEligible(appointment) ||
    appointment.slotStart.getTime() !== reminder.appointmentSlotStart.getTime()
  ) {
    await Notification.updateOne(
      { _id: reminder._id, status: "processing" },
      { $set: { status: "obsolete", lockedAt: null } },
    );
    return { status: "obsolete", notificationId: reminder._id };
  }

  try {
    await getNotificationProvider().send({
      recipientId: reminder.recipientId,
      payload: notificationPayload(reminder),
      idempotencyKey: String(reminder._id),
    });
  } catch (error) {
    await Notification.updateOne(
      { _id: reminder._id, status: "processing" },
      {
        $set: {
          status: reminder.attempts < MAX_ATTEMPTS ? "pending" : "failed",
          lockedAt: null,
          lastErrorCode: error?.code || "NOTIFICATION_DELIVERY_FAILED",
        },
      },
    );
    return {
      status: "failed",
      notificationId: reminder._id,
      errorCode: error?.code || "NOTIFICATION_DELIVERY_FAILED",
    };
  }

  await Notification.updateOne(
    { _id: reminder._id, status: "processing" },
    {
      $set: {
        status: "sent",
        lockedAt: null,
        deliveredAt: new Date(),
      },
    },
  );
  return { status: "sent", notificationId: reminder._id };
}

async function listPatientNotifications(patientId, page = 1, limit = 20) {
  ensureNotificationStore();
  const skip = (page - 1) * limit;
  const [notifications, total] = await Promise.all([
    Notification.find({ recipientId: patientId, status: "sent" })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .select("_id appointmentId reminderType scheduledFor deliveredAt createdAt")
      .lean(),
    Notification.countDocuments({ recipientId: patientId, status: "sent" }),
  ]);
  return { notifications, total };
}

module.exports = {
  ELIGIBLE_STATUSES,
  MAX_ATTEMPTS,
  PROCESSING_LEASE_MS,
  REMINDER_INTERVALS,
  appointmentIsEligible,
  invalidateAppointmentReminders,
  listPatientNotifications,
  processDueReminder,
  scheduleAppointmentReminders,
};
