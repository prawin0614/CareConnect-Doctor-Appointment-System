const assert = require("node:assert/strict");
const http = require("node:http");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

const controllerModulePath = require.resolve("../controllers/userController");
const userModulePath = require.resolve("../models/User");
const testJwtSecret = "user-profile-test-secret";
const originalJwtSecret = process.env.JWT_SECRET;
const originalUserModule = require.cache[userModulePath];
const mockUser = {};

require.cache[userModulePath] = {
  id: userModulePath,
  filename: userModulePath,
  loaded: true,
  exports: mockUser,
};

const userRoutes = require("../routes/userRoutes");
const app = express();
app.use("/api/v1/users", userRoutes);

let server;
let serverAddress;

function createUserQuery(user, error) {
  return {
    select(fields) {
      assert.ok(
        ["_id name email phone role isActive", "_id role isActive"].includes(
          fields,
        ),
      );
      return {
        lean: async () => {
          if (error) {
            throw error;
          }
          return user;
        },
      };
    },
  };
}

function configureUserLookup({ user = null, error } = {}) {
  mockUser.findById = (id) => {
    assert.equal(id, "user-123");
    return createUserQuery(user, error);
  };
}

function createToken(id = "user-123") {
  return jwt.sign({ id, role: "patient" }, testJwtSecret, {
    expiresIn: "1h",
  });
}

function requestProfile(token) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port: serverAddress.port,
        path: "/api/v1/users/me",
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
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
    request.end();
  });
}

before(async () => {
  process.env.JWT_SECRET = testJwtSecret;
  configureUserLookup();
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

  delete require.cache[controllerModulePath];
  if (originalUserModule) {
    require.cache[userModulePath] = originalUserModule;
  } else {
    delete require.cache[userModulePath];
  }

  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

test("retrieves the authenticated user's safe profile", async () => {
  configureUserLookup({
    user: {
      _id: "user-123",
      name: "Jane Doe",
      email: "jane@example.com",
      role: "patient",
      isActive: true,
      passwordHash: "must-not-be-returned",
    },
  });

  const response = await requestProfile(createToken());

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, {
    message: "User profile retrieved successfully.",
    user: {
      id: "user-123",
      name: "Jane Doe",
      email: "jane@example.com",
      role: "patient",
      isActive: true,
    },
  });
  const responseText = JSON.stringify(response.body);
  assert.equal(responseText.includes("passwordHash"), false);
  assert.equal(responseText.includes(testJwtSecret), false);
});

test("returns 401 without authentication", async () => {
  const response = await requestProfile();

  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.body, { message: "Unauthorized." });
});

test("returns 401 for invalid authentication", async () => {
  const response = await requestProfile("invalid-token");

  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.body, { message: "Unauthorized." });
});

test("returns 401 when the authenticated user does not exist", async () => {
  configureUserLookup({ user: null });

  const response = await requestProfile(createToken());

  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.body, { message: "Unauthorized." });
});
