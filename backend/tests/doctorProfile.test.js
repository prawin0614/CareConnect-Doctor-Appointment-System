const assert = require("node:assert/strict");
const http = require("node:http");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const {
  doctorProfileSchema,
  doctorProfileUpdateSchema,
} = require("../validators/doctorValidators");

const doctorModulePath = require.resolve("../models/Doctor");
const specialtyModulePath = require.resolve("../models/Specialty");
const clinicModulePath = require.resolve("../models/Clinic");
const userModulePath = require.resolve("../models/User");
const originalDoctorModule = require.cache[doctorModulePath];
const originalSpecialtyModule = require.cache[specialtyModulePath];
const originalClinicModule = require.cache[clinicModulePath];
const originalUserModule = require.cache[userModulePath];
const mockDoctor = {};
const mockSpecialty = {};
const mockClinic = {};
const mockUser = {
  findById(id) {
    return {
      select() {
        return {
          lean: async () => ({
            _id: id,
            role: String(id).includes("-")
              ? String(id).split("-")[0]
              : "doctor",
            isActive: true,
          }),
        };
      },
    };
  },
};

require.cache[doctorModulePath] = {
  id: doctorModulePath,
  filename: doctorModulePath,
  loaded: true,
  exports: mockDoctor,
};
require.cache[userModulePath] = {
  id: userModulePath,
  filename: userModulePath,
  loaded: true,
  exports: mockUser,
};
require.cache[specialtyModulePath] = {
  id: specialtyModulePath,
  filename: specialtyModulePath,
  loaded: true,
  exports: mockSpecialty,
};
require.cache[clinicModulePath] = {
  id: clinicModulePath,
  filename: clinicModulePath,
  loaded: true,
  exports: mockClinic,
};

const doctorRoutes = require("../routes/doctorRoutes");
const testJwtSecret = "doctor-profile-test-secret";
const originalJwtSecret = process.env.JWT_SECRET;
const app = express();
app.use(express.json());
app.use("/api/v1/doctors", doctorRoutes);

const specialtyId = "507f1f77bcf86cd799439011";
const clinicId = "507f1f77bcf86cd799439012";
const userId = "507f1f77bcf86cd799439013";
let server;
let serverAddress;

function createQuery(result) {
  return {
    select() {
      return {
        lean: async () => result,
      };
    },
  };
}
if (originalUserModule) {
  require.cache[userModulePath] = originalUserModule;
} else {
  delete require.cache[userModulePath];
}

function configureModels({
  existingProfile = null,
  specialties = [{ _id: specialtyId }],
  clinics = [{ _id: clinicId }],
  createError,
} = {}) {
  let currentProfile = existingProfile;
  mockDoctor.findOne = () => createQuery(currentProfile);
  mockDoctor.findOneAndUpdate = (filter, update, options) => {
    mockDoctor.lastUpdate = { filter, update, options };
    currentProfile = { ...currentProfile, ...update.$set };
    return createQuery(currentProfile);
  };
  mockUser.findOne = () =>
    createQuery({
      _id: userId,
      name: "Dr. Jane Doe",
      email: "doctor@example.com",
    });
  mockSpecialty.find = () => createQuery(specialties);
  mockClinic.find = () => createQuery(clinics);
  mockDoctor.create = async (data) => {
    if (createError) {
      throw createError;
    }

    return {
      _id: "507f1f77bcf86cd799439014",
      ...data,
      isAvailable: true,
      createdAt: "2026-11-01T00:00:00.000Z",
    };
  };
}

function createToken(role = "doctor", id = userId) {
  const tokenId = role === "doctor" ? id : `${role}-user`;
  return jwt.sign({ id: tokenId, role }, testJwtSecret, { expiresIn: "1h" });
}

function validBody() {
  return {
    specialtyIds: [specialtyId],
    qualifications: "MD Cardiology",
    registrationNumber: "MED-123456",
    experience: 12,
    consultationFee: 1500,
    clinicIds: [clinicId],
    languagesSpoken: ["English"],
    consultationTypes: ["in-person"],
    bio: "Experienced cardiologist.",
  };
}

function requestProfile(body, token, method = "POST") {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port: serverAddress.port,
        path: "/api/v1/doctors/profile",
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (response) => {
        let responseBody = "";

        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          responseBody += chunk;
        });
        response.on("end", () => {
          resolve({
            statusCode: response.statusCode,
            body: JSON.parse(responseBody),
          });
        });
      },
    );

    request.on("error", reject);
    request.write(JSON.stringify(body));
    request.end();
  });
}

before(async () => {
  process.env.JWT_SECRET = testJwtSecret;
  configureModels();
  server = await new Promise((resolve) => {
    const runningServer = app.listen(0, "127.0.0.1", () => {
      resolve(runningServer);
    });
  });
  serverAddress = server.address();
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });

  delete require.cache[require.resolve("../controllers/doctorController")];
  if (originalDoctorModule) {
    require.cache[doctorModulePath] = originalDoctorModule;
  } else {
    delete require.cache[doctorModulePath];
  }
  if (originalSpecialtyModule) {
    require.cache[specialtyModulePath] = originalSpecialtyModule;
  } else {
    delete require.cache[specialtyModulePath];
  }
  if (originalClinicModule) {
    require.cache[clinicModulePath] = originalClinicModule;
  } else {
    delete require.cache[clinicModulePath];
  }

  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

test("creates a doctor profile using the authenticated user ID", async () => {
  configureModels();
  const response = await requestProfile(validBody(), createToken());

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.doctor.userId, userId);
  assert.equal(response.body.doctor.verificationStatus, "pending");
  assert.equal(response.body.doctor.role, undefined);
  assert.equal(response.body.doctor.passwordHash, undefined);
});

test("returns 403 when a patient attempts doctor profile creation", async () => {
  const response = await requestProfile(validBody(), createToken("patient"));

  assert.equal(response.statusCode, 403);
  assert.deepEqual(response.body, { message: "Forbidden." });
});

test("returns 401 for missing or invalid authentication", async () => {
  const missingResponse = await requestProfile(validBody());
  const invalidResponse = await requestProfile(validBody(), "invalid-token");

  assert.equal(missingResponse.statusCode, 401);
  assert.equal(invalidResponse.statusCode, 401);
});

test("returns 400 for missing required fields and invalid values", async () => {
  const response = await requestProfile(
    {
      ...validBody(),
      qualifications: "",
      experience: -1,
      consultationFee: "1500",
    },
    createToken(),
  );

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, "Doctor profile data is invalid.");
});

test("returns 400 when a specialty is missing or inactive", async () => {
  configureModels({ specialties: [] });
  const response = await requestProfile(validBody(), createToken());

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.body, {
    message: "One or more specialties are missing or inactive.",
  });
});

test("returns 400 when a clinic does not exist", async () => {
  configureModels({ clinics: [] });
  const response = await requestProfile(validBody(), createToken());

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.body, {
    message: "One or more clinics do not exist.",
  });
});

test("returns 409 for a duplicate doctor profile", async () => {
  configureModels({ existingProfile: { _id: "existing-profile" } });
  const response = await requestProfile(validBody(), createToken());

  assert.equal(response.statusCode, 409);
  assert.deepEqual(response.body, {
    message: "Doctor profile already exists.",
  });
});

test("rejects client-supplied verification status and user ID", async () => {
  const response = await requestProfile(
    {
      ...validBody(),
      userId: "507f1f77bcf86cd799439099",
      verificationStatus: "approved",
    },
    createToken(),
  );

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, "Doctor profile data is invalid.");
});

test("doctor can persist only their own secure photo URL through profile update", async () => {
  configureModels({
    existingProfile: {
      _id: "507f1f77bcf86cd799439014",
      userId,
      ...validBody(),
    },
  });
  const photoUrl =
    "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg";
  const response = await requestProfile(
    { photoUrl },
    createToken(),
    "PATCH",
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.doctor.photoUrl, photoUrl);
  assert.deepEqual(mockDoctor.lastUpdate, {
    filter: { userId },
    update: { $set: { photoUrl } },
    options: { new: true, runValidators: true },
  });
});

test("rejects invalid photo URLs and non-doctor photo updates", async () => {
  configureModels({
    existingProfile: {
      _id: "507f1f77bcf86cd799439014",
      userId,
      ...validBody(),
    },
  });
  const insecureUrlResponse = await requestProfile(
    { photoUrl: "http://example.com/photo.jpg" },
    createToken(),
    "PATCH",
  );
  const patientResponse = await requestProfile(
    {
      photoUrl:
        "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg",
    },
    createToken("patient"),
    "PATCH",
  );

  assert.equal(insecureUrlResponse.statusCode, 400);
  assert.equal(patientResponse.statusCode, 403);
});

test("doctor profile update schema accepts optional secure photo URLs only", () => {
  assert.equal(
    doctorProfileUpdateSchema.safeParse({
      photoUrl:
        "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg",
    }).success,
    true,
  );
  assert.equal(
    doctorProfileUpdateSchema.safeParse({
      photoUrl: "javascript:alert(1)",
    }).success,
    false,
  );
});

test("requires specialtyIds and clinicIds", () => {
  const body = validBody();
  delete body.specialtyIds;
  delete body.clinicIds;

  const result = doctorProfileSchema.safeParse(body);

  assert.equal(result.success, false);
  assert.ok(result.error.flatten().fieldErrors.specialtyIds);
  assert.ok(result.error.flatten().fieldErrors.clinicIds);
});

test("rejects empty specialtyIds and clinicIds", () => {
  const result = doctorProfileSchema.safeParse({
    ...validBody(),
    specialtyIds: [],
    clinicIds: [],
  });

  assert.equal(result.success, false);
  assert.ok(result.error.flatten().fieldErrors.specialtyIds);
  assert.ok(result.error.flatten().fieldErrors.clinicIds);
});

test("rejects duplicate specialty and clinic IDs", () => {
  const result = doctorProfileSchema.safeParse({
    ...validBody(),
    specialtyIds: [specialtyId, specialtyId],
    clinicIds: [clinicId, clinicId],
  });

  assert.equal(result.success, false);
  assert.ok(result.error.flatten().fieldErrors.specialtyIds);
  assert.ok(result.error.flatten().fieldErrors.clinicIds);
});

test("accepts non-empty arrays of unique valid IDs", () => {
  const result = doctorProfileSchema.safeParse({
    ...validBody(),
    specialtyIds: [specialtyId, "507f1f77bcf86cd799439015"],
    clinicIds: [clinicId, "507f1f77bcf86cd799439016"],
  });

  assert.equal(result.success, true);
});
