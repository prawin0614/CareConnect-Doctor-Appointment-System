const assert = require("node:assert/strict");
const { after, test } = require("node:test");

const servicePath = require.resolve("../services/notificationService");
const originalService = require.cache[servicePath];
let capturedPatientId;
require.cache[servicePath] = {
  id: servicePath,
  filename: servicePath,
  loaded: true,
  exports: {
    listPatientNotifications: async (patientId) => {
      capturedPatientId = patientId;
      return { notifications: [], total: 0 };
    },
  },
};

const { listNotifications } = require("../controllers/notificationController");

function response() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

after(() => {
  delete require.cache[require.resolve("../controllers/notificationController")];
  if (originalService) {
    require.cache[servicePath] = originalService;
  } else {
    delete require.cache[servicePath];
  }
});

test("lists only notifications for the authenticated patient", async () => {
  const res = response();
  await listNotifications(
    { user: { id: "patient-1", role: "patient" }, query: {} },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(capturedPatientId, "patient-1");
});

test("rejects invalid notification queries", async () => {
  const res = response();
  await listNotifications(
    { user: { id: "patient-1", role: "patient" }, query: { limit: "101" } },
    res,
  );
  assert.equal(res.statusCode, 400);
});
