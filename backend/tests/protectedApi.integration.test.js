const assert = require("node:assert/strict");
const http = require("node:http");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const restoreUserModel = require("./helpers/installUserModelMock");
const protectedRoutes = require("../routes/protectedRoutes");

const testJwtSecret = "integration-test-jwt-secret";
const originalJwtSecret = process.env.JWT_SECRET;
const app = express();
app.use("/api/v1", protectedRoutes);

let server;
let serverAddress;

function requestProfile(token) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port: serverAddress.port,
        path: "/api/v1/profile",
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

  restoreUserModel();
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

test("rejects GET /api/v1/profile without an Authorization header", async () => {
  const response = await requestProfile();

  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.body, { message: "Unauthorized." });
});

test("rejects GET /api/v1/profile with an invalid Bearer token", async () => {
  const response = await requestProfile("invalid-token");

  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.body, { message: "Unauthorized." });
});

test("allows a valid JWT and returns its authenticated user details", async () => {
  const token = jwt.sign(
    {
      id: "integration-user-123",
      role: "doctor",
    },
    testJwtSecret,
    { expiresIn: "1h" },
  );

  const response = await requestProfile(token);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, {
    message: "Profile retrieved successfully.",
    user: {
      id: "integration-user-123",
      role: "doctor",
    },
  });

  const responseText = JSON.stringify(response.body);
  assert.equal(responseText.includes(testJwtSecret), false);
  assert.equal(responseText.includes("password"), false);
  assert.equal(responseText.includes("passwordHash"), false);
});

test("rejects GET /api/v1/profile with an expired JWT", async () => {
  const token = jwt.sign(
    {
      id: "integration-user-123",
      role: "doctor",
    },
    testJwtSecret,
    { expiresIn: -1 },
  );

  const response = await requestProfile(token);

  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.body, { message: "Unauthorized." });
});
