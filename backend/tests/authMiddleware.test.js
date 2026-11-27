const assert = require("node:assert/strict");
const { after, afterEach, before, test } = require("node:test");
const jwt = require("jsonwebtoken");

const restoreUserModel = require("./helpers/installUserModelMock");
const authMiddleware = require("../middleware/authMiddleware");
const testJwtSecret = "test-jwt-secret";
const originalJwtSecret = process.env.JWT_SECRET;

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

function createRequest(authorization) {
  return {
    get(headerName) {
      assert.equal(headerName, "Authorization");
      return authorization;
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

before(() => {
  process.env.JWT_SECRET = testJwtSecret;
});

afterEach(() => {
  process.env.JWT_SECRET = testJwtSecret;
});

after(() => {
  restoreUserModel();
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

test("returns 401 when the Authorization header is missing", () => {
  const req = createRequest(undefined);
  const res = createResponse();
  const next = createNext();

  authMiddleware(req, res, next);

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { message: "Unauthorized." });
  assert.equal(next.calls(), 0);
});

test("returns 401 when the Bearer header is malformed", () => {
  const req = createRequest("Basic credentials");
  const res = createResponse();
  const next = createNext();

  authMiddleware(req, res, next);

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { message: "Unauthorized." });
  assert.equal(next.calls(), 0);
});

test("returns 401 for an invalid token", () => {
  const req = createRequest("Bearer invalid-token");
  const res = createResponse();
  const next = createNext();

  authMiddleware(req, res, next);

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { message: "Unauthorized." });
  assert.equal(next.calls(), 0);
});

test("returns 401 for an expired token", () => {
  const expiredToken = jwt.sign(
    { id: "user-123", role: "patient" },
    testJwtSecret,
    { expiresIn: -1 },
  );
  const req = createRequest(`Bearer ${expiredToken}`);
  const res = createResponse();
  const next = createNext();

  authMiddleware(req, res, next);

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { message: "Unauthorized." });
  assert.equal(next.calls(), 0);
});

test("attaches the authenticated user for a valid token", async () => {
  const payload = { id: "user-123", role: "patient" };
  const token = jwt.sign(payload, testJwtSecret, { expiresIn: "1h" });
  const req = createRequest(`Bearer ${token}`);
  const res = createResponse();
  const next = createNext();

  await authMiddleware(req, res, next);

  assert.equal(res.statusCode, null);
  assert.deepEqual(req.user, {
    id: payload.id,
    role: payload.role,
  });
  assert.equal(next.calls(), 1);
});

test("returns 500 without internal details when JWT_SECRET is missing", () => {
  delete process.env.JWT_SECRET;
  const token = jwt.sign({ id: "user-123" }, testJwtSecret);
  const req = createRequest(`Bearer ${token}`);
  const res = createResponse();
  const next = createNext();

  authMiddleware(req, res, next);

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { message: "Unable to authenticate." });
  assert.equal(next.calls(), 0);
});
