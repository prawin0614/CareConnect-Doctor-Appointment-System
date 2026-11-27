const assert = require("node:assert/strict");
const http = require("node:http");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

const doctorModulePath = require.resolve("../models/Doctor");
const userModulePath = require.resolve("../models/User");
const auditServicePath = require.resolve("../services/adminAuditService");
const originalDoctorModule = require.cache[doctorModulePath];
const originalUserModule = require.cache[userModulePath];
const originalAuditService = require.cache[auditServicePath];
const mockDoctor = {};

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
  exports: {
    findById(id) {
      return {
        select() {
          return {
            lean: async () => ({
              _id: id,
              role: String(id).split("-")[0],
              isActive: true,
            }),
          };
        },
      };
    },
  },
};
require.cache[auditServicePath] = {
  id: auditServicePath,
  filename: auditServicePath,
  loaded: true,
  exports: {
    createAdminAuditOrRollback: async () => null,
  },
};

const adminDoctorRoutes = require("../routes/adminDoctorRoutes");
const testJwtSecret = "admin-doctor-verification-test-secret";
const originalJwtSecret = process.env.JWT_SECRET;
const app = express();
app.use(express.json());
app.use("/api/v1/admin/doctors", adminDoctorRoutes);

const doctorId = "507f1f77bcf86cd799439011";
const userId = "507f1f77bcf86cd799439012";
const specialtyId = "507f1f77bcf86cd799439013";
const clinicId = "507f1f77bcf86cd799439014";
let server;
let serverAddress;

function pendingDoctor(overrides = {}) {
  return {
    _id: doctorId,
    userId,
    specialtyIds: [specialtyId],
    qualifications: "MD",
    registrationNumber: "MED-123",
    experience: 5,
    consultationFee: 500,
    clinicIds: [clinicId],
    verificationStatus: "pending",
    bio: "Experienced doctor",
    photoUrl:
      "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg",
    isAvailable: true,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    passwordHash: "must-not-be-returned",
    ...overrides,
  };
}

function createQuery(result, error) {
  return {
    select() {
      return this;
    },
    lean: async () => {
      if (error) {
        throw error;
      }
      return result;
    },
  };
}

function configureModels({
  pendingDoctors = [pendingDoctor()],
  updatedDoctor = pendingDoctor({ verificationStatus: "approved" }),
  findError,
  updateError,
  updatedResult = updatedDoctor,
} = {}) {
  mockDoctor.find = () => createQuery(pendingDoctors, findError);
  mockDoctor.findOne = () =>
    createQuery(
      updatedResult === null ? null : pendingDoctors[0] || null,
      findError,
    );
  mockDoctor.findOneAndUpdate = (filter, update, options) => {
    mockDoctor.lastUpdate = { filter, update, options };
    return createQuery(updatedResult, updateError);
  };
}

function createToken(role = "admin") {
  return jwt.sign({ id: `${role}-user`, role }, testJwtSecret, {
    expiresIn: "1h",
  });
}

function request(path, method = "GET", body, token) {
  return new Promise((resolve, reject) => {
    const requestOptions = {
      hostname: "127.0.0.1",
      port: serverAddress.port,
      path,
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    };

    const request = http.request(requestOptions, (response) => {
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
    });

    request.on("error", reject);
    if (body !== undefined) {
      request.write(JSON.stringify(body));
    }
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

  delete require.cache[require.resolve("../controllers/adminDoctorController")];
  delete require.cache[require.resolve("../routes/adminDoctorRoutes")];
  if (originalDoctorModule) {
    require.cache[doctorModulePath] = originalDoctorModule;
  } else {
    delete require.cache[doctorModulePath];
  }
  if (originalUserModule) {
    require.cache[userModulePath] = originalUserModule;
  } else {
    delete require.cache[userModulePath];
  }
  if (originalAuditService) {
    require.cache[auditServicePath] = originalAuditService;
  } else {
    delete require.cache[auditServicePath];
  }

  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

test("admin can retrieve pending doctors with safe fields", async () => {
  configureModels();
  const response = await request(
    "/api/v1/admin/doctors/pending",
    "GET",
    undefined,
    createToken(),
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.doctors.length, 1);
  assert.equal(response.body.doctors[0].verificationStatus, "pending");
  assert.equal(response.body.doctors[0].passwordHash, undefined);
  assert.equal(response.body.doctors[0].role, undefined);
  assert.equal(
    response.body.doctors[0].photoUrl,
    "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg",
  );
});

test("rejects pending-doctor retrieval without authentication", async () => {
  const response = await request("/api/v1/admin/doctors/pending");

  assert.equal(response.statusCode, 401);
});

test("rejects pending-doctor retrieval for non-admin users", async () => {
  const response = await request(
    "/api/v1/admin/doctors/pending",
    "GET",
    undefined,
    createToken("doctor"),
  );

  assert.equal(response.statusCode, 403);
});

test("returns 500 when pending-doctor retrieval fails", async () => {
  configureModels({ findError: new Error("database failure") });
  const response = await request(
    "/api/v1/admin/doctors/pending",
    "GET",
    undefined,
    createToken(),
  );

  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.body, {
    message: "Unable to retrieve pending doctor profiles.",
  });
});

test("admin can approve a pending doctor", async () => {
  configureModels();
  const response = await request(
    `/api/v1/admin/doctors/${doctorId}/verification`,
    "PATCH",
    { verificationStatus: "approved" },
    createToken(),
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.doctor.verificationStatus, "approved");
  assert.equal(response.body.doctor.passwordHash, undefined);
  assert.equal(mockDoctor.lastUpdate.filter._id, doctorId);
  assert.equal(mockDoctor.lastUpdate.filter.verificationStatus, "pending");
  assert.deepEqual(mockDoctor.lastUpdate.update, {
    $set: { verificationStatus: "approved" },
  });
});

test("admin can reject a pending doctor", async () => {
  configureModels({
    updatedDoctor: pendingDoctor({ verificationStatus: "rejected" }),
    updatedResult: pendingDoctor({ verificationStatus: "rejected" }),
  });
  const response = await request(
    `/api/v1/admin/doctors/${doctorId}/verification`,
    "PATCH",
    { verificationStatus: "rejected" },
    createToken(),
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.doctor.verificationStatus, "rejected");
});

test("rejects verification changes without authentication or for non-admins", async () => {
  const missingResponse = await request(
    `/api/v1/admin/doctors/${doctorId}/verification`,
    "PATCH",
    { verificationStatus: "approved" },
  );
  const nonAdminResponse = await request(
    `/api/v1/admin/doctors/${doctorId}/verification`,
    "PATCH",
    { verificationStatus: "approved" },
    createToken("patient"),
  );

  assert.equal(missingResponse.statusCode, 401);
  assert.equal(nonAdminResponse.statusCode, 403);
});

test("rejects invalid doctor IDs and verification statuses", async () => {
  const invalidIdResponse = await request(
    "/api/v1/admin/doctors/not-an-object-id/verification",
    "PATCH",
    { verificationStatus: "approved" },
    createToken(),
  );
  const invalidStatusResponse = await request(
    `/api/v1/admin/doctors/${doctorId}/verification`,
    "PATCH",
    { verificationStatus: "pending" },
    createToken(),
  );

  assert.equal(invalidIdResponse.statusCode, 400);
  assert.equal(invalidStatusResponse.statusCode, 400);
});

test("returns 404 when the pending doctor does not exist", async () => {
  configureModels({ updatedResult: null });
  const response = await request(
    `/api/v1/admin/doctors/${doctorId}/verification`,
    "PATCH",
    { verificationStatus: "approved" },
    createToken(),
  );

  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.body, {
    message: "Pending doctor profile not found.",
  });
});

test("returns 500 when verification update fails", async () => {
  configureModels({ updateError: new Error("database failure") });
  const response = await request(
    `/api/v1/admin/doctors/${doctorId}/verification`,
    "PATCH",
    { verificationStatus: "approved" },
    createToken(),
  );

  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.body, {
    message: "Unable to update doctor verification status.",
  });
});
