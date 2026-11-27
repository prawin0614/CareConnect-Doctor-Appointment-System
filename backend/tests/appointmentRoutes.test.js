const assert = require("node:assert/strict");
const http = require("node:http");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

const controllerPath = require.resolve("../controllers/appointmentController");
const routePath = require.resolve("../routes/appointmentRoutes");
const userPath = require.resolve("../models/User");
const originalController = require.cache[controllerPath];
const originalRoute = require.cache[routePath];
const originalUser = require.cache[userPath];
const mockUser = {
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
};
let calls = 0;
let historyCalls = 0;
let detailCalls = 0;

require.cache[controllerPath] = {
  id: controllerPath,
  filename: controllerPath,
  loaded: true,
  exports: {
    createAppointment: (req, res) => {
      calls += 1;
      return res.status(201).json({
        appointment: { patientId: req.user.id },
      });
    },
    cancelAppointment: (req, res) => {
      calls += 1;
      return res.status(200).json({ status: "CANCELLED" });
    },
    rescheduleAppointment: (req, res) => {
      calls += 1;
      return res.status(200).json({ status: "RESCHEDULED" });
    },
    listAppointments: (req, res) => {
      historyCalls += 1;
      return res.status(200).json({ role: req.user.role });
    },
    getAppointmentDetails: (req, res) => {
      detailCalls += 1;
      return res.status(200).json({ appointmentId: req.params.appointmentId });
    },
    updateDoctorAppointmentStatus: (req, res) => {
      calls += 1;
      return res.status(200).json({ status: "CONFIRMED" });
    },
  },
};
require.cache[userPath] = {
  id: userPath,
  filename: userPath,
  loaded: true,
  exports: mockUser,
};

const appointmentRoutes = require("../routes/appointmentRoutes");
const app = express();
app.use(express.json());
app.use("/api/v1/appointments", appointmentRoutes);

const secret = "appointment-route-test-secret";
const originalSecret = process.env.JWT_SECRET;
let server;
let address;

function request(path, method, token) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: address.port,
        path,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          body += chunk;
        });
        res.on("end", () => {
          resolve({ status: res.statusCode, body: JSON.parse(body) });
        });
      },
    );
    req.on("error", reject);
    req.end(method === "POST" ? "{}" : undefined);
  });
}

before(async () => {
  process.env.JWT_SECRET = secret;
  server = await new Promise((resolve) => {
    const runningServer = app.listen(0, "127.0.0.1", () => resolve(runningServer));
  });
  address = server.address();
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  calls = 0;
  if (originalSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalSecret;
  }
  delete require.cache[routePath];
  if (originalController) {
    require.cache[controllerPath] = originalController;
  } else {
    delete require.cache[controllerPath];
  }
  if (originalUser) {
    require.cache[userPath] = originalUser;
  } else {
    delete require.cache[userPath];
  }
});

test("requires authentication and a patient role for booking", async () => {
  const missing = await request("/api/v1/appointments", "POST");
  assert.equal(missing.status, 401);

  const invalid = await request("/api/v1/appointments", "POST", "invalid-token");
  assert.equal(invalid.status, 401);

  const doctorToken = jwt.sign({ id: "doctor-user", role: "doctor" }, secret);
  const doctor = await request("/api/v1/appointments", "POST", doctorToken);
  assert.equal(doctor.status, 403);

  const patientToken = jwt.sign({ id: "patient-user", role: "patient" }, secret);
  const patient = await request("/api/v1/appointments", "POST", patientToken);
  assert.equal(patient.status, 201);
  assert.equal(patient.body.appointment.patientId, "patient-user");
  assert.equal(calls, 1);
});

test("protects history and detail routes with authentication", async () => {
  const missingHistory = await request("/api/v1/appointments", "GET");
  const missingDetail = await request(
    "/api/v1/appointments/507f1f77bcf86cd799439011",
    "GET",
  );
  assert.equal(missingHistory.status, 401);
  assert.equal(missingDetail.status, 401);
  assert.equal(historyCalls, 0);
  assert.equal(detailCalls, 0);
});

test("routes authenticated patient, doctor and admin history requests", async () => {
  const patientToken = jwt.sign({ id: "patient-user", role: "patient" }, secret);
  const doctorToken = jwt.sign({ id: "doctor-user", role: "doctor" }, secret);
  const adminToken = jwt.sign({ id: "admin-user", role: "admin" }, secret);

  const patient = await request("/api/v1/appointments", "GET", patientToken);
  const doctor = await request("/api/v1/appointments", "GET", doctorToken);
  const admin = await request("/api/v1/appointments", "GET", adminToken);
  const detail = await request(
    "/api/v1/appointments/507f1f77bcf86cd799439011",
    "GET",
    patientToken,
  );

  assert.equal(patient.status, 200);
  assert.equal(doctor.status, 200);
  assert.equal(admin.status, 200);
  assert.equal(detail.status, 200);
  assert.equal(historyCalls, 3);
  assert.equal(detailCalls, 1);
});

test("rejects unsupported roles before invoking history controllers", async () => {
  const nurseToken = jwt.sign({ id: "nurse-user", role: "nurse" }, secret);

  const history = await request("/api/v1/appointments", "GET", nurseToken);
  const detail = await request(
    "/api/v1/appointments/507f1f77bcf86cd799439011",
    "GET",
    nurseToken,
  );

  assert.equal(history.status, 403);
  assert.equal(detail.status, 403);
  assert.equal(historyCalls, 3);
  assert.equal(detailCalls, 1);
});

test("requires authentication and an allowed role for cancellation", async () => {
  const missing = await request(
    "/api/v1/appointments/507f1f77bcf86cd799439011/cancel",
    "PATCH",
  );
  assert.equal(missing.status, 401);

  const nurseToken = jwt.sign({ id: "nurse-user", role: "nurse" }, secret);
  const rejected = await request(
    "/api/v1/appointments/507f1f77bcf86cd799439011/cancel",
    "PATCH",
    nurseToken,
  );
  assert.equal(rejected.status, 403);
});

test("allows patient, doctor and admin cancellation routes", async () => {
  const patientToken = jwt.sign({ id: "patient-user", role: "patient" }, secret);
  const doctorToken = jwt.sign({ id: "doctor-user", role: "doctor" }, secret);
  const adminToken = jwt.sign({ id: "admin-user", role: "admin" }, secret);

  for (const token of [patientToken, doctorToken, adminToken]) {
    const result = await request(
      "/api/v1/appointments/507f1f77bcf86cd799439011/cancel",
      "PATCH",
      token,
    );
    assert.equal(result.status, 200);
  }
  assert.equal(calls, 4);
});

test("requires a patient role for rescheduling", async () => {
  const doctorToken = jwt.sign({ id: "doctor-user", role: "doctor" }, secret);
  const adminToken = jwt.sign({ id: "admin-user", role: "admin" }, secret);
  const patientToken = jwt.sign({ id: "patient-user", role: "patient" }, secret);
  const path = "/api/v1/appointments/507f1f77bcf86cd799439011/reschedule";

  assert.equal((await request(path, "PATCH")).status, 401);
  assert.equal((await request(path, "PATCH", doctorToken)).status, 403);
  assert.equal((await request(path, "PATCH", adminToken)).status, 403);
  assert.equal((await request(path, "PATCH", patientToken)).status, 200);
});
