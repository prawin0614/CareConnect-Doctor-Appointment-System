const User = require("../models/User");
const Appointment = require("../models/Appointment");
const AdminAuditLog = require("../models/AdminAuditLog");
const {
  objectIdSchema,
  patientListQuerySchema,
  patientStatusSchema,
} = require("../validators/adminPatientValidators");

const appointmentProjection =
  "_id patientId doctorId clinicId slotStart slotEnd status reason cancellationReason consultationType createdAt updatedAt";

function safePatient(patient) {
  return {
    id: patient._id,
    name: patient.name,
    email: patient.email,
    role: patient.role,
    isActive: patient.isActive,
    createdAt: patient.createdAt,
    updatedAt: patient.updatedAt,
  };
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

async function listPatients(req, res) {
  const validationResult = patientListQuerySchema.safeParse(req.query);
  if (!validationResult.success) {
    return res.status(400).json({
      message: "Patient list parameters are invalid.",
      errors: validationResult.error.flatten().fieldErrors,
    });
  }

  try {
    const { page, limit, search } = validationResult.data;
    const filter = { role: "patient" };
    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchExpression = { $regex: escapedSearch, $options: "i" };
      filter.$or = [{ name: searchExpression }, { email: searchExpression }];
    }

    const [patients, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select("_id name email role isActive createdAt updatedAt")
        .lean(),
      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      patients: patients.map(safePatient),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve patients.",
    });
  }
}

async function getPatientDetails(req, res) {
  const patientIdResult = objectIdSchema.safeParse(req.params.patientId);
  if (!patientIdResult.success) {
    return res.status(400).json({ message: "Patient ID is invalid." });
  }

  try {
    const patient = await User.findOne({
      _id: patientIdResult.data,
      role: "patient",
    })
      .select("_id name email role isActive createdAt updatedAt")
      .lean();
    if (!patient) {
      return res.status(404).json({ message: "Patient not found." });
    }

    const appointments = await Appointment.find({
      patientId: patientIdResult.data,
    })
      .sort({ slotStart: -1, _id: -1 })
      .select(appointmentProjection)
      .lean();

    return res.status(200).json({
      patient: safePatient(patient),
      appointments: appointments.map(safeAppointment),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve patient details.",
    });
  }
}

async function updatePatientStatus(req, res) {
  const patientIdResult = objectIdSchema.safeParse(req.params.patientId);
  const statusResult = patientStatusSchema.safeParse(req.body);
  if (!patientIdResult.success || !statusResult.success) {
    return res.status(400).json({
      message: "Patient status data is invalid.",
      errors: {
        ...(patientIdResult.success
          ? {}
          : { patientId: patientIdResult.error.issues.map((issue) => issue.message) }),
        ...(statusResult.success
          ? {}
          : statusResult.error.flatten().fieldErrors),
      },
    });
  }

  try {
    const patient = await User.findOne({
      _id: patientIdResult.data,
      role: "patient",
    })
      .select("_id isActive")
      .lean();
    if (!patient) {
      return res.status(404).json({ message: "Patient not found." });
    }

    if (patient.isActive === statusResult.data.isActive) {
      return res.status(409).json({
        message: "Patient account already has the requested status.",
      });
    }

    const updatedPatient = await User.findOneAndUpdate(
      {
        _id: patient._id,
        role: "patient",
        isActive: patient.isActive,
      },
      { $set: { isActive: statusResult.data.isActive } },
      { new: true, runValidators: true },
    )
      .select("_id name email role isActive createdAt updatedAt")
      .lean();
    if (!updatedPatient) {
      return res.status(409).json({
        message: "Patient account status changed concurrently.",
      });
    }

    try {
      await AdminAuditLog.create({
        adminUserId: req.user.id,
        action: statusResult.data.isActive
          ? "PATIENT_ACCOUNT_REACTIVATED"
          : "PATIENT_ACCOUNT_DEACTIVATED",
        resourceType: "User",
        resourceId: patient._id,
        beforeStatus: patient.isActive ? "active" : "inactive",
        afterStatus: statusResult.data.isActive ? "active" : "inactive",
        reason: statusResult.data.reason,
      });
    } catch (error) {
      console.error(
        "Patient account status changed but audit logging failed:",
        error.code || "AUDIT_LOG_CREATE_FAILED",
      );

      try {
        const rolledBackPatient = await User.findOneAndUpdate(
          {
            _id: patient._id,
            role: "patient",
            isActive: statusResult.data.isActive,
            updatedAt: updatedPatient.updatedAt,
          },
          { $set: { isActive: patient.isActive } },
          { new: true, runValidators: true },
        )
          .select("_id name email role isActive createdAt updatedAt")
          .lean();

        if (!rolledBackPatient) {
          throw new Error("Patient account changed before audit rollback.");
        }

        return res.status(500).json({
          message:
            "Patient account status change was not completed because audit logging failed.",
        });
      } catch (rollbackError) {
        console.error(
          "Patient account status rollback failed:",
          rollbackError.code || rollbackError.message || "ROLLBACK_FAILED",
        );
        return res.status(500).json({
          message:
            "Patient account status and audit logging are inconsistent.",
        });
      }
    }

    return res.status(200).json({
      message: statusResult.data.isActive
        ? "Patient account reactivated successfully."
        : "Patient account deactivated successfully.",
      patient: safePatient(updatedPatient),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to update patient account status.",
    });
  }
}

module.exports = {
  getPatientDetails,
  listPatients,
  updatePatientStatus,
};
