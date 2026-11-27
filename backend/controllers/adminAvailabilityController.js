const Appointment = require("../models/Appointment");
const AdminAuditLog = require("../models/AdminAuditLog");
const DoctorAvailability = require("../models/DoctorAvailability");
const Doctor = require("../models/Doctor");
const User = require("../models/User");
const {
  availabilitySchema,
  availabilityUpdateSchema,
  objectIdSchema,
} = require("../validators/availabilityValidators");
const {
  adminAuditReasonSchema,
  adminAvailabilityQuerySchema,
} = require("../validators/adminAvailabilityValidators");
const {
  businessDateTimeToUtc,
  getBusinessDate,
  toCanonicalDateKey,
} = require("../utils/timezone");

const availabilityProjection =
  "_id doctorId date startTime endTime slotDuration breaks status createdAt updatedAt";
const activeAppointmentStatuses = [
  "REQUESTED",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "PAYMENT_PENDING",
];

function safeAvailability(availability) {
  return {
    id: availability._id,
    doctorId: availability.doctorId,
    date: availability.date,
    startTime: availability.startTime,
    endTime: availability.endTime,
    slotDuration: availability.slotDuration,
    breaks: availability.breaks,
    status: availability.status,
    createdAt: availability.createdAt,
    updatedAt: availability.updatedAt,
  };
}

function validationError(res, error, message = "Availability data is invalid.") {
  return res.status(400).json({
    message,
    errors: error.flatten().fieldErrors,
  });
}

function parseId(id, res, field = "availabilityId") {
  const result = objectIdSchema.safeParse(id);
  if (!result.success) {
    return res.status(400).json({
      message: "Availability ID is invalid.",
      errors: { [field]: result.error.issues.map((issue) => issue.message) },
    });
  }
  return result.data;
}

function dateToString(date) {
  return getBusinessDate(new Date(date));
}

function dateRange(date) {
  const start = businessDateTimeToUtc(date, "00:00");
  return start
    ? {
        $gte: start,
        $lt: new Date(start.getTime() + 24 * 60 * 60 * 1000),
      }
    : null;
}

async function hasBookedAppointments(doctorId, date) {
  const slotStart = dateRange(date);
  if (!slotStart) {
    return false;
  }
  return Appointment.exists({
    doctorId,
    slotStart,
    status: { $in: activeAppointmentStatuses },
  });
}

async function ensurePublishableDoctor(doctorId) {
  const doctor = await Doctor.findById(doctorId)
    .select("userId verificationStatus")
    .lean();
  if (!doctor) {
    return { status: 404, message: "Schedule doctor profile not found." };
  }
  if (doctor.verificationStatus !== "approved") {
    return { status: 403, message: "Only approved doctors can publish schedules." };
  }

  const user = await User.findOne({
    _id: doctor.userId,
    role: "doctor",
    isActive: true,
  })
    .select("_id")
    .lean();
  if (!user) {
    return { status: 403, message: "Inactive doctor accounts cannot publish schedules." };
  }
  return null;
}

async function createAuditOrRollback({
  req,
  availabilityId,
  before,
  afterStatus,
  action,
  reason,
  rollback,
  failureMessage,
}) {
  try {
    await AdminAuditLog.create({
      adminUserId: req.user.id,
      action,
      resourceType: "DoctorAvailability",
      resourceId: availabilityId,
      beforeStatus: before.status,
      afterStatus,
      reason,
    });
    return null;
  } catch (error) {
    console.error(
      "Admin schedule audit logging failed:",
      error.code || "AUDIT_LOG_CREATE_FAILED",
    );

    try {
      await rollback();
      return {
        status: 500,
        body: {
          message: failureMessage,
        },
      };
    } catch (rollbackError) {
      console.error(
        "Admin schedule rollback failed:",
        rollbackError.code || rollbackError.message || "ROLLBACK_FAILED",
      );
      return {
        status: 500,
        body: {
          message: "Schedule change and audit logging are inconsistent.",
        },
      };
    }
  }
}

async function listSchedules(req, res) {
  const queryResult = adminAvailabilityQuerySchema.safeParse(req.query);
  if (!queryResult.success) {
    return validationError(
      res,
      queryResult.error,
      "Schedule query parameters are invalid.",
    );
  }

  try {
    const { page, limit, doctorId, date, status } = queryResult.data;
    const query = {
      ...(doctorId ? { doctorId } : {}),
      ...(date ? { date: toCanonicalDateKey(date) } : {}),
      ...(status ? { status } : {}),
    };
    const [schedules, total] = await Promise.all([
      DoctorAvailability.find(query)
        .sort({ date: 1, startTime: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select(availabilityProjection)
        .lean(),
      DoctorAvailability.countDocuments(query),
    ]);

    return res.status(200).json({
      schedules: schedules.map(safeAvailability),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve doctor schedules.",
    });
  }
}

async function getSchedule(req, res) {
  const availabilityId = parseId(req.params.availabilityId, res);
  if (!availabilityId || typeof availabilityId !== "string") {
    return;
  }

  try {
    const schedule = await DoctorAvailability.findById(availabilityId)
      .select(availabilityProjection)
      .lean();
    if (!schedule) {
      return res.status(404).json({ message: "Schedule not found." });
    }
    return res.status(200).json({
      schedule: safeAvailability(schedule),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve doctor schedule.",
    });
  }
}

async function updateSchedule(req, res) {
  const availabilityId = parseId(req.params.availabilityId, res);
  if (!availabilityId || typeof availabilityId !== "string") {
    return;
  }

  const { reason, ...scheduleBody } = req.body || {};
  const reasonResult = adminAuditReasonSchema.safeParse(reason);
  const validationResult = availabilityUpdateSchema.safeParse(scheduleBody);
  if (!reasonResult.success || !validationResult.success) {
    return res.status(400).json({
      message: "Schedule data is invalid.",
      errors: {
        ...(reasonResult.success
          ? {}
          : { reason: reasonResult.error.issues.map((issue) => issue.message) }),
        ...(validationResult.success
          ? {}
          : validationResult.error.flatten().fieldErrors),
      },
    });
  }

  try {
    const existing = await DoctorAvailability.findById(availabilityId)
      .select(availabilityProjection)
      .lean();
    if (!existing) {
      return res.status(404).json({ message: "Schedule not found." });
    }

    const merged = {
      date: dateToString(existing.date),
      startTime: existing.startTime,
      endTime: existing.endTime,
      slotDuration: existing.slotDuration,
      breaks: existing.breaks || [],
      status: existing.status,
      ...validationResult.data,
    };
    const mergedValidation = availabilitySchema.safeParse(merged);
    if (!mergedValidation.success) {
      return validationError(res, mergedValidation.error, "Schedule data is invalid.");
    }

    const scheduleFieldsChanged =
      merged.date !== dateToString(existing.date) ||
      merged.startTime !== existing.startTime ||
      merged.endTime !== existing.endTime ||
      merged.slotDuration !== existing.slotDuration ||
      JSON.stringify(merged.breaks || []) !==
        JSON.stringify(existing.breaks || []);
    const oldDate = dateToString(existing.date);
    const newDate = merged.date;
    if (
      scheduleFieldsChanged &&
      ((await hasBookedAppointments(existing.doctorId, oldDate)) ||
        (newDate !== oldDate &&
          (await hasBookedAppointments(existing.doctorId, newDate))))
    ) {
      return res.status(409).json({
        message: "Schedule with booked appointments cannot be changed.",
      });
    }
    if (mergedValidation.data.status === "published") {
      const publishError = await ensurePublishableDoctor(existing.doctorId);
      if (publishError) {
        return res.status(publishError.status).json({
          message: publishError.message,
        });
      }
    }

    const updated = await DoctorAvailability.findOneAndUpdate(
      { _id: availabilityId, updatedAt: existing.updatedAt },
      {
        $set: {
          ...mergedValidation.data,
          date: toCanonicalDateKey(mergedValidation.data.date),
        },
      },
      { new: true, runValidators: true },
    )
      .select(availabilityProjection)
      .lean();
    if (!updated) {
      return res.status(409).json({
        message: "Schedule changed concurrently.",
      });
    }

    const auditFailure = await createAuditOrRollback({
      req,
      availabilityId,
      before: existing,
      afterStatus: updated.status,
      action: "DOCTOR_SCHEDULE_UPDATED",
      reason: reasonResult.data,
      rollback: async () => {
        const rolledBack = await DoctorAvailability.findOneAndUpdate(
          { _id: availabilityId, updatedAt: updated.updatedAt },
          {
            $set: {
              doctorId: existing.doctorId,
              date: existing.date,
              startTime: existing.startTime,
              endTime: existing.endTime,
              slotDuration: existing.slotDuration,
              breaks: existing.breaks || [],
              status: existing.status,
            },
          },
          { new: true, runValidators: true },
        );
        if (!rolledBack) {
          throw new Error("Schedule changed before audit rollback.");
        }
      },
      failureMessage:
        "Schedule change was not completed because audit logging failed.",
    });
    if (auditFailure) {
      return res.status(auditFailure.status).json(auditFailure.body);
    }

    return res.status(200).json({
      message: "Doctor schedule updated successfully.",
      schedule: safeAvailability(updated),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "Schedule already exists for this date.",
      });
    }
    return res.status(500).json({
      message: "Unable to update doctor schedule.",
    });
  }
}

async function deleteSchedule(req, res) {
  const availabilityId = parseId(req.params.availabilityId, res);
  if (!availabilityId || typeof availabilityId !== "string") {
    return;
  }

  const reasonResult = adminAuditReasonSchema.safeParse(req.body?.reason);
  if (!reasonResult.success) {
    return validationError(
      res,
      reasonResult.error,
      "Schedule deletion data is invalid.",
    );
  }

  try {
    const existing = await DoctorAvailability.findById(availabilityId)
      .select(availabilityProjection)
      .lean();
    if (!existing) {
      return res.status(404).json({ message: "Schedule not found." });
    }
    if (await hasBookedAppointments(existing.doctorId, dateToString(existing.date))) {
      return res.status(409).json({
        message: "Schedule with booked appointments cannot be unpublished.",
      });
    }

    const unpublished = await DoctorAvailability.findOneAndUpdate(
      {
        _id: availabilityId,
        updatedAt: existing.updatedAt,
      },
      { $set: { status: "draft" } },
      { new: true, runValidators: true },
    )
      .select(availabilityProjection)
      .lean();
    if (!unpublished) {
      return res.status(409).json({
        message: "Schedule changed concurrently.",
      });
    }

    const auditFailure = await createAuditOrRollback({
      req,
      availabilityId,
      before: existing,
      afterStatus: unpublished.status,
      action: "DOCTOR_SCHEDULE_UNPUBLISHED",
      reason: reasonResult.data,
      rollback: async () => {
        const rolledBack = await DoctorAvailability.findOneAndUpdate(
          {
            _id: availabilityId,
            status: "draft",
            updatedAt: unpublished.updatedAt,
          },
          { $set: { status: existing.status } },
          { new: true, runValidators: true },
        );
        if (!rolledBack) {
          throw new Error("Schedule changed before audit rollback.");
        }
      },
      failureMessage:
        "Schedule change was not completed because audit logging failed.",
    });
    if (auditFailure) {
      return res.status(auditFailure.status).json(auditFailure.body);
    }

    return res.status(200).json({
      message: "Doctor schedule unpublished successfully.",
      schedule: safeAvailability(unpublished),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to delete doctor schedule.",
    });
  }
}

module.exports = {
  deleteSchedule,
  getSchedule,
  listSchedules,
  updateSchedule,
};
