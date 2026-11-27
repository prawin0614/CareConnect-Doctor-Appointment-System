const Doctor = require("../models/Doctor");
const User = require("../models/User");
const Clinic = require("../models/Clinic");
const DoctorAvailability = require("../models/DoctorAvailability");
const Appointment = require("../models/Appointment");
const AdminAuditLog = require("../models/AdminAuditLog");
const { appointmentSchema } = require("../validators/appointmentValidators");
const {
  cancellationSchema,
} = require("../validators/appointmentCancellationValidators");
const {
  rescheduleSchema,
} = require("../validators/appointmentReschedulingValidators");
const {
  appointmentHistoryQuerySchema,
  objectIdSchema,
} = require("../validators/appointmentHistoryValidators");
const {
  appointmentStatusUpdateSchema,
} = require("../validators/appointmentStatusValidators");
const { openingHoursSchema } = require("../validators/clinicValidators");
const {
  businessDateTimeToUtc,
  getBusinessDate,
  getBusinessMinutes,
  getBusinessWeekday,
  isSlotGridAligned,
  toCanonicalDateKey,
} = require("../utils/timezone");
const {
  invalidateAppointmentReminders,
  scheduleAppointmentReminders,
} = require("../services/notificationService");

function minutes(value) {
  const [hours, mins] = value.split(":").map(Number);
  return hours * 60 + mins;
}

function timeString(minutesValue) {
  return `${String(Math.floor(minutesValue / 60)).padStart(2, "0")}:${String(
    minutesValue % 60,
  ).padStart(2, "0")}`;
}

function overlapsBreak(start, end, breaks) {
  return breaks.some(
    (currentBreak) =>
      start < minutes(currentBreak.endTime) &&
      end > minutes(currentBreak.startTime),
  );
}

function isWithinClinicOpeningHours(clinic, slotStart, slotEnd) {
  const openingHours = clinic?.openingHours;
  if (!openingHours) {
    return true;
  }
  if (!openingHoursSchema.safeParse(openingHours).success) {
    return false;
  }

  const day = getBusinessWeekday(slotStart);
  const hours = day ? openingHours[day] : null;
  if (!hours) {
    return true;
  }

  const openingMinutes = minutes(hours.open);
  const closingMinutes = minutes(hours.close);
  const startMinutes = getBusinessMinutes(slotStart);
  const endMinutes = getBusinessMinutes(slotEnd);

  return (
    startMinutes !== null &&
    endMinutes !== null &&
    startMinutes >= openingMinutes &&
    endMinutes <= closingMinutes
  );
}

function safeAppointment(appointment) {
  return {
    id: appointment._id,
    patientId: appointment.patientId,
    doctorId: appointment.doctorId,
    clinicId: appointment.clinicId,
    slotStart: appointment.slotStart,
    slotEnd: appointment.slotEnd,
    status: appointment.status,
    reason: appointment.reason,
    ...(appointment.cancellationReason
      ? { cancellationReason: appointment.cancellationReason }
      : {}),
    consultationType: appointment.consultationType,
    createdAt: appointment.createdAt,
    updatedAt: appointment.updatedAt,
  };
}

function validationError(res, error) {
  return res.status(400).json({
    message: "Appointment data is invalid.",
    errors: error.flatten().fieldErrors,
  });
}

const appointmentProjection =
  "_id patientId doctorId clinicId slotStart slotEnd status reason cancellationReason consultationType createdAt updatedAt";

const cancellableStatuses = ["REQUESTED", "CONFIRMED"];
const doctorDeclinableStatuses = ["REQUESTED"];
const reschedulableStatuses = ["REQUESTED", "CONFIRMED"];
const doctorStatusTransitions = {
  REQUESTED: ["CONFIRMED", "DECLINED"],
  CONFIRMED: ["CHECKED_IN", "NO_SHOW"],
  CHECKED_IN: ["IN_CONSULTATION", "NO_SHOW"],
  IN_CONSULTATION: ["COMPLETED"],
};

function historyValidationError(res, error) {
  return res.status(400).json({
    message: "Appointment history parameters are invalid.",
    errors: error.flatten().fieldErrors,
  });
}

async function getHistoryFilter(req, res) {
  if (req.user.role === "patient") {
    return { patientId: req.user.id };
  }

  if (req.user.role === "doctor") {
    const doctor = await Doctor.findOne({ userId: req.user.id })
      .select("_id")
      .lean();
    if (!doctor) {
      res.status(404).json({ message: "Doctor profile not found." });
      return null;
    }
    return { doctorId: doctor._id };
  }

  if (req.user.role === "admin") {
    return {};
  }

  res.status(403).json({ message: "Forbidden." });
  return null;
}

async function listAppointments(req, res) {
  const validationResult = appointmentHistoryQuerySchema.safeParse(req.query);
  if (!validationResult.success) {
    return historyValidationError(res, validationResult.error);
  }

  try {
    const filter = await getHistoryFilter(req, res);
    if (!filter) {
      return;
    }

    const {
      page,
      limit,
      status,
      date,
      doctorId,
      patientId,
      clinicId,
    } = validationResult.data;
    const query = { ...filter, ...(status ? { status } : {}) };
    if (req.user.role === "admin") {
      Object.assign(query, {
        ...(doctorId ? { doctorId } : {}),
        ...(patientId ? { patientId } : {}),
        ...(clinicId ? { clinicId } : {}),
      });
    } else if (doctorId || patientId || clinicId) {
      return res.status(403).json({
        message: "Only admins can use appointment relationship filters.",
      });
    }
    if (date) {
      const dateStart = businessDateTimeToUtc(date, "00:00");
      if (!dateStart) {
        return res.status(400).json({
          message: "Appointment history parameters are invalid.",
          errors: { date: ["Date is invalid."] },
        });
      }
      query.slotStart = {
        $gte: dateStart,
        $lt: new Date(dateStart.getTime() + 24 * 60 * 60 * 1000),
      };
    }
    const skip = (page - 1) * limit;
    const [appointments, total] = await Promise.all([
      Appointment.find(query)
        .sort({ slotStart: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .select(appointmentProjection)
        .lean(),
      Appointment.countDocuments(query),
    ]);

    return res.status(200).json({
      appointments: appointments.map(safeAppointment),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve appointments.",
    });
  }
}

async function getAppointmentDetails(req, res) {
  const appointmentIdResult = objectIdSchema.safeParse(
    req.params.appointmentId,
  );
  if (!appointmentIdResult.success) {
    return res.status(400).json({
      message: "Appointment ID is invalid.",
    });
  }

  try {
    const filter = await getHistoryFilter(req, res);
    if (!filter) {
      return;
    }

    const appointment = await Appointment.findOne({
      ...filter,
      _id: appointmentIdResult.data,
    })
      .select(appointmentProjection)
      .lean();

    if (!appointment) {
      return res.status(404).json({
        message: "Appointment not found.",
      });
    }

    return res.status(200).json({
      appointment: safeAppointment(appointment),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve appointment.",
    });
  }
}

async function cancelAppointment(req, res) {
  const appointmentIdResult = objectIdSchema.safeParse(
    req.params.appointmentId,
  );
  if (!appointmentIdResult.success) {
    return res.status(400).json({
      message: "Appointment ID is invalid.",
    });
  }

  const cancellationResult = cancellationSchema.safeParse(req.body || {});
  if (!cancellationResult.success) {
    return res.status(400).json({
      message: "Cancellation data is invalid.",
      errors: cancellationResult.error.flatten().fieldErrors,
    });
  }
  if (req.user.role === "admin" && !cancellationResult.data.reason) {
    return res.status(400).json({
      message: "Cancellation data is invalid.",
      errors: { reason: ["Cancellation reason is required for admin actions."] },
    });
  }

  try {
    const filter = await getHistoryFilter(req, res);
    if (!filter) {
      return;
    }

    const appointment = await Appointment.findOne({
      ...filter,
      _id: appointmentIdResult.data,
    })
      .select(appointmentProjection)
      .lean();

    if (!appointment) {
      return res.status(404).json({
        message: "Appointment not found.",
      });
    }

    const allowedStatuses =
      req.user.role === "doctor"
        ? doctorDeclinableStatuses
        : cancellableStatuses;
    if (!allowedStatuses.includes(appointment.status)) {
      return res.status(409).json({
        message: "Appointment cannot be cancelled.",
      });
    }

    const nextStatus = req.user.role === "doctor" ? "DECLINED" : "CANCELLED";
    const cancellationUpdate = {
      status: nextStatus,
      ...(cancellationResult.data.reason
        ? { cancellationReason: cancellationResult.data.reason }
        : {}),
    };
    const updatedAppointment = await Appointment.findOneAndUpdate(
      {
        ...filter,
        _id: appointmentIdResult.data,
        status: { $in: allowedStatuses },
      },
      { $set: cancellationUpdate },
      { new: true, runValidators: true },
    )
      .select(appointmentProjection)
      .lean();

    if (!updatedAppointment) {
      return res.status(409).json({
        message: "Appointment cannot be cancelled.",
      });
    }
    if (req.user.role === "admin") {
      try {
        await AdminAuditLog.create({
          adminUserId: req.user.id,
          action: "APPOINTMENT_CANCELLED",
          resourceType: "Appointment",
          resourceId: appointmentIdResult.data,
          beforeStatus: appointment.status,
          afterStatus: updatedAppointment.status,
          reason: cancellationResult.data.reason,
        });
      } catch (error) {
        console.error(
          "Admin appointment cancellation audit logging failed:",
          error.code || "AUDIT_LOG_CREATE_FAILED",
        );

        const rollbackUpdate = appointment.cancellationReason
          ? {
              $set: {
                status: appointment.status,
                cancellationReason: appointment.cancellationReason,
              },
            }
          : {
              $set: { status: appointment.status },
              $unset: { cancellationReason: 1 },
            };
        try {
          const rolledBackAppointment = await Appointment.findOneAndUpdate(
            {
              _id: appointmentIdResult.data,
              status: "CANCELLED",
              updatedAt: updatedAppointment.updatedAt,
            },
            rollbackUpdate,
            { new: true, runValidators: true },
          )
            .select(appointmentProjection)
            .lean();

          if (!rolledBackAppointment) {
            throw new Error("Appointment changed before audit rollback.");
          }

          return res.status(500).json({
            message:
              "Appointment cancellation was not completed because audit logging failed.",
          });
        } catch (rollbackError) {
          console.error(
            "Admin appointment cancellation rollback failed:",
            rollbackError.code || rollbackError.message || "ROLLBACK_FAILED",
          );
          return res.status(500).json({
            message:
              "Appointment cancellation and audit logging are inconsistent.",
          });
        }
      }
    }

    try {
      await invalidateAppointmentReminders(appointmentIdResult.data);
    } catch (error) {
      console.error(
        "Failed to invalidate appointment reminders:",
        error.code || "INVALIDATION_FAILED",
      );
    }

    return res.status(200).json({
      message:
        nextStatus === "DECLINED"
          ? "Appointment declined successfully."
          : "Appointment cancelled successfully.",
      appointment: safeAppointment(updatedAppointment),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to cancel appointment.",
    });
  }
}

async function updateDoctorAppointmentStatus(req, res) {
  const appointmentIdResult = objectIdSchema.safeParse(
    req.params.appointmentId,
  );
  if (!appointmentIdResult.success) {
    return res.status(400).json({
      message: "Appointment ID is invalid.",
    });
  }

  const statusResult = appointmentStatusUpdateSchema.safeParse(req.body || {});
  if (!statusResult.success) {
    return res.status(400).json({
      message: "Appointment status data is invalid.",
      errors: statusResult.error.flatten().fieldErrors,
    });
  }

  try {
    const doctor = await Doctor.findOne({ userId: req.user.id })
      .select("_id")
      .lean();
    if (!doctor) {
      return res.status(404).json({
        message: "Doctor profile not found.",
      });
    }

    const appointment = await Appointment.findOne({
      _id: appointmentIdResult.data,
      doctorId: doctor._id,
    })
      .select(appointmentProjection)
      .lean();
    if (!appointment) {
      return res.status(404).json({
        message: "Appointment not found.",
      });
    }

    const nextStatus = statusResult.data.status;
    const allowedTransitions = doctorStatusTransitions[appointment.status] || [];
    if (!allowedTransitions.includes(nextStatus)) {
      return res.status(409).json({
        message: "Appointment status transition is not permitted.",
      });
    }

    const updatedAppointment = await Appointment.findOneAndUpdate(
      {
        _id: appointmentIdResult.data,
        doctorId: doctor._id,
        status: appointment.status,
      },
      { $set: { status: nextStatus } },
      { new: true, runValidators: true },
    )
      .select(appointmentProjection)
      .lean();
    if (!updatedAppointment) {
      return res.status(409).json({
        message: "Appointment status transition is not permitted.",
      });
    }

    if (
      !["REQUESTED", "CONFIRMED", "PAYMENT_PENDING"].includes(nextStatus)
    ) {
      try {
        await invalidateAppointmentReminders(appointmentIdResult.data);
      } catch (error) {
        console.error(
          "Failed to invalidate appointment reminders:",
          error.code || "INVALIDATION_FAILED",
        );
      }
    }

    return res.status(200).json({
      message: "Appointment status updated successfully.",
      appointment: safeAppointment(updatedAppointment),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to update appointment status.",
    });
  }
}

async function rescheduleAppointment(req, res) {
  const appointmentIdResult = objectIdSchema.safeParse(
    req.params.appointmentId,
  );
  if (!appointmentIdResult.success) {
    return res.status(400).json({
      message: "Appointment ID is invalid.",
    });
  }

  const validationResult = rescheduleSchema.safeParse(req.body || {});
  if (!validationResult.success) {
    return res.status(400).json({
      message: "Appointment slot is invalid.",
      errors: validationResult.error.flatten().fieldErrors,
    });
  }

  const parsedSlotStart = new Date(validationResult.data.slotStart);
  const parsedSlotEnd = new Date(validationResult.data.slotEnd);
  if (
    Number.isNaN(parsedSlotStart.getTime()) ||
    Number.isNaN(parsedSlotEnd.getTime()) ||
    parsedSlotEnd <= parsedSlotStart ||
    parsedSlotStart.getUTCSeconds() !== 0 ||
    parsedSlotStart.getUTCMilliseconds() !== 0 ||
    parsedSlotEnd.getUTCSeconds() !== 0 ||
    parsedSlotEnd.getUTCMilliseconds() !== 0
  ) {
    return res.status(400).json({
      message: "Appointment slot is invalid.",
    });
  }

  const slotStartDate = getBusinessDate(parsedSlotStart);
  const slotEndDate = getBusinessDate(parsedSlotEnd);
  const startMinutes = getBusinessMinutes(parsedSlotStart);
  const endMinutes = getBusinessMinutes(parsedSlotEnd);
  if (
    !slotStartDate ||
    !slotEndDate ||
    startMinutes === null ||
    endMinutes === null ||
    slotStartDate !== slotEndDate
  ) {
    return res.status(400).json({
      message: "Appointment slot is invalid.",
    });
  }

  const slotStart = businessDateTimeToUtc(
    slotStartDate,
    timeString(startMinutes),
  );
  const slotEnd = businessDateTimeToUtc(
    slotEndDate,
    timeString(endMinutes),
  );
  if (!slotStart || !slotEnd) {
    return res.status(400).json({
      message: "Appointment slot is invalid.",
    });
  }

  try {
    if (req.user.role !== "patient") {
      return res.status(403).json({ message: "Forbidden." });
    }

    const appointment = await Appointment.findOne({
      patientId: req.user.id,
      _id: appointmentIdResult.data,
    })
      .select(appointmentProjection)
      .lean();
    if (!appointment) {
      return res.status(404).json({
        message: "Appointment not found.",
      });
    }
    if (!reschedulableStatuses.includes(appointment.status)) {
      return res.status(409).json({
        message: "Appointment cannot be rescheduled.",
      });
    }

    const clinic = await Clinic.findById(appointment.clinicId)
      .select("_id openingHours")
      .lean();
    if (!clinic) {
      return res.status(409).json({
        message: "Requested appointment clinic is unavailable.",
      });
    }
    if (!isWithinClinicOpeningHours(clinic, slotStart, slotEnd)) {
      return res.status(409).json({
        message: "Requested appointment slot is outside clinic opening hours.",
      });
    }

    const availabilityDate = toCanonicalDateKey(slotStartDate);
    const availability = await DoctorAvailability.findOne({
      doctorId: appointment.doctorId,
      status: "published",
      date: availabilityDate,
    })
      .select("_id date startTime endTime slotDuration breaks status")
      .lean();
    if (!availability || availability.status === "draft") {
      return res.status(409).json({
        message: "Requested appointment slot is unavailable.",
      });
    }

    const storedAvailabilityDate = getBusinessDate(availability.date);
    const expectedEnd = startMinutes + availability.slotDuration;
    if (
      slotStart <= new Date() ||
      slotStartDate !== storedAvailabilityDate ||
      endMinutes !== expectedEnd ||
      startMinutes < minutes(availability.startTime) ||
      endMinutes > minutes(availability.endTime) ||
      !isSlotGridAligned(
        startMinutes,
        minutes(availability.startTime),
        availability.slotDuration,
      ) ||
      overlapsBreak(startMinutes, endMinutes, availability.breaks || [])
    ) {
      return res.status(409).json({
        message: "Requested appointment slot is unavailable.",
      });
    }

    const updatedAppointment = await Appointment.findOneAndUpdate(
      {
        patientId: req.user.id,
        _id: appointmentIdResult.data,
        status: { $in: reschedulableStatuses },
      },
      { $set: { slotStart, slotEnd } },
      { new: true, runValidators: true },
    )
      .select(appointmentProjection)
      .lean();
    if (!updatedAppointment) {
      return res.status(409).json({
        message: "Appointment cannot be rescheduled.",
      });
    }
    try {
      await invalidateAppointmentReminders(appointmentIdResult.data);
      await scheduleAppointmentReminders(updatedAppointment);
    } catch (error) {
      console.error(
        "Failed to update appointment reminders:",
        error.code || "SCHEDULING_FAILED",
      );
    }

    return res.status(200).json({
      message: "Appointment rescheduled successfully.",
      appointment: safeAppointment(updatedAppointment),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "Requested appointment slot is already booked.",
      });
    }
    return res.status(500).json({
      message: "Unable to reschedule appointment.",
    });
  }
}

async function createAppointment(req, res) {
  const validationResult = appointmentSchema.safeParse(req.body);
  if (!validationResult.success) {
    return validationError(res, validationResult.error);
  }

  const {
    doctorId,
    clinicId,
    slotStart: slotStartInput,
    slotEnd: slotEndInput,
    reason,
    consultationType,
  } = validationResult.data;
  const parsedSlotStart = new Date(slotStartInput);
  const parsedSlotEnd = new Date(slotEndInput);

  if (
    Number.isNaN(parsedSlotStart.getTime()) ||
    Number.isNaN(parsedSlotEnd.getTime()) ||
    parsedSlotEnd <= parsedSlotStart ||
    parsedSlotStart.getUTCSeconds() !== 0 ||
    parsedSlotStart.getUTCMilliseconds() !== 0 ||
    parsedSlotEnd.getUTCSeconds() !== 0 ||
    parsedSlotEnd.getUTCMilliseconds() !== 0
  ) {
    return res.status(400).json({
      message: "Appointment slot is invalid.",
    });
  }

  const slotStartDate = getBusinessDate(parsedSlotStart);
  const slotEndDate = getBusinessDate(parsedSlotEnd);
  const startMinutes = getBusinessMinutes(parsedSlotStart);
  const endMinutes = getBusinessMinutes(parsedSlotEnd);
  if (
    !slotStartDate ||
    !slotEndDate ||
    startMinutes === null ||
    endMinutes === null ||
    slotStartDate !== slotEndDate
  ) {
    return res.status(400).json({
      message: "Appointment slot is invalid.",
    });
  }

  const slotStart = businessDateTimeToUtc(
    slotStartDate,
    timeString(startMinutes),
  );
  const slotEnd = businessDateTimeToUtc(
    slotEndDate,
    timeString(endMinutes),
  );
  if (!slotStart || !slotEnd) {
    return res.status(400).json({
      message: "Appointment slot is invalid.",
    });
  }

  try {
    const doctor = await Doctor.findOne({
      _id: doctorId,
      verificationStatus: "approved",
    })
      .select("_id userId clinicIds consultationTypes verificationStatus")
      .lean();
    if (!doctor || doctor.verificationStatus === "pending") {
      return res.status(404).json({ message: "Doctor not found." });
    }

    const doctorUser = await User.findOne({
      _id: doctor.userId,
      role: "doctor",
      isActive: true,
    })
      .select("_id role isActive")
      .lean();
    if (
      !doctorUser ||
      doctorUser.role === "patient" ||
      doctorUser.isActive === false
    ) {
      return res.status(404).json({ message: "Doctor not found." });
    }
    if (
      Array.isArray(doctor.consultationTypes) &&
      doctor.consultationTypes.length > 0 &&
      !doctor.consultationTypes.includes(consultationType)
    ) {
      return res.status(409).json({
        message: "Doctor does not support the requested consultation type.",
      });
    }

    const clinic = await Clinic.findOne({
      _id: clinicId,
      active: { $ne: false },
    })
      .select("_id openingHours")
      .lean();
    if (
      !clinic ||
      !(doctor.clinicIds || []).some((id) => String(id) === clinicId)
    ) {
      return res.status(400).json({
        message: "Clinic is not affiliated with this doctor.",
      });
    }
    if (!isWithinClinicOpeningHours(clinic, slotStart, slotEnd)) {
      return res.status(409).json({
        message: "Requested appointment slot is outside clinic opening hours.",
      });
    }

    const availabilityDate = toCanonicalDateKey(slotStartDate);
    const availability = await DoctorAvailability.findOne({
      doctorId,
      status: "published",
      date: availabilityDate,
    })
      .select("_id date startTime endTime slotDuration breaks status")
      .lean();
    if (!availability || availability.status === "draft") {
      return res.status(409).json({
        message: "Requested appointment slot is unavailable.",
      });
    }

    const storedAvailabilityDate = getBusinessDate(availability.date);
    if (slotStartDate !== storedAvailabilityDate) {
      return res.status(409).json({
        message: "Requested appointment slot is unavailable.",
      });
    }

    const expectedEnd = startMinutes + availability.slotDuration;
    const now = new Date();
    if (
      slotStart <= now ||
      endMinutes !== expectedEnd ||
      startMinutes < minutes(availability.startTime) ||
      endMinutes > minutes(availability.endTime) ||
      !isSlotGridAligned(
        startMinutes,
        minutes(availability.startTime),
        availability.slotDuration,
      ) ||
      overlapsBreak(startMinutes, endMinutes, availability.breaks || [])
    ) {
      return res.status(409).json({
        message: "Requested appointment slot is unavailable.",
      });
    }

    const appointment = await Appointment.create({
      patientId: req.user.id,
      doctorId,
      clinicId,
      slotStart,
      slotEnd,
      reason,
      consultationType,
      status: "REQUESTED",
    });
    try {
      await scheduleAppointmentReminders(appointment);
    } catch (error) {
      console.error(
        "Failed to schedule appointment reminders:",
        error.code || "SCHEDULING_FAILED",
      );
    }

    return res.status(201).json({
      message: "Appointment booked successfully.",
      appointment: safeAppointment(appointment),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "Requested appointment slot is already booked.",
      });
    }
    return res.status(500).json({
      message: "Unable to create appointment.",
    });
  }
}

module.exports = {
  cancelAppointment,
  createAppointment,
  getAppointmentDetails,
  listAppointments,
  rescheduleAppointment,
  updateDoctorAppointmentStatus,
  safeAppointment,
};
