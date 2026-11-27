const assert = require("node:assert/strict");
const http = require("node:http");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

const doctorModulePath = require.resolve("../models/Doctor");
const availabilityModulePath = require.resolve("../models/DoctorAvailability");
const appointmentModulePath = require.resolve("../models/Appointment");
const userModulePath = require.resolve("../models/User");
const originalDoctorModule = require.cache[doctorModulePath];
const originalAvailabilityModule = require.cache[availabilityModulePath];
const originalAppointmentModule = require.cache[appointmentModulePath];
const originalUserModule = require.cache[userModulePath];
const mockDoctor = {};
const mockAvailability = {};
const mockAppointment = {};

require.cache[doctorModulePath] = {
  id: doctorModulePath,
  filename: doctorModulePath,
  loaded: true,
  exports: mockDoctor,
};
require.cache[availabilityModulePath] = {
  id: availabilityModulePath,
  filename: availabilityModulePath,
  loaded: true,
  exports: mockAvailability,
};
require.cache[appointmentModulePath] = {
  id: appointmentModulePath,
  filename: appointmentModulePath,
  loaded: true,
  exports: mockAppointment,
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

const doctorRoutes = require("../routes/doctorRoutes");
const jwtSecret = "availability-test-secret";
const originalJwtSecret = process.env.JWT_SECRET;
const app = express();
app.use(express.json());
app.use("/api/v1/doctors", doctorRoutes);

const doctorId = "507f1f77bcf86cd799439011";
const availabilityId = "507f1f77bcf86cd799439012";
const userId = "507f1f77bcf86cd799439013";
let server;
let address;

function createQuery(result, error) {
  return {
    sort() {
      return this;
    },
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

function availabilityDocument(overrides = {}) {
  return {
    _id: availabilityId,
    doctorId,
    date: new Date("2026-12-01T00:00:00.000Z"),
    startTime: "09:00",
    endTime: "17:00",
    slotDuration: 30,
    breaks: [],
    status: "draft",
    createdAt: new Date("2026-11-01T00:00:00.000Z"),
    updatedAt: new Date("2026-11-01T00:00:00.000Z"),
    ...overrides,
  };
}

function configureModels({
  doctor = { _id: doctorId, verificationStatus: "approved" },
  existing = availabilityDocument(),
  list = [availabilityDocument()],
  createError,
  findError,
  updateError,
  deleteError,
  updateResult = availabilityDocument({ status: "published" }),
  bookedAppointments,
} = {}) {
  mockDoctor.findOne = () => createQuery(doctor);
  mockAvailability.find = () => createQuery(list, findError);
  mockAvailability.findOne = () =>
    createQuery(
      bookedAppointments
        ? { ...existing, bookedAppointments }
        : existing,
      findError,
    );
  mockAvailability.create = async (data) => {
    if (createError) {
      throw createError;
    }
    return { ...availabilityDocument(), ...data };
  };
  mockAvailability.findOneAndUpdate = () =>
    createQuery(updateResult, updateError);
  mockAvailability.deleteOne = async () => {
    if (deleteError) {
      throw deleteError;
    }
  };
  mockAppointment.exists = async () => Boolean(bookedAppointments);
}

function token(role = "doctor") {
  return jwt.sign({ id: `${role}-user`, role }, jwtSecret, {
    expiresIn: "1h",
  });
}

function request(path, method = "GET", body, authToken) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port: address.port,
        path,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
      },
      (response) => {
        let text = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          text += chunk;
        });
        response.on("end", () => {
          resolve({
            statusCode: response.statusCode,
            body: text ? JSON.parse(text) : null,
          });
        });
      },
    );
    request.on("error", reject);
    if (body !== undefined) {
      request.write(JSON.stringify(body));
    }
    request.end();
  });
}

function validBody(overrides = {}) {
  return {
    date: "2026-12-01",
    startTime: "09:00",
    endTime: "17:00",
    slotDuration: 30,
    breaks: [{ startTime: "12:00", endTime: "13:00" }],
    ...overrides,
  };
}

before(async () => {
  process.env.JWT_SECRET = jwtSecret;
  configureModels();
  server = await new Promise((resolve) => {
    const running = app.listen(0, "127.0.0.1", () => resolve(running));
  });
  address = server.address();
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  delete require.cache[require.resolve("../controllers/availabilityController")];
  delete require.cache[require.resolve("../routes/doctorRoutes")];
  if (originalDoctorModule) {
    require.cache[doctorModulePath] = originalDoctorModule;
  } else {
    delete require.cache[doctorModulePath];
  }
  if (originalAvailabilityModule) {
    require.cache[availabilityModulePath] = originalAvailabilityModule;
  } else {
    delete require.cache[availabilityModulePath];
  }
  if (originalUserModule) {
    require.cache[userModulePath] = originalUserModule;
  } else {
    delete require.cache[userModulePath];
  }
  if (originalAppointmentModule) {
    require.cache[appointmentModulePath] = originalAppointmentModule;
  } else {
    delete require.cache[appointmentModulePath];
  }
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

test("creates draft availability for an approved doctor", async () => {
  configureModels();
  const response = await request(
    "/api/v1/doctors/availability",
    "POST",
    validBody(),
    token(),
  );

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.availability.doctorId, doctorId);
  assert.equal(response.body.availability.status, "draft");
});

test("allows an unapproved doctor to create and view only private draft availability", async () => {
  configureModels({
    doctor: { _id: doctorId, verificationStatus: "pending" },
    list: [availabilityDocument({ status: "draft" })],
  });

  const createResponse = await request(
    "/api/v1/doctors/availability",
    "POST",
    validBody(),
    token(),
  );
  const listResponse = await request(
    "/api/v1/doctors/availability",
    "GET",
    undefined,
    token(),
  );

  assert.equal(createResponse.statusCode, 201);
  assert.equal(createResponse.body.availability.status, "draft");
  assert.equal(listResponse.statusCode, 200);
  assert.deepEqual(
    listResponse.body.availabilities.map((availability) => availability.status),
    ["draft"],
  );
});

test("allows only approved doctors to publish availability", async () => {
  configureModels({
    doctor: { _id: doctorId, verificationStatus: "pending" },
  });
  const response = await request(
    "/api/v1/doctors/availability",
    "POST",
    validBody({ status: "published" }),
    token(),
  );

  assert.equal(response.statusCode, 403);
});

test("prevents an unapproved doctor from publishing an existing draft", async () => {
  configureModels({
    doctor: { _id: doctorId, verificationStatus: "rejected" },
    existing: availabilityDocument({ status: "draft" }),
  });
  const response = await request(
    `/api/v1/doctors/availability/${availabilityId}`,
    "PATCH",
    { status: "published" },
    token(),
  );

  assert.equal(response.statusCode, 403);
});

test("rejects missing authentication and non-doctor roles", async () => {
  const missing = await request("/api/v1/doctors/availability", "GET");
  const patient = await request(
    "/api/v1/doctors/availability",
    "GET",
    undefined,
    token("patient"),
  );

  assert.equal(missing.statusCode, 401);
  assert.equal(patient.statusCode, 403);
});

test("validates invalid times, dates, slot duration and overlapping breaks", async () => {
  const response = await request(
    "/api/v1/doctors/availability",
    "POST",
    validBody({
      date: "2026-02-30",
      startTime: "17:00",
      endTime: "09:00",
      slotDuration: 4,
      breaks: [
        { startTime: "12:30", endTime: "13:30" },
        { startTime: "13:00", endTime: "14:00" },
      ],
    }),
    token(),
  );

  assert.equal(response.statusCode, 400);
});

test("rejects duplicate availability dates", async () => {
  const duplicateError = new Error("duplicate");
  duplicateError.code = 11000;
  configureModels({ createError: duplicateError });
  const response = await request(
    "/api/v1/doctors/availability",
    "POST",
    validBody(),
    token(),
  );

  assert.equal(response.statusCode, 409);
});

test("lists only the authenticated doctor's availability", async () => {
  configureModels();
  const response = await request(
    "/api/v1/doctors/availability",
    "GET",
    undefined,
    token(),
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.availabilities.length, 1);
  assert.equal(response.body.availabilities[0].doctorId, doctorId);
});

test("updates and deletes availability owned by the doctor", async () => {
  configureModels();
  const updateResponse = await request(
    `/api/v1/doctors/availability/${availabilityId}`,
    "PATCH",
    { status: "published" },
    token(),
  );
  const deleteResponse = await request(
    `/api/v1/doctors/availability/${availabilityId}`,
    "DELETE",
    undefined,
    token(),
  );

  assert.equal(updateResponse.statusCode, 200);
  assert.equal(deleteResponse.statusCode, 204);
});

test("does not allow access to another doctor's availability", async () => {
  configureModels({ existing: null });
  const response = await request(
    `/api/v1/doctors/availability/${availabilityId}`,
    "PATCH",
    { status: "draft" },
    token(),
  );

  assert.equal(response.statusCode, 404);
});

test("does not delete availability with booked appointments", async () => {
  configureModels({ bookedAppointments: ["appointment-id"] });
  const response = await request(
    `/api/v1/doctors/availability/${availabilityId}`,
    "DELETE",
    undefined,
    token(),
  );

  assert.equal(response.statusCode, 409);
});

test("returns database errors safely", async () => {
  configureModels({ findError: new Error("database failure") });
  const listResponse = await request(
    "/api/v1/doctors/availability",
    "GET",
    undefined,
    token(),
  );
  configureModels({ updateError: new Error("database failure") });
  const updateResponse = await request(
    `/api/v1/doctors/availability/${availabilityId}`,
    "PATCH",
    { status: "draft" },
    token(),
  );
  configureModels({ deleteError: new Error("database failure") });
  const deleteResponse = await request(
    `/api/v1/doctors/availability/${availabilityId}`,
    "DELETE",
    undefined,
    token(),
  );

  assert.equal(listResponse.statusCode, 500);
  assert.equal(updateResponse.statusCode, 500);
  assert.equal(deleteResponse.statusCode, 500);
});
