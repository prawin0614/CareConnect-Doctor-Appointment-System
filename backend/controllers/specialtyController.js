const Specialty = require("../models/Specialty");
const { createAdminAuditOrRollback } = require("../services/adminAuditService");
const {
  objectIdSchema,
  specialtyCreateSchema,
  specialtyUpdateSchema,
} = require("../validators/specialtyValidators");

function formatSpecialty(specialty) {
  return {
    id: specialty._id,
    name: specialty.name,
    description: specialty.description,
    active: specialty.active,
    createdAt: specialty.createdAt,
    updatedAt: specialty.updatedAt,
  };
}

function validateId(id, res) {
  const validationResult = objectIdSchema.safeParse(id);
  if (!validationResult.success) {
    res.status(400).json({
      message: "Specialty ID is invalid.",
    });
    return null;
  }
  return validationResult.data;
}

async function listActiveSpecialties(req, res) {
  try {
    const specialties = await Specialty.find({ active: true })
      .sort({ name: 1, _id: 1 })
      .select("_id name description active createdAt updatedAt")
      .lean();

    return res.status(200).json({
      message: "Active specialties retrieved successfully.",
      specialties: specialties.map(formatSpecialty),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve specialties.",
    });
  }
}

async function listSpecialties(req, res) {
  try {
    const specialties = await Specialty.find({})
      .sort({ name: 1, _id: 1 })
      .select("_id name description active createdAt updatedAt")
      .lean();

    return res.status(200).json({
      message: "Specialties retrieved successfully.",
      specialties: specialties.map(formatSpecialty),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve specialties.",
    });
  }
}

async function createSpecialty(req, res) {
  const validationResult = specialtyCreateSchema.safeParse(req.body);

  if (!validationResult.success) {
    return res.status(400).json({
      message: "Specialty data is invalid.",
      errors: validationResult.error.flatten().fieldErrors,
    });
  }

  try {
    const specialty = await Specialty.create(validationResult.data);
    const auditFailure = await createAdminAuditOrRollback({
      adminUserId: req.user.id,
      action: "SPECIALTY_CREATED",
      resourceType: "Specialty",
      resourceId: specialty._id,
      beforeStatus: "ABSENT",
      afterStatus: specialty.active ? "ACTIVE" : "INACTIVE",
      reason: "Administrative specialty creation.",
      rollback: async () => {
        const deleted = await Specialty.deleteOne({
          _id: specialty._id,
          createdAt: specialty.createdAt,
          updatedAt: specialty.updatedAt,
        });
        if (deleted.deletedCount !== 1) {
          throw new Error("Specialty changed before audit rollback.");
        }
      },
    });
    if (auditFailure) {
      return res.status(auditFailure.status).json(auditFailure.body);
    }

    return res.status(201).json({
      message: "Specialty created successfully.",
      specialty: formatSpecialty(specialty),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "Specialty name is already registered.",
      });
    }

    return res.status(500).json({
      message: "Unable to create specialty.",
    });
  }
}

async function updateSpecialty(req, res) {
  const specialtyId = validateId(req.params.specialtyId, res);
  if (!specialtyId) {
    return;
  }

  const validationResult = specialtyUpdateSchema.safeParse(req.body);
  if (!validationResult.success) {
    return res.status(400).json({
      message: "Specialty data is invalid.",
      errors: validationResult.error.flatten().fieldErrors,
    });
  }

  try {
    const existing = await Specialty.findById(specialtyId)
      .select("_id name description active updatedAt")
      .lean();
    if (!existing) {
      return res.status(404).json({ message: "Specialty not found." });
    }
    const specialty = await Specialty.findOneAndUpdate(
      { _id: specialtyId, updatedAt: existing.updatedAt },
      { $set: validationResult.data },
      { new: true, runValidators: true },
    )
      .select("_id name description active createdAt updatedAt")
      .lean();

    if (!specialty) {
      return res.status(409).json({
        message: "Specialty changed concurrently.",
      });
    }
    const auditFailure = await createAdminAuditOrRollback({
      adminUserId: req.user.id,
      action: "SPECIALTY_UPDATED",
      resourceType: "Specialty",
      resourceId: specialty._id,
      beforeStatus: existing.active ? "ACTIVE" : "INACTIVE",
      afterStatus: specialty.active ? "ACTIVE" : "INACTIVE",
      reason: "Administrative specialty update.",
      rollback: async () => {
        const rolledBack = await Specialty.findOneAndUpdate(
          { _id: specialty._id, updatedAt: specialty.updatedAt },
          {
            $set: {
              name: existing.name,
              description: existing.description,
              active: existing.active,
            },
          },
          { new: true, runValidators: true },
        );
        if (!rolledBack) {
          throw new Error("Specialty changed before audit rollback.");
        }
      },
    });
    if (auditFailure) {
      return res.status(auditFailure.status).json(auditFailure.body);
    }

    return res.status(200).json({
      message: "Specialty updated successfully.",
      specialty: formatSpecialty(specialty),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "Specialty name is already registered.",
      });
    }

    return res.status(500).json({
      message: "Unable to update specialty.",
    });
  }
}

async function deactivateSpecialty(req, res) {
  const specialtyId = validateId(req.params.specialtyId, res);
  if (!specialtyId) {
    return;
  }

  try {
    const existing = await Specialty.findById(specialtyId)
      .select("_id active updatedAt")
      .lean();
    if (!existing) {
      return res.status(404).json({ message: "Specialty not found." });
    }
    const specialty = await Specialty.findOneAndUpdate(
      { _id: specialtyId, updatedAt: existing.updatedAt },
      { $set: { active: false } },
      { new: true, runValidators: true },
    )
      .select("_id name description active createdAt updatedAt")
      .lean();

    if (!specialty) {
      return res.status(409).json({
        message: "Specialty changed concurrently.",
      });
    }
    const auditFailure = await createAdminAuditOrRollback({
      adminUserId: req.user.id,
      action: "SPECIALTY_DEACTIVATED",
      resourceType: "Specialty",
      resourceId: specialty._id,
      beforeStatus: existing.active ? "ACTIVE" : "INACTIVE",
      afterStatus: "INACTIVE",
      reason: "Administrative specialty deactivation.",
      rollback: async () => {
        const rolledBack = await Specialty.findOneAndUpdate(
          {
            _id: specialty._id,
            active: false,
            updatedAt: specialty.updatedAt,
          },
          { $set: { active: existing.active } },
          { new: true, runValidators: true },
        );
        if (!rolledBack) {
          throw new Error("Specialty changed before audit rollback.");
        }
      },
    });
    if (auditFailure) {
      return res.status(auditFailure.status).json(auditFailure.body);
    }

    return res.status(200).json({
      message: "Specialty deactivated successfully.",
      specialty: formatSpecialty(specialty),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to deactivate specialty.",
    });
  }
}

module.exports = {
  createSpecialty,
  deactivateSpecialty,
  listActiveSpecialties,
  listSpecialties,
  updateSpecialty,
};
