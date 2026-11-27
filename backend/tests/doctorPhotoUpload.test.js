const assert = require("node:assert/strict");
const http = require("node:http");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

const doctorModulePath = require.resolve("../models/Doctor");
const specialtyModulePath = require.resolve("../models/Specialty");
const clinicModulePath = require.resolve("../models/Clinic");
const userModulePath = require.resolve("../models/User");
const cloudinaryServicePath = require.resolve("../services/cloudinaryService");
const originalDoctorModule = require.cache[doctorModulePath];
const originalSpecialtyModule = require.cache[specialtyModulePath];
const originalClinicModule = require.cache[clinicModulePath];
const originalUserModule = require.cache[userModulePath];
const originalCloudinaryService = require.cache[cloudinaryServicePath];

const doctorId = "507f1f77bcf86cd799439011";
const userId = "507f1f77bcf86cd799439012";
const testJwtSecret = "doctor-photo-upload-test-secret";
const originalJwtSecret = process.env.JWT_SECRET;
const mockDoctor = {};
const mockSpecialty = {};
const mockClinic = {};
const mockUser = {};
let profile;
let uploadError;
let uploadCalls;

function query(result) {
  return {
    select() {
      return this;
    },
    lean: async () => result,
  };
}

require.cache[doctorModulePath] = {
  id: doctorModulePath,
  filename: doctorModulePath,
  loaded: true,
  exports: mockDoctor,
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
require.cache[userModulePath] = {
  id: userModulePath,
  filename: userModulePath,
  loaded: true,
  exports: mockUser,
};
require.cache[cloudinaryServicePath] = {
  id: cloudinaryServicePath,
  filename: cloudinaryServicePath,
  loaded: true,
  exports: {
    async uploadDoctorProfilePhoto(buffer, requestedDoctorId) {
      uploadCalls.push({ buffer, doctorId: requestedDoctorId });
      if (uploadError) throw uploadError;
      return "https://res.cloudinary.com/careconnect/image/upload/doctor.jpg";
    },
  },
};

const doctorRoutes = require("../routes/doctorRoutes");
const app = express();
app.use(express.json());
app.use("/api/v1/doctors", doctorRoutes);
let server;
let serverAddress;

function createToken(role = "doctor") {
  return jwt.sign(
    { id: role === "doctor" ? userId : `${role}-user`, role },
    testJwtSecret,
    { expiresIn: "1h" },
  );
}

function imageRequest({
  token,
  filename = "doctor.jpg",
  contentType = "image/jpeg",
  bytes = Buffer.from([0xff, 0xd8, 0xff, 0x00]),
  fieldName = "photo",
} = {}) {
  const boundary = "doctor-photo-test-boundary";
  const prefix = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`,
  );
  const suffix = Buffer.from(`\r\n--${boundary}--\r\n`);
  const body = Buffer.concat([prefix, bytes, suffix]);

  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port: serverAddress.port,
        path: "/api/v1/doctors/profile/photo",
        method: "POST",
        headers: {
          "Content-Type": `multipart/form-data; boundary=${boundary}`,
          "Content-Length": body.length,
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
    request.end(body);
  });
}

function configureProfile() {
  profile = {
    _id: doctorId,
    userId,
    specialtyIds: [],
    clinicIds: [],
    qualifications: "MD",
    registrationNumber: "MED-123",
    experience: 5,
    consultationFee: 500,
    languagesSpoken: ["English"],
    consultationTypes: ["in-person"],
    verificationStatus: "approved",
  };
  mockDoctor.findOne = (filter) => {
    assert.deepEqual(filter, { userId });
    return query(profile);
  };
  mockDoctor.findOneAndUpdate = (filter, update, options) => {
    mockDoctor.lastUpdate = { filter, update, options };
    profile = { ...profile, ...update.$set };
    return query(profile);
  };
  mockUser.findById = (id) => ({
    select() {
      return {
        lean: async () => ({
          _id: id,
          role: String(id).startsWith("patient-") ? "patient" : "doctor",
          isActive: true,
        }),
      };
    },
  });
  mockUser.findOne = () =>
    query({
      _id: userId,
      name: "Dr. Jane Doe",
      email: "doctor@example.com",
      role: "doctor",
      isActive: true,
    });
  mockSpecialty.find = () => query([]);
  mockClinic.find = () => query([]);
  uploadError = null;
  uploadCalls = [];
  delete mockDoctor.lastUpdate;
}

before(async () => {
  process.env.JWT_SECRET = testJwtSecret;
  configureProfile();
  server = await new Promise((resolve) => {
    const runningServer = app.listen(0, "127.0.0.1", () => resolve(runningServer));
  });
  serverAddress = server.address();
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });

  delete require.cache[require.resolve("../controllers/doctorController")];
  delete require.cache[require.resolve("../routes/doctorRoutes")];
  for (const [modulePath, originalModule] of [
    [doctorModulePath, originalDoctorModule],
    [specialtyModulePath, originalSpecialtyModule],
    [clinicModulePath, originalClinicModule],
    [userModulePath, originalUserModule],
    [cloudinaryServicePath, originalCloudinaryService],
  ]) {
    if (originalModule) {
      require.cache[modulePath] = originalModule;
    } else {
      delete require.cache[modulePath];
    }
  }
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

test("requires authentication and doctor role before accepting an upload", async () => {
  configureProfile();
  const unauthenticated = await imageRequest();
  const patient = await imageRequest({ token: createToken("patient") });

  assert.equal(unauthenticated.statusCode, 401);
  assert.equal(patient.statusCode, 403);
  assert.equal(uploadCalls.length, 0);
});

test("rejects unsupported MIME types and image data with an invalid signature", async () => {
  configureProfile();
  const unsupported = await imageRequest({
    token: createToken(),
    contentType: "text/plain",
    bytes: Buffer.from("not an image"),
  });
  const invalidSignature = await imageRequest({
    token: createToken(),
    bytes: Buffer.from("not an image"),
  });

  assert.equal(unsupported.statusCode, 415);
  assert.equal(invalidSignature.statusCode, 415);
  assert.equal(uploadCalls.length, 0);
});

test("rejects files larger than 5 MB", async () => {
  configureProfile();
  const response = await imageRequest({
    token: createToken(),
    bytes: Buffer.alloc(5 * 1024 * 1024 + 1),
  });

  assert.equal(response.statusCode, 413);
  assert.equal(uploadCalls.length, 0);
});

test("returns an explicit error and does not persist when Cloudinary fails", async () => {
  configureProfile();
  uploadError = new Error("provider unavailable");
  const response = await imageRequest({ token: createToken() });

  assert.equal(response.statusCode, 502);
  assert.deepEqual(response.body, {
    message: "Unable to upload doctor photo.",
  });
  assert.equal(mockDoctor.lastUpdate, undefined);
});

test("uploads the image and persists the secure URL only to the authenticated doctor's profile", async () => {
  configureProfile();
  const response = await imageRequest({ token: createToken() });
  const photoUrl =
    "https://res.cloudinary.com/careconnect/image/upload/doctor.jpg";

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.doctor.photoUrl, photoUrl);
  assert.equal(uploadCalls.length, 1);
  assert.equal(uploadCalls[0].doctorId, doctorId);
  assert.deepEqual(mockDoctor.lastUpdate.filter, { userId });
  assert.deepEqual(mockDoctor.lastUpdate.update, { $set: { photoUrl } });
  assert.deepEqual(mockDoctor.lastUpdate.options, {
    new: true,
    runValidators: true,
  });
});
