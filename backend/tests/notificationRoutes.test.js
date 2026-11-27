const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const http = require("node:http");
const jwt = require("jsonwebtoken");
const restoreUserModel = require("./helpers/installUserModelMock");

const controllerPath = require.resolve("../controllers/notificationController");
const routePath = require.resolve("../routes/notificationRoutes");
const originalController = require.cache[controllerPath];
const originalRoute = require.cache[routePath];
require.cache[controllerPath] = {
  id: controllerPath,
  filename: controllerPath,
  loaded: true,
  exports: {
    listNotifications: (req, res) =>
      res.status(200).json({ patientId: req.user.id }),
  },
};

const router = require("../routes/notificationRoutes");
const app = express();
app.use("/api/v1/notifications", router);
const secret = "notification-route-test-secret";
let server;
let address;

function request(path, token) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: address.port,
        path,
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => {
          body += chunk;
        });
        res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
      },
    );
    req.on("error", reject);
    req.end();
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
  restoreUserModel();
  delete require.cache[routePath];
  if (originalController) {
    require.cache[controllerPath] = originalController;
  } else {
    delete require.cache[controllerPath];
  }
  if (originalRoute) {
    require.cache[routePath] = originalRoute;
  }
});

test("requires authentication and patient ownership role", async () => {
  assert.equal((await request("/api/v1/notifications")).status, 401);
  const doctorToken = jwt.sign({ id: "doctor-1", role: "doctor" }, secret);
  assert.equal((await request("/api/v1/notifications", doctorToken)).status, 403);
  const patientToken = jwt.sign({ id: "patient-1", role: "patient" }, secret);
  const result = await request("/api/v1/notifications", patientToken);
  assert.equal(result.status, 200);
  assert.equal(result.body.patientId, "patient-1");
});
