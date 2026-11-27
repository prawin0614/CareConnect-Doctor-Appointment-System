const Doctor = require("../models/Doctor");
const { uploadDoctorProfilePhoto } = require("../services/cloudinaryService");
const Specialty = require("../models/Specialty");
const Clinic = require("../models/Clinic");
const User = require("../models/User");
const DoctorAvailability = require("../models/DoctorAvailability");
const Review = require("../models/Review");
const {
  doctorProfileSchema,
  doctorProfileUpdateSchema,
} = require("../validators/doctorValidators");
const {
  doctorListQuerySchema,
  objectIdSchema,
} = require("../validators/doctorDiscoveryValidators");
const {
  getBusinessDate,
  getCurrentBusinessDate,
  getCurrentBusinessMinutes,
  toCanonicalDateKey,
} = require("../utils/timezone");

const publicDoctorProjection =
  "_id userId specialtyIds qualifications registrationNumber experience consultationFee clinicIds languagesSpoken consultationTypes bio photoUrl isAvailable";
const publicAvailabilityProjection =
  "_id doctorId date startTime endTime slotDuration breaks";

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function contains(value) {
  return { $regex: escapeRegExp(value), $options: "i" };
}

function dateString(date) {
  return getBusinessDate(new Date(date));
}

function minutes(value) {
  const [hours, mins] = value.split(":").map(Number);
  return hours * 60 + mins;
}

function timeString(value) {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(
    value % 60,
  ).padStart(2, "0")}`;
}

function overlapsBreak(start, end, breaks) {
  return breaks.some(
    (currentBreak) =>
      start < minutes(currentBreak.endTime) &&
      end > minutes(currentBreak.startTime),
  );
}

function generateSlots(availability, now = new Date()) {
  const date = dateString(availability.date);
  const today = getCurrentBusinessDate(now);
  if (date < today) {
    return [];
  }
  const start = minutes(availability.startTime);
  const end = minutes(availability.endTime);
  const slotDuration = availability.slotDuration;
  const currentMinutes =
    date === today ? getCurrentBusinessMinutes(now) : -1;
  const slots = [];

  for (
    let slotStart = start;
    slotStart + slotDuration <= end;
    slotStart += slotDuration
  ) {
    const slotEnd = slotStart + slotDuration;
    if (
      (date > today || slotEnd > currentMinutes) &&
      !overlapsBreak(slotStart, slotEnd, availability.breaks || [])
    ) {
      slots.push({
        date,
        startTime: timeString(slotStart),
        endTime: timeString(slotEnd),
      });
    }
  }

  return slots;
}

function publicDoctor(doctor, user, specialties, clinics, reviewSummary) {
  return {
    id: doctor._id,
    name: user.name,
    qualifications: doctor.qualifications,
    registrationNumber: doctor.registrationNumber,
    experience: doctor.experience,
    consultationFee: doctor.consultationFee,
    languagesSpoken: doctor.languagesSpoken || [],
    consultationTypes: doctor.consultationTypes || [],
    bio: doctor.bio,
    photoUrl: doctor.photoUrl,
    isAvailable: doctor.isAvailable,
    specialties,
    clinics,
    reviewSummary,
  };
}

async function getPublicDoctorRelations(doctors) {
  const userIds = doctors.map((doctor) => doctor.userId);
  const specialtyIds = doctors.flatMap((doctor) => doctor.specialtyIds || []);
  const clinicIds = doctors.flatMap((doctor) => doctor.clinicIds || []);
  const [users, specialties, clinics, reviews] = await Promise.all([
    User.find({ _id: { $in: userIds }, role: "doctor", isActive: true })
      .select("_id name")
      .lean(),
    Specialty.find({ _id: { $in: specialtyIds }, active: true })
      .select("_id name description")
      .lean(),
    Clinic.find({ _id: { $in: clinicIds }, active: { $ne: false } })
      .select("_id name address city postalCode latitude longitude")
      .lean(),
    Review.find({
      doctorId: { $in: doctors.map((doctor) => doctor._id) },
      moderationStatus: { $in: ["approved", "visible"] },
    })
      .select("_id doctorId rating")
      .lean(),
  ]);
  const usersById = new Map(users.map((user) => [String(user._id), user]));
  const specialtiesById = new Map(
    specialties.map((specialty) => [String(specialty._id), specialty]),
  );
  const clinicsById = new Map(
    clinics.map((clinic) => [String(clinic._id), clinic]),
  );
  const reviewSummaryByDoctorId = new Map();
  for (const review of reviews) {
    const key = String(review.doctorId);
    const summary = reviewSummaryByDoctorId.get(key) || {
      reviewCount: 0,
      ratingTotal: 0,
    };
    summary.reviewCount += 1;
    summary.ratingTotal += review.rating;
    reviewSummaryByDoctorId.set(key, summary);
  }

  return doctors
    .map((doctor) => {
      const user = usersById.get(String(doctor.userId));
      if (!user) {
        return null;
      }
      return {
        doctor,
        user,
        specialties: (doctor.specialtyIds || [])
          .map((id) => specialtiesById.get(String(id)))
          .filter(Boolean),
        clinics: (doctor.clinicIds || [])
          .map((id) => clinicsById.get(String(id)))
          .filter(Boolean),
        reviewSummary: (() => {
          const summary = reviewSummaryByDoctorId.get(String(doctor._id));
          return {
            averageRating: summary
              ? Number((summary.ratingTotal / summary.reviewCount).toFixed(2))
              : null,
            reviewCount: summary?.reviewCount || 0,
          };
        })(),
      };
    })
    .filter(Boolean);
}

function validationError(res, error) {
  return res.status(400).json({
    message: "Doctor search parameters are invalid.",
    errors: error.flatten().fieldErrors,
  });
}

async function getDoctorFilter(query) {
  const activeUsers = await User.find({
    role: "doctor",
    isActive: true,
    ...(query.name ? { name: contains(query.name) } : {}),
  })
    .select("_id")
    .lean();
  const filter = {
    verificationStatus: "approved",
    userId: { $in: activeUsers.map((user) => user._id) },
    ...(query.availability !== undefined
      ? { isAvailable: query.availability }
      : {}),
    ...(query.minFee !== undefined || query.maxFee !== undefined
      ? {
          consultationFee: {
            ...(query.minFee !== undefined ? { $gte: query.minFee } : {}),
            ...(query.maxFee !== undefined ? { $lte: query.maxFee } : {}),
          },
        }
      : {}),
    ...(query.language
      ? { languagesSpoken: { $elemMatch: contains(query.language) } }
      : {}),
    ...(query.consultationType
      ? { consultationTypes: query.consultationType }
      : {}),
  };

  if (query.specialtyId || query.specialty) {
    const specialtyFilter = {
      active: true,
      ...(query.specialtyId
        ? { _id: query.specialtyId }
        : { name: contains(query.specialty) }),
    };
    const specialties = await Specialty.find(specialtyFilter)
      .select("_id")
      .lean();
    filter.specialtyIds = { $in: specialties.map((specialty) => specialty._id) };
  }

  if (query.clinicId || query.clinic || query.location) {
    const clinicFilter = {
      ...(query.clinicId ? { _id: query.clinicId } : {}),
      active: { $ne: false },
      ...(query.clinic ? { name: contains(query.clinic) } : {}),
      ...(query.location
        ? {
            $or: [
              { name: contains(query.location) },
              { address: contains(query.location) },
              { city: contains(query.location) },
              { postalCode: contains(query.location) },
            ],
          }
        : {}),
    };
    const clinics = await Clinic.find(clinicFilter).select("_id").lean();
    filter.clinicIds = { $in: clinics.map((clinic) => clinic._id) };
  }

  return filter;
}

async function listDoctors(req, res) {
  const validationResult = doctorListQuerySchema.safeParse(req.query);
  if (!validationResult.success) {
    return validationError(res, validationResult.error);
  }

  try {
    const query = validationResult.data;
    const filter = await getDoctorFilter(query);
    const skip = (query.page - 1) * query.limit;
    const [doctors, total] = await Promise.all([
      Doctor.find(filter)
        .sort({ createdAt: -1, _id: 1 })
        .skip(skip)
        .limit(query.limit)
        .select(publicDoctorProjection)
        .lean(),
      Doctor.countDocuments(filter),
    ]);
    const relations = await getPublicDoctorRelations(doctors);

    return res.status(200).json({
      doctors: relations.map(
        ({ doctor, user, specialties, clinics, reviewSummary }) =>
          publicDoctor(doctor, user, specialties, clinics, reviewSummary),
      ),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve doctors.",
    });
  }
}

async function findApprovedDoctor(doctorId) {
  const doctor = await Doctor.findOne({
    _id: doctorId,
    verificationStatus: "approved",
  })
    .select(publicDoctorProjection)
    .lean();
  if (!doctor || doctor.verificationStatus === "pending") {
    return null;
  }

  const user = await User.findOne({
    _id: doctor.userId,
    role: "doctor",
    isActive: true,
  })
    .select("_id")
    .lean();
  return user ? doctor : null;
}

async function getDoctorDetails(req, res) {
  const doctorIdResult = objectIdSchema.safeParse(req.params.doctorId);
  if (!doctorIdResult.success) {
    return res.status(400).json({ message: "Doctor ID is invalid." });
  }

  try {
    const doctor = await findApprovedDoctor(doctorIdResult.data);
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found." });
    }
    const relations = await getPublicDoctorRelations([doctor]);
    if (relations.length === 0) {
      return res.status(404).json({ message: "Doctor not found." });
    }
    const [{ user, specialties, clinics }] = relations;

    return res.status(200).json({
      doctor: publicDoctor(
        doctor,
        user,
        specialties,
        clinics,
        relations[0].reviewSummary,
      ),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve doctor details.",
    });
  }
}

async function getDoctorSlots(req, res) {
  const doctorIdResult = objectIdSchema.safeParse(req.params.doctorId);
  if (!doctorIdResult.success) {
    return res.status(400).json({ message: "Doctor ID is invalid." });
  }

  try {
    const doctor = await findApprovedDoctor(doctorIdResult.data);
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found." });
    }

    const today = toCanonicalDateKey(getCurrentBusinessDate());
    const availabilities = await DoctorAvailability.find({
      doctorId: doctor._id,
      status: "published",
      date: { $gte: today },
    })
      .sort({ date: 1, startTime: 1 })
      .select(publicAvailabilityProjection)
      .lean();
    const slots = availabilities.flatMap((availability) =>
      generateSlots(availability),
    );

    return res.status(200).json({
      doctorId: doctor._id,
      slots,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve doctor slots.",
    });
  }
}

function getIds(documents) {
  return documents.map((document) => document._id.toString());
}

const selfProfileProjection =
  "_id userId specialtyIds qualifications registrationNumber experience consultationFee clinicIds languagesSpoken consultationTypes verificationStatus bio photoUrl isAvailable createdAt updatedAt";

function safeSelfDoctorProfile(doctor, user, specialties, clinics) {
  return {
    id: doctor._id,
    userId: doctor.userId,
    name: user?.name,
    email: user?.email,
    specialtyIds: doctor.specialtyIds,
    specialties,
    qualifications: doctor.qualifications,
    registrationNumber: doctor.registrationNumber,
    experience: doctor.experience,
    consultationFee: doctor.consultationFee,
    clinicIds: doctor.clinicIds,
    languagesSpoken: doctor.languagesSpoken || [],
    consultationTypes: doctor.consultationTypes || [],
    clinics,
    verificationStatus: doctor.verificationStatus,
    bio: doctor.bio,
    photoUrl: doctor.photoUrl,
    isAvailable: doctor.isAvailable,
    createdAt: doctor.createdAt,
    updatedAt: doctor.updatedAt,
  };
}

async function loadSelfDoctorProfile(userId) {
  const doctor = await Doctor.findOne({ userId })
    .select(selfProfileProjection)
    .lean();
  if (!doctor) {
    return null;
  }

  const [user, specialties, clinics] = await Promise.all([
    User.findOne({ _id: userId, role: "doctor" })
      .select("_id name email role isActive")
      .lean(),
    Specialty.find({ _id: { $in: doctor.specialtyIds || [] } })
      .select("_id name description active")
      .lean(),
    Clinic.find({ _id: { $in: doctor.clinicIds || [] } })
      .select("_id name address city postalCode contactPhone contactEmail latitude longitude openingHours active")
      .lean(),
  ]);

  return safeSelfDoctorProfile(doctor, user, specialties, clinics);
}

async function getMyDoctorProfile(req, res) {
  try {
    const profile = await loadSelfDoctorProfile(req.user.id);
    if (!profile) {
      return res.status(404).json({
        message: "Doctor profile not found.",
      });
    }

    return res.status(200).json({
      message: "Doctor profile retrieved successfully.",
      doctor: profile,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve doctor profile.",
    });
  }
}

async function updateMyDoctorProfile(req, res) {
  const validationResult = doctorProfileUpdateSchema.safeParse(req.body);
  if (!validationResult.success) {
    return res.status(400).json({
      message: "Doctor profile data is invalid.",
      errors: validationResult.error.flatten().fieldErrors,
    });
  }

  const { specialtyIds, clinicIds, ...profileData } = validationResult.data;

  try {
    const existingProfile = await Doctor.findOne({ userId: req.user.id })
      .select("_id")
      .lean();
    if (!existingProfile) {
      return res.status(404).json({
        message: "Doctor profile not found.",
      });
    }

    if (specialtyIds || clinicIds) {
      const [specialties, clinics] = await Promise.all([
        specialtyIds
          ? Specialty.find({ _id: { $in: specialtyIds }, active: true })
              .select("_id")
              .lean()
          : [],
        clinicIds
          ? Clinic.find({ _id: { $in: clinicIds }, active: { $ne: false } })
              .select("_id")
              .lean()
          : [],
      ]);

      if (
        specialtyIds &&
        specialtyIds.some(
          (id) => !getIds(specialties).includes(id),
        )
      ) {
        return res.status(400).json({
          message: "One or more specialties are missing or inactive.",
        });
      }

      if (
        clinicIds &&
        clinicIds.some((id) => !getIds(clinics).includes(id))
      ) {
        return res.status(400).json({
          message: "One or more clinics do not exist or are inactive.",
        });
      }
    }

    const update = {
      ...profileData,
      ...(specialtyIds ? { specialtyIds } : {}),
      ...(clinicIds ? { clinicIds } : {}),
    };
    const doctor = await Doctor.findOneAndUpdate(
      { userId: req.user.id },
      { $set: update },
      { new: true, runValidators: true },
    )
      .select(selfProfileProjection)
      .lean();

    if (!doctor) {
      return res.status(404).json({
        message: "Doctor profile not found.",
      });
    }

    const profile = await loadSelfDoctorProfile(req.user.id);
    return res.status(200).json({
      message: "Doctor profile updated successfully.",
      doctor: profile,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to update doctor profile.",
    });
  }
}

function hasValidDoctorPhotoSignature(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) return false;
  const buffer = file.buffer;
  if (file.mimetype === "image/jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }
  if (file.mimetype === "image/png") {
    return (
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      )
    );
  }
  return (
    file.mimetype === "image/webp" &&
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  );
}

async function uploadMyDoctorPhoto(req, res) {
  if (!hasValidDoctorPhotoSignature(req.file)) {
    return res.status(415).json({
      message: "The uploaded file is not a valid JPEG, PNG, or WebP image.",
    });
  }

  let existingProfile;
  try {
    existingProfile = await Doctor.findOne({ userId: req.user.id })
      .select("_id")
      .lean();
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve doctor profile.",
    });
  }
  if (!existingProfile) {
    return res.status(404).json({ message: "Doctor profile not found." });
  }

  let photoUrl;
  try {
    photoUrl = await uploadDoctorProfilePhoto(
      req.file.buffer,
      existingProfile._id,
    );
  } catch (error) {
    if (error.code === "CLOUDINARY_NOT_CONFIGURED") {
      return res.status(503).json({
        message: "Profile photo uploads are not configured.",
      });
    }
    return res.status(502).json({
      message: "Unable to upload doctor photo.",
    });
  }

  req.body = { photoUrl };
  return updateMyDoctorProfile(req, res);
}

async function createDoctorProfile(req, res) {
  const validationResult = doctorProfileSchema.safeParse(req.body);

  if (!validationResult.success) {
    return res.status(400).json({
      message: "Doctor profile data is invalid.",
      errors: validationResult.error.flatten().fieldErrors,
    });
  }

  const { specialtyIds, clinicIds, ...profileData } = validationResult.data;

  try {
    const existingProfile = await Doctor.findOne({ userId: req.user.id })
      .select("_id")
      .lean();

    if (existingProfile) {
      return res.status(409).json({
        message: "Doctor profile already exists.",
      });
    }

    const [specialties, clinics] = await Promise.all([
      Specialty.find({ _id: { $in: specialtyIds }, active: true })
        .select("_id")
        .lean(),
      Clinic.find({ _id: { $in: clinicIds }, active: { $ne: false } })
        .select("_id")
        .lean(),
    ]);

    const foundSpecialtyIds = new Set(getIds(specialties));
    const foundClinicIds = new Set(getIds(clinics));
    const missingSpecialty = specialtyIds.find(
      (id) => !foundSpecialtyIds.has(id),
    );
    const missingClinic = clinicIds.find((id) => !foundClinicIds.has(id));

    if (missingSpecialty) {
      return res.status(400).json({
        message: "One or more specialties are missing or inactive.",
      });
    }

    if (missingClinic) {
      return res.status(400).json({
        message: "One or more clinics do not exist.",
      });
    }

    const doctor = await Doctor.create({
      ...profileData,
      userId: req.user.id,
      specialtyIds,
      clinicIds,
      verificationStatus: "pending",
    });

    return res.status(201).json({
      message: "Doctor profile created successfully.",
      doctor: {
        id: doctor._id,
        userId: doctor.userId,
        specialtyIds: doctor.specialtyIds,
        qualifications: doctor.qualifications,
        registrationNumber: doctor.registrationNumber,
        experience: doctor.experience,
        consultationFee: doctor.consultationFee,
        languagesSpoken: doctor.languagesSpoken || [],
        consultationTypes: doctor.consultationTypes || [],
        clinicIds: doctor.clinicIds,
        verificationStatus: doctor.verificationStatus,
        bio: doctor.bio,
        isAvailable: doctor.isAvailable,
        createdAt: doctor.createdAt,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "Doctor profile already exists.",
      });
    }

    return res.status(500).json({
      message: "Unable to create doctor profile.",
    });
  }
}

module.exports = {
  createDoctorProfile,
  getMyDoctorProfile,
  updateMyDoctorProfile,
  uploadMyDoctorPhoto,
  listDoctors,
  getDoctorDetails,
  getDoctorSlots,
  generateSlots,
};
