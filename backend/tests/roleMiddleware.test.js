const assert = require("node:assert/strict");
const { test } = require("node:test");

const roleMiddleware = require("../middleware/roleMiddleware");

function createResponse() {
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

function createNext() {
  let calls = 0;
  const next = () => {
    calls += 1;
  };

  next.calls = () => calls;
  return next;
}

function runMiddleware(middleware, user) {
  const req = user === undefined ? {} : { user };
  const res = createResponse();
  const next = createNext();

  middleware(req, res, next);

  return { next, res };
}

test("returns 401 when no authenticated user is present", () => {
  const { next, res } = runMiddleware(roleMiddleware("patient"));

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { message: "Unauthorized." });
  assert.equal(next.calls(), 0);
});

test("allows a patient for a patient-only rule", () => {
  const { next, res } = runMiddleware(roleMiddleware("patient"), {
    id: "patient-123",
    role: "patient",
  });

  assert.equal(res.statusCode, null);
  assert.equal(next.calls(), 1);
});

test("allows a doctor for a doctor-only rule", () => {
  const { next, res } = runMiddleware(roleMiddleware("doctor"), {
    id: "doctor-123",
    role: "doctor",
  });

  assert.equal(res.statusCode, null);
  assert.equal(next.calls(), 1);
});

test("allows an admin for an admin-only rule", () => {
  const { next, res } = runMiddleware(roleMiddleware("admin"), {
    id: "admin-123",
    role: "admin",
  });

  assert.equal(res.statusCode, null);
  assert.equal(next.calls(), 1);
});

test("returns 403 when the authenticated role is not allowed", () => {
  const { next, res } = runMiddleware(roleMiddleware("admin"), {
    id: "patient-123",
    role: "patient",
  });

  assert.equal(res.statusCode, 403);
  assert.deepEqual(res.body, { message: "Forbidden." });
  assert.equal(next.calls(), 0);
});

test("allows any of multiple configured roles", () => {
  const { next, res } = runMiddleware(
    roleMiddleware("patient", "doctor"),
    { id: "doctor-123", role: "doctor" },
  );

  assert.equal(res.statusCode, null);
  assert.equal(next.calls(), 1);
});

test("returns 500 for an empty allowed-role configuration", () => {
  const { next, res } = runMiddleware(roleMiddleware(), {
    id: "patient-123",
    role: "patient",
  });

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { message: "Unable to authorize." });
  assert.equal(next.calls(), 0);
});

test("returns 500 for an invalid allowed-role configuration", () => {
  const { next, res } = runMiddleware(roleMiddleware(""), {
    id: "patient-123",
    role: "patient",
  });

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { message: "Unable to authorize." });
  assert.equal(next.calls(), 0);
});
