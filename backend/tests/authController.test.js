const assert = require("node:assert/strict");
const { after, afterEach, beforeEach, test } = require("node:test");

const bcryptModulePath = require.resolve("bcryptjs");
const controllerModulePath = require.resolve("../controllers/authController");
const userModulePath = require.resolve("../models/User");

const originalBcryptModule = require.cache[bcryptModulePath];
const originalUserModule = require.cache[userModulePath];
const mockBcrypt = {
  hash: async () => {
    throw new Error("bcrypt.hash mock was not configured");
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

const { register } = require("../controllers/authController");

let findOneCalls;
let createCalls;
let hashCalls;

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

function requestWith(body) {
  return { body };
}

function configureRegistration({ existingUser = null, findOneError, createdUser } = {}) {
  mockUser.findOne = (query) => {
    findOneCalls.push(query);

    return {
      select() {
        return {
          lean: async () => {
            if (findOneError) {
              throw findOneError;
            }
            return existingUser;
          },
        };
      },
    };
  };
  mockUser.create = async (data) => {
    createCalls.push(data);
    return createdUser;
  };
  mockBcrypt.hash = async (password, cost) => {
    hashCalls.push({ password, cost });
    return "fake-password-hash";
  };
}

function validBody() {
  return {
    name: "Jane Doe",
    phone: "+919876543210",
    email: "Jane@Example.com",
    password: "correct-horse-battery-staple",
    role: "patient",
  };
}

beforeEach(() => {
  findOneCalls = [];
  createCalls = [];
  hashCalls = [];
  configureRegistration({
    createdUser: {
      _id: "user-123",
      name: "Jane Doe",
      phone: "+919876543210",
      email: "jane@example.com",
      role: "patient",
      passwordHash: "fake-password-hash",
      isActive: true,
      createdAt: "2026-10-30T00:00:00.000Z",
    },
  });
});

afterEach(() => {
  delete mockUser.findOne;
  delete mockUser.create;
  mockBcrypt.hash = async () => {
    throw new Error("bcrypt.hash mock was not configured");
  };
});

after(() => {
  delete require.cache[controllerModulePath];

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

test("registers a valid user and returns only safe user fields", async () => {
  const res = createResponse();

  await register(requestWith(validBody()), res);

  assert.equal(res.statusCode, 201);
  assert.deepEqual(res.body, {
    message: "User registered successfully.",
    user: {
      id: "user-123",
      name: "Jane Doe",
      phone: "+919876543210",
      email: "jane@example.com",
      role: "patient",
      createdAt: "2026-10-30T00:00:00.000Z",
    },
  });
  assert.equal(Object.hasOwn(res.body.user, "password"), false);
  assert.equal(Object.hasOwn(res.body.user, "passwordHash"), false);
  assert.deepEqual(createCalls, [
    {
      name: "Jane Doe",
      phone: "+919876543210",
      email: "jane@example.com",
      passwordHash: "fake-password-hash",
      role: "patient",
    },
  ]);
});

test("rejects an invalid email without calling database or bcrypt methods", async () => {
  const res = createResponse();

  await register(
    requestWith({ ...validBody(), email: "not-an-email" }),
    res,
  );

  assert.equal(res.statusCode, 400);
  assert.equal(findOneCalls.length, 0);
  assert.equal(hashCalls.length, 0);
  assert.equal(createCalls.length, 0);
});

test("rejects a short password without calling database or bcrypt methods", async () => {
  const res = createResponse();

  await register(
    requestWith({ ...validBody(), password: "short" }),
    res,
  );

  assert.equal(res.statusCode, 400);
  assert.equal(findOneCalls.length, 0);
  assert.equal(hashCalls.length, 0);
  assert.equal(createCalls.length, 0);
});

test("rejects registration without a phone number", async () => {
  const res = createResponse();
  const body = validBody();
  delete body.phone;

  await register(requestWith(body), res);

  assert.equal(res.statusCode, 400);
  assert.equal(findOneCalls.length, 0);
  assert.equal(hashCalls.length, 0);
  assert.equal(createCalls.length, 0);
});

test("rejects a duplicate email without hashing or creating a user", async () => {
  configureRegistration({
    existingUser: { _id: "existing-user" },
  });
  const res = createResponse();

  await register(requestWith(validBody()), res);

  assert.equal(res.statusCode, 409);
  assert.equal(findOneCalls.length, 1);
  assert.equal(hashCalls.length, 0);
  assert.equal(createCalls.length, 0);
});

test("returns a generic server error when the database lookup fails", async () => {
  configureRegistration({
    findOneError: new Error("internal database details"),
  });
  const res = createResponse();

  await register(requestWith(validBody()), res);

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, {
    message: "Unable to register user.",
  });
  assert.equal(JSON.stringify(res.body).includes("internal database details"), false);
  assert.equal(JSON.stringify(res.body).includes(validBody().password), false);
  assert.equal(hashCalls.length, 0);
  assert.equal(createCalls.length, 0);
});

test("hashes the submitted password with cost factor 12", async () => {
  const res = createResponse();
  const body = validBody();

  await register(requestWith(body), res);

  assert.deepEqual(hashCalls, [
    {
      password: body.password,
      cost: 12,
    },
  ]);
  assert.equal(JSON.stringify(res.body).includes(body.password), false);
});
