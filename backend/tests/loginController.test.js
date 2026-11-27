const assert = require("node:assert/strict");
const { after, afterEach, beforeEach, test } = require("node:test");
const jwt = require("jsonwebtoken");

const bcryptModulePath = require.resolve("bcryptjs");
const controllerModulePath = require.resolve("../controllers/loginController");
const userModulePath = require.resolve("../models/User");
const testJwtSecret = "test-jwt-secret";
const originalJwtSecret = process.env.JWT_SECRET;
process.env.JWT_SECRET = testJwtSecret;

const originalBcryptModule = require.cache[bcryptModulePath];
const originalUserModule = require.cache[userModulePath];
const mockBcrypt = {
  compare: async () => {
    throw new Error("bcrypt.compare mock was not configured");
  },
};
const mockUser = {};

require.cache[bcryptModulePath] = {
  id: bcryptModulePath,
  filename: bcryptModulePath,
  loaded: true,
  exports: mockBcrypt,
};
require.cache[userModulePath] = {
  id: userModulePath,
  filename: userModulePath,
  loaded: true,
  exports: mockUser,
};

const { login } = require("../controllers/loginController");

let findOneCalls;
let compareCalls;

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

function configureLogin({
  user = null,
  findOneError,
  compareError,
  passwordMatches = true,
} = {}) {
  mockUser.findOne = (query) => {
    findOneCalls.push(query);

    return {
      lean: async () => {
        if (findOneError) {
          throw findOneError;
        }
        return user;
      },
    };
  };
  mockBcrypt.compare = async (password, passwordHash) => {
    compareCalls.push({ password, passwordHash });
    if (compareError) {
      throw compareError;
    }
    return passwordMatches;
  };
}

function validBody() {
  return {
    email: "  JANE@Example.com ",
    password: "correct-password",
  };
}

function activeUser() {
  return {
    _id: "user-123",
    name: "Jane Doe",
    email: "jane@example.com",
    role: "patient",
    passwordHash: "stored-password-hash",
    isActive: true,
  };
}

beforeEach(() => {
  findOneCalls = [];
  compareCalls = [];
  configureLogin({ user: activeUser() });
});

afterEach(() => {
  process.env.JWT_SECRET = testJwtSecret;
  delete mockUser.findOne;
  mockBcrypt.compare = async () => {
    throw new Error("bcrypt.compare mock was not configured");
  };
});

after(() => {
  delete require.cache[controllerModulePath];

  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }

  if (originalBcryptModule) {
    require.cache[bcryptModulePath] = originalBcryptModule;
  } else {
    delete require.cache[bcryptModulePath];
  }

  if (originalUserModule) {
    require.cache[userModulePath] = originalUserModule;
  } else {
    delete require.cache[userModulePath];
  }
});

test("logs in an active user and returns safe user details", async () => {
  const res = createResponse();

  await login({ body: validBody() }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(typeof res.body.token, "string");
  assert.deepEqual(res.body.user, {
    id: "user-123",
    name: "Jane Doe",
    email: "jane@example.com",
    role: "patient",
  });
  const tokenPayload = jwt.verify(res.body.token, testJwtSecret);
  assert.equal(tokenPayload.id, "user-123");
  assert.equal(tokenPayload.role, "patient");
  assert.equal(tokenPayload.exp - tokenPayload.iat, 60 * 60);
  assert.equal(Object.hasOwn(res.body.user, "password"), false);
  assert.equal(Object.hasOwn(res.body.user, "passwordHash"), false);
  assert.equal(Object.hasOwn(tokenPayload, "password"), false);
  assert.equal(Object.hasOwn(tokenPayload, "passwordHash"), false);
  assert.equal(JSON.stringify(res.body).includes(validBody().password), false);
  assert.deepEqual(findOneCalls, [{ email: "jane@example.com" }]);
  assert.deepEqual(compareCalls, [
    {
      password: "correct-password",
      passwordHash: "stored-password-hash",
    },
  ]);
});

test("returns 400 for invalid login input without database or bcrypt calls", async () => {
  const res = createResponse();

  await login({ body: { email: "not-an-email", password: "" } }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(findOneCalls.length, 0);
  assert.equal(compareCalls.length, 0);
});

test("returns 401 when the user does not exist", async () => {
  configureLogin({ user: null });
  const res = createResponse();

  await login({ body: validBody() }, res);

  assert.equal(res.statusCode, 401);
  assert.equal(compareCalls.length, 0);
});

test("returns 403 for an inactive user without comparing the password", async () => {
  configureLogin({ user: { ...activeUser(), isActive: false } });
  const res = createResponse();

  await login({ body: validBody() }, res);

  assert.equal(res.statusCode, 403);
  assert.equal(compareCalls.length, 0);
});

test("returns 401 for an incorrect password", async () => {
  configureLogin({ user: activeUser(), passwordMatches: false });
  const res = createResponse();

  await login({ body: validBody() }, res);

  assert.equal(res.statusCode, 401);
  assert.equal(compareCalls.length, 1);
  assert.equal(JSON.stringify(res.body).includes(activeUser().passwordHash), false);
});

test("returns 500 with no internal error details when lookup fails", async () => {
  configureLogin({ findOneError: new Error("database credentials and query details") });
  const res = createResponse();

  await login({ body: validBody() }, res);

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { message: "Unable to log in." });
  assert.equal(JSON.stringify(res.body).includes("database credentials"), false);
  assert.equal(compareCalls.length, 0);
});

test("returns 500 with no internal error details when password comparison fails", async () => {
  configureLogin({
    user: activeUser(),
    compareError: new Error("internal comparison details"),
  });
  const res = createResponse();

  await login({ body: validBody() }, res);

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { message: "Unable to log in." });
  assert.equal(JSON.stringify(res.body).includes("internal comparison details"), false);
  assert.equal(JSON.stringify(res.body).includes(validBody().password), false);
  assert.equal(compareCalls.length, 1);
});

test("returns 500 with no internal error details when JWT secret is missing", async () => {
  delete process.env.JWT_SECRET;
  const res = createResponse();

  await login({ body: validBody() }, res);

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { message: "Unable to log in." });
  assert.equal(JSON.stringify(res.body).includes(testJwtSecret), false);
});
