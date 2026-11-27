const Clinic = require("../models/Clinic");
const { createAdminAuditOrRollback } = require("../services/adminAuditService");
const {
  clinicSchema,
  clinicUpdateSchema,
  objectIdSchema,
  openingHoursSchema,
} = require("../validators/clinicValidators");

const clinicProjection =
  "_id name address city postalCode contactPhone contactEmail latitude longitude openingHours active createdAt updatedAt";

function safeClinic(clinic) {
  return {
    id: clinic._id,
    name: clinic.name,
    address: clinic.address,
    city: clinic.city,
    postalCode: clinic.postalCode,
    ...(clinic.contactPhone !== undefined
      ? { contactPhone: clinic.contactPhone }
      : {}),
    ...(clinic.contactEmail !== undefined
      ? { contactEmail: clinic.contactEmail }
      : {}),
    latitude: clinic.latitude,
    longitude: clinic.longitude,
    openingHours: clinic.openingHours,
    active: clinic.active !== false,
    createdAt: clinic.createdAt,
    updatedAt: clinic.updatedAt,
  };
}

function validateClinicId(id, res) {
  const validationResult = objectIdSchema.safeParse(id);
  if (!validationResult.success) {
    res.status(400).json({
      message: "Clinic ID is invalid.",
    });
    return null;
  }
  return validationResult.data;
}

async function createClinic(req, res) {
  const validationResult = clinicSchema.safeParse(req.body);

  if (!validationResult.success) {
    return res.status(400).json({
      message: "Clinic data is invalid.",
      errors: validationResult.error.flatten().fieldErrors,
    });
  }

  try {
    const clinic = await Clinic.create(validationResult.data);
    const auditFailure = await createAdminAuditOrRollback({
      adminUserId: req.user.id,
      action: "CLINIC_CREATED",
      resourceType: "Clinic",
      resourceId: clinic._id,
      beforeStatus: "ABSENT",
      afterStatus: clinic.active ? "ACTIVE" : "INACTIVE",
      reason: "Administrative clinic creation.",
      rollback: async () => {
        const deleted = await Clinic.deleteOne({
          _id: clinic._id,
          createdAt: clinic.createdAt,
          updatedAt: clinic.updatedAt,
        });
        if (deleted.deletedCount !== 1) {
          throw new Error("Clinic changed before audit rollback.");
        }
      },
    });
    if (auditFailure) {
      return res.status(auditFailure.status).json(auditFailure.body);
    }

    return res.status(201).json({
      message: "Clinic created successfully.",
      clinic: {
        id: clinic._id,
        name: clinic.name,
        address: clinic.address,
        city: clinic.city,
        postalCode: clinic.postalCode,
        ...(clinic.contactPhone !== undefined
          ? { contactPhone: clinic.contactPhone }
          : {}),
        ...(clinic.contactEmail !== undefined
          ? { contactEmail: clinic.contactEmail }
          : {}),
        latitude: clinic.latitude,
        longitude: clinic.longitude,
        openingHours: clinic.openingHours,
        createdAt: clinic.createdAt,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to create clinic.",
    });
  }
}

async function listActiveClinics(req, res) {
  try {
    const clinics = await Clinic.find({ active: { $ne: false } })
      .sort({ name: 1, _id: 1 })
      .select(clinicProjection)
      .lean();

    return res.status(200).json({
      message: "Active clinics retrieved successfully.",
      clinics: clinics.map(safeClinic),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve clinics.",
    });
  }
}

async function listClinics(req, res) {
  try {
    const clinics = await Clinic.find({})
      .sort({ name: 1, _id: 1 })
      .select(clinicProjection)
      .lean();

    return res.status(200).json({
      message: "Clinics retrieved successfully.",
      clinics: clinics.map(safeClinic),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve clinics.",
    });
  }
}

async function getClinic(req, res) {
  const clinicId = validateClinicId(req.params.clinicId, res);
  if (!clinicId) {
    return;
  }

  try {
    const clinic = await Clinic.findOne({
      _id: clinicId,
      active: { $ne: false },
    })
      .select(clinicProjection)
      .lean();

    if (!clinic) {
      return res.status(404).json({
        message: "Clinic not found.",
      });
    }

    return res.status(200).json({
      message: "Clinic retrieved successfully.",
      clinic: safeClinic(clinic),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve clinic.",
    });
  }
}

async function updateClinic(req, res) {
  const clinicId = validateClinicId(req.params.clinicId, res);
  if (!clinicId) {
    return;
  }

  const validationResult = clinicUpdateSchema.safeParse(req.body);
  if (!validationResult.success) {
    return res.status(400).json({
      message: "Clinic data is invalid.",
      errors: validationResult.error.flatten().fieldErrors,
    });
  }

  try {
    const existing = await Clinic.findById(clinicId)
      .select(clinicProjection)
      .lean();
    if (!existing) {
      return res.status(404).json({ message: "Clinic not found." });
    }

    const mergedOpeningHours =
      validationResult.data.openingHours === undefined
        ? existing.openingHours
        : {
            ...(existing.openingHours || {}),
            ...validationResult.data.openingHours,
          };
    if (mergedOpeningHours !== undefined) {
      const openingHoursResult = openingHoursSchema.safeParse(mergedOpeningHours);
      if (!openingHoursResult.success) {
        return res.status(400).json({
          message: "Clinic data is invalid.",
          errors: openingHoursResult.error.flatten().fieldErrors,
        });
      }
    }

    const updateData = {
      ...validationResult.data,
      ...(validationResult.data.openingHours !== undefined
        ? { openingHours: mergedOpeningHours }
        : {}),
    };
    const clinic = await Clinic.findOneAndUpdate(
      { _id: clinicId, updatedAt: existing.updatedAt },
      { $set: updateData },
      { new: true, runValidators: true },
    )
      .select(clinicProjection)
      .lean();

    if (!clinic) {
      return res.status(409).json({
        message: "Clinic changed concurrently.",
      });
    }
    const auditFailure = await createAdminAuditOrRollback({
      adminUserId: req.user.id,
      action: "CLINIC_UPDATED",
      resourceType: "Clinic",
      resourceId: clinic._id,
      beforeStatus: existing.active === false ? "INACTIVE" : "ACTIVE",
      afterStatus: clinic.active === false ? "INACTIVE" : "ACTIVE",
      reason: "Administrative clinic update.",
      rollback: async () => {
        const rolledBack = await Clinic.findOneAndUpdate(
          { _id: clinic._id, updatedAt: clinic.updatedAt },
          {
            $set: {
              name: existing.name,
              address: existing.address,
              city: existing.city,
              postalCode: existing.postalCode,
              contactPhone: existing.contactPhone,
              contactEmail: existing.contactEmail,
              latitude: existing.latitude,
              longitude: existing.longitude,
              openingHours: existing.openingHours,
              active: existing.active,
            },
          },
          { new: true, runValidators: true },
        );
        if (!rolledBack) {
          throw new Error("Clinic changed before audit rollback.");
        }
      },
    });
    if (auditFailure) {
      return res.status(auditFailure.status).json(auditFailure.body);
    }

    return res.status(200).json({
      message: "Clinic updated successfully.",
      clinic: safeClinic(clinic),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to update clinic.",
    });
  }
}

async function deactivateClinic(req, res) {
  const clinicId = validateClinicId(req.params.clinicId, res);
  if (!clinicId) {
    return;
  }

  try {
    const existing = await Clinic.findById(clinicId)
      .select("_id active updatedAt")
      .lean();
    if (!existing) {
      return res.status(404).json({ message: "Clinic not found." });
    }
    const clinic = await Clinic.findOneAndUpdate(
      { _id: clinicId, updatedAt: existing.updatedAt },
      { $set: { active: false } },
      { new: true, runValidators: true },
    )
      .select(clinicProjection)
      .lean();

    if (!clinic) {
      return res.status(409).json({
        message: "Clinic changed concurrently.",
      });
    }
    const auditFailure = await createAdminAuditOrRollback({
      adminUserId: req.user.id,
      action: "CLINIC_DEACTIVATED",
      resourceType: "Clinic",
      resourceId: clinic._id,
      beforeStatus: existing.active === false ? "INACTIVE" : "ACTIVE",
      afterStatus: "INACTIVE",
      reason: "Administrative clinic deactivation.",
      rollback: async () => {
        const rolledBack = await Clinic.findOneAndUpdate(
          { _id: clinic._id, active: false, updatedAt: clinic.updatedAt },
          { $set: { active: existing.active } },
          { new: true, runValidators: true },
        );
        if (!rolledBack) {
          throw new Error("Clinic changed before audit rollback.");
        }
      },
    });
    if (auditFailure) {
      return res.status(auditFailure.status).json(auditFailure.body);
    }

    return res.status(200).json({
      message: "Clinic deactivated successfully.",
      clinic: safeClinic(clinic),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to deactivate clinic.",
    });
  }
}

module.exports = {
  createClinic,
  deactivateClinic,
  getClinic,
  listActiveClinics,
  listClinics,
  updateClinic,
};
