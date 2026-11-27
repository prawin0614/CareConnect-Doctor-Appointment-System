const assert = require("node:assert/strict");
const http = require("node:http");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const restoreUserModel = require("./helpers/installUserModelMock");
const roleTestRoutes = require("../routes/roleTestRoutes");

const testJwtSecret = "role-test-jwt-secret";
const originalJwtSecret = process.env.JWT_SECRET;
const app = express();
app.use(roleTestRoutes);

let server;
let serverAddress;

function createToken(role) {
  return jwt.sign({ id: `${role}-123`, role }, testJwtSecret, {
    expiresIn: "1h",
  });
}

function requestRoleArea(path, token) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port: serverAddress.port,
        path,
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

const roleAreas = [
  ["patient", "/patient-area"],
  ["doctor", "/doctor-area"],
  ["admin", "/admin-area"],
];

for (const [role, path] of roleAreas) {
  test(`${role} can access its own role area`, async () => {
    const response = await requestRoleArea(path, createToken(role));

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, {
      message: `${role[0].toUpperCase()}${role.slice(1)} area access granted.`,
      user: {
        id: `${role}-123`,
        role,
      },
    });
  });
}

for (const [role, path] of roleAreas) {
  for (const [otherRole] of roleAreas) {
    if (role === otherRole) {
      continue;
    }

    test(`${role} cannot access the ${otherRole} role area`, async () => {
      const response = await requestRoleArea(path, createToken(otherRole));

      assert.equal(response.statusCode, 403);
      assert.deepEqual(response.body, { message: "Forbidden." });
    });
  }
}

for (const [, path] of roleAreas) {
  test(`rejects unauthenticated access to ${path}`, async () => {
    const response = await requestRoleArea(path);

    assert.equal(response.statusCode, 401);
    assert.deepEqual(response.body, { message: "Unauthorized." });
  });
}

test("rejects an invalid token", async () => {
  const response = await requestRoleArea("/patient-area", "invalid-token");

  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.body, { message: "Unauthorized." });
});
