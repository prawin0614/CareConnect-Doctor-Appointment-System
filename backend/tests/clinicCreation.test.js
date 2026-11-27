const assert = require("node:assert/strict");
const http = require("node:http");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

const clinicModulePath = require.resolve("../models/Clinic");
const userModulePath = require.resolve("../models/User");
const auditServicePath = require.resolve("../services/adminAuditService");
const originalClinicModule = require.cache[clinicModulePath];
const originalUserModule = require.cache[userModulePath];
const originalAuditService = require.cache[auditServicePath];
const mockClinic = {};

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

const clinicRoutes = require("../routes/clinicRoutes");
const testJwtSecret = "clinic-creation-test-secret";
const originalJwtSecret = process.env.JWT_SECRET;
const app = express();
app.use(express.json());
app.use("/api/v1/clinics", clinicRoutes);

let server;
let serverAddress;

function validBody() {
  return {
    name: " Downtown Medical Center ",
    address: " 12 Main Street ",
    city: " Chennai ",
    postalCode: " 600001 ",
    latitude: 13.0827,
    longitude: 80.2707,
    openingHours: {
      monday: { open: "09:00", close: "17:00" },
    },
  };
}

function createToken(role) {
  return jwt.sign({ id: `${role}-123`, role }, testJwtSecret, {
    expiresIn: "1h",
  });
}

function requestClinic(body, token) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port: serverAddress.port,
        path: "/api/v1/clinics",
        method: "POST",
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
  mockClinic.create = async (data) => ({
    _id: "507f1f77bcf86cd799439011",
    ...data,
    createdAt: "2026-11-01T00:00:00.000Z",
  });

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

  delete require.cache[require.resolve("../controllers/clinicController")];
  if (originalClinicModule) {
    require.cache[clinicModulePath] = originalClinicModule;
  } else {
    delete require.cache[clinicModulePath];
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

test("creates a clinic for an authenticated admin", async () => {
  const response = await requestClinic(validBody(), createToken("admin"));

  assert.equal(response.statusCode, 201);
  assert.deepEqual(response.body, {
    message: "Clinic created successfully.",
    clinic: {
      id: "507f1f77bcf86cd799439011",
      name: "Downtown Medical Center",
      address: "12 Main Street",
      city: "Chennai",
      postalCode: "600001",
      latitude: 13.0827,
      longitude: 80.2707,
      openingHours: {
        monday: { open: "09:00", close: "17:00" },
      },
      createdAt: "2026-11-01T00:00:00.000Z",
    },
  });
});

test("rejects clinic creation without authorization", async () => {
  const response = await requestClinic(validBody());

  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.body, { message: "Unauthorized." });
});

test("rejects clinic creation for non-admin users", async () => {
  const response = await requestClinic(validBody(), createToken("doctor"));

  assert.equal(response.statusCode, 403);
  assert.deepEqual(response.body, { message: "Forbidden." });
});

test("returns 400 for missing required fields and invalid input", async () => {
  const response = await requestClinic(
    {
      ...validBody(),
      name: "",
      address: undefined,
      latitude: 91,
    },
    createToken("admin"),
  );

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, "Clinic data is invalid.");
});

test("returns 400 for invalid coordinates", async () => {
  const response = await requestClinic(
    {
      ...validBody(),
      latitude: -90.1,
      longitude: 180.1,
    },
    createToken("admin"),
  );

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, "Clinic data is invalid.");
});

test("returns 400 for invalid opening hours", async () => {
  const response = await requestClinic(
    {
      ...validBody(),
      openingHours: {
        monday: { open: "9:00", close: "25:00" },
      },
    },
    createToken("admin"),
  );

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, "Clinic data is invalid.");
});
