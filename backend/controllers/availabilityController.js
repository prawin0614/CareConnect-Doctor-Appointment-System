const Doctor = require("../models/Doctor");
const DoctorAvailability = require("../models/DoctorAvailability");
const Appointment = require("../models/Appointment");
const {
  availabilitySchema,
  availabilityUpdateSchema,
  objectIdSchema,
} = require("../validators/availabilityValidators");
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

function dateToString(date) {
  return getBusinessDate(new Date(date));
}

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

async function getApprovedDoctor(userId) {
  return Doctor.findOne({ userId }).select("_id verificationStatus").lean();
}

function validationError(res, error) {
  return res.status(400).json({
    message: "Availability data is invalid.",
    errors: error.flatten().fieldErrors,
  });
}

async function hasBookedAppointments(doctorId, date) {
  const start = businessDateTimeToUtc(date, "00:00");
  if (!start) {
    return false;
  }
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return Appointment.exists({
    doctorId,
    slotStart: { $gte: start, $lt: end },
    status: { $in: activeAppointmentStatuses },
  });
}

async function createAvailability(req, res) {
  const validationResult = availabilitySchema.safeParse(req.body);
  if (!validationResult.success) {
    return validationError(res, validationResult.error);
  }

  try {
    const doctor = await getApprovedDoctor(req.user.id);
    if (!doctor) {
      return res.status(404).json({ message: "Doctor profile not found." });
    }
    if (
      validationResult.data.status === "published" &&
      doctor.verificationStatus !== "approved"
    ) {
      return res.status(403).json({
        message: "Only approved doctors can publish availability.",
      });
    }

    const availability = await DoctorAvailability.create({
      ...validationResult.data,
      date: toCanonicalDateKey(validationResult.data.date),
      doctorId: doctor._id,
    });

    return res.status(201).json({
      message: "Doctor availability created successfully.",
      availability: safeAvailability(availability),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "Availability already exists for this date.",
      });
    }
    return res.status(500).json({
      message: "Unable to create doctor availability.",
    });
  }
}

async function getAvailability(req, res) {
  try {
    const doctor = await getApprovedDoctor(req.user.id);
    if (!doctor) {
      return res.status(404).json({ message: "Doctor profile not found." });
    }

    const availabilities = await DoctorAvailability.find({
      doctorId: doctor._id,
    })
      .sort({ date: 1, startTime: 1 })
      .select(availabilityProjection)
      .lean();

    return res.status(200).json({
      availabilities: availabilities.map(safeAvailability),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve doctor availability.",
    });
  }
}

async function updateAvailability(req, res) {
  const availabilityIdResult = objectIdSchema.safeParse(
    req.params.availabilityId,
  );
  const validationResult = availabilityUpdateSchema.safeParse(req.body);
  if (!availabilityIdResult.success || !validationResult.success) {
    return res.status(400).json({
      message: "Availability data is invalid.",
      errors: {
        ...(availabilityIdResult.success
          ? {}
          : { availabilityId: availabilityIdResult.error.issues.map((issue) => issue.message) }),
        ...(validationResult.success
          ? {}
          : validationResult.error.flatten().fieldErrors),
      },
    });
  }

  try {
    const doctor = await getApprovedDoctor(req.user.id);
    if (!doctor) {
      return res.status(404).json({ message: "Doctor profile not found." });
    }

    const existing = await DoctorAvailability.findOne({
      _id: availabilityIdResult.data,
      doctorId: doctor._id,
    })
      .select(
        "_id doctorId date startTime endTime slotDuration breaks status",
      )
      .lean();

    if (!existing) {
      return res.status(404).json({ message: "Availability not found." });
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
      return validationError(res, mergedValidation.error);
    }

    const scheduleFieldsChanged =
      merged.date !== dateToString(existing.date) ||
      merged.startTime !== existing.startTime ||
      merged.endTime !== existing.endTime ||
      merged.slotDuration !== existing.slotDuration ||
      JSON.stringify(merged.breaks || []) !==
        JSON.stringify(existing.breaks || []);
    if (
      scheduleFieldsChanged &&
      ((await hasBookedAppointments(
        existing.doctorId,
        dateToString(existing.date),
      )) ||
        (merged.date !== dateToString(existing.date) &&
          (await hasBookedAppointments(existing.doctorId, merged.date))))
    ) {
      return res.status(409).json({
        message: "Availability with booked appointments cannot be changed.",
      });
    }

    if (
      mergedValidation.data.status === "published" &&
      doctor.verificationStatus !== "approved"
    ) {
      return res.status(403).json({
        message: "Only approved doctors can publish availability.",
      });
    }

    const availability = await DoctorAvailability.findOneAndUpdate(
      { _id: availabilityIdResult.data, doctorId: doctor._id },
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

    return res.status(200).json({
      message: "Doctor availability updated successfully.",
      availability: safeAvailability(availability),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "Availability already exists for this date.",
      });
    }
    return res.status(500).json({
      message: "Unable to update doctor availability.",
    });
  }
}

async function deleteAvailability(req, res) {
  const availabilityIdResult = objectIdSchema.safeParse(
    req.params.availabilityId,
  );
  if (!availabilityIdResult.success) {
    return res.status(400).json({
      message: "Availability ID is invalid.",
    });
  }

  try {
    const doctor = await getApprovedDoctor(req.user.id);
    if (!doctor) {
      return res.status(404).json({ message: "Doctor profile not found." });
    }

    const availability = await DoctorAvailability.findOne({
      _id: availabilityIdResult.data,
      doctorId: doctor._id,
    })
      .select("_id doctorId date")
      .lean();

    if (!availability) {
      return res.status(404).json({ message: "Availability not found." });
    }
    if (
      await hasBookedAppointments(
        availability.doctorId,
        dateToString(availability.date),
      )
    ) {
      return res.status(409).json({
        message: "Availability with booked appointments cannot be deleted.",
      });
    }

    await DoctorAvailability.deleteOne({
      _id: availabilityIdResult.data,
      doctorId: doctor._id,
    });

    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({
      message: "Unable to delete doctor availability.",
    });
  }
}

module.exports = {
  createAvailability,
  getAvailability,
  updateAvailability,
  deleteAvailability,
};
