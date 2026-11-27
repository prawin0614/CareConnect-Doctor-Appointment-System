const Doctor = require("../models/Doctor");
const { createAdminAuditOrRollback } = require("../services/adminAuditService");
const {
  objectIdSchema,
  verificationStatusSchema,
} = require("../validators/doctorVerificationValidators");

function safeDoctorProfile(doctor) {
  return {
    id: doctor._id,
    userId: doctor.userId,
    specialtyIds: doctor.specialtyIds,
    qualifications: doctor.qualifications,
    registrationNumber: doctor.registrationNumber,
    experience: doctor.experience,
    consultationFee: doctor.consultationFee,
    clinicIds: doctor.clinicIds,
    languagesSpoken: doctor.languagesSpoken || [],
    consultationTypes: doctor.consultationTypes || [],
    verificationStatus: doctor.verificationStatus,
    bio: doctor.bio,
    photoUrl: doctor.photoUrl,
    isAvailable: doctor.isAvailable,
    createdAt: doctor.createdAt,
    updatedAt: doctor.updatedAt,
  };
}

const safeDoctorProjection =
  "_id userId specialtyIds qualifications registrationNumber experience consultationFee clinicIds languagesSpoken consultationTypes verificationStatus bio photoUrl isAvailable createdAt updatedAt";

async function getPendingDoctors(req, res) {
  try {
    const doctors = await Doctor.find({ verificationStatus: "pending" })
      .select(safeDoctorProjection)
      .lean();

    return res.status(200).json({
      doctors: doctors.map(safeDoctorProfile),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve pending doctor profiles.",
    });
  }
}

async function updateDoctorVerification(req, res) {
  const doctorIdResult = objectIdSchema.safeParse(req.params.doctorId);
  const statusResult = verificationStatusSchema.safeParse(req.body);

  if (!doctorIdResult.success || !statusResult.success) {
    return res.status(400).json({
      message: "Doctor verification data is invalid.",
      errors: {
        ...(doctorIdResult.success
          ? {}
          : { doctorId: doctorIdResult.error.issues.map((issue) => issue.message) }),
        ...(statusResult.success
          ? {}
          : statusResult.error.flatten().fieldErrors),
      },
    });
  }

  try {
    const existing = await Doctor.findOne({
      _id: doctorIdResult.data,
      verificationStatus: "pending",
    })
      .select("_id verificationStatus updatedAt")
      .lean();
    if (!existing) {
      return res.status(404).json({
        message: "Pending doctor profile not found.",
      });
    }

    const doctor = await Doctor.findOneAndUpdate(
      {
        _id: doctorIdResult.data,
        verificationStatus: "pending",
        updatedAt: existing.updatedAt,
      },
      {
        $set: {
          verificationStatus: statusResult.data.verificationStatus,
        },
      },
      {
        new: true,
        runValidators: true,
      },
    )
      .select(safeDoctorProjection)
      .lean();

    if (!doctor) {
      return res.status(409).json({
        message: "Doctor verification status changed concurrently.",
      });
    }

    const auditFailure = await createAdminAuditOrRollback({
      adminUserId: req.user.id,
      action: "DOCTOR_VERIFICATION_UPDATED",
      resourceType: "Doctor",
      resourceId: doctor._id,
      beforeStatus: existing.verificationStatus,
      afterStatus: doctor.verificationStatus,
      reason: "Administrative doctor verification decision.",
      rollback: async () => {
        const rolledBack = await Doctor.findOneAndUpdate(
          {
            _id: doctor._id,
            verificationStatus: doctor.verificationStatus,
            updatedAt: doctor.updatedAt,
          },
          { $set: { verificationStatus: existing.verificationStatus } },
          { new: true, runValidators: true },
        );
        if (!rolledBack) {
          throw new Error("Doctor verification changed before audit rollback.");
        }
      },
    });
    if (auditFailure) {
      return res.status(auditFailure.status).json(auditFailure.body);
    }

    return res.status(200).json({
      message: "Doctor verification status updated successfully.",
      doctor: safeDoctorProfile(doctor),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to update doctor verification status.",
    });
  }
}

module.exports = {
  getPendingDoctors,
  updateDoctorVerification,
};
