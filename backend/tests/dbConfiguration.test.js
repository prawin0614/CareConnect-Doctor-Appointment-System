const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const mongoose = require("mongoose");
const connectDB = require("../config/db");

const originalEnv = {
  NODE_ENV: process.env.NODE_ENV,
  TEST_MONGODB_URI: process.env.TEST_MONGODB_URI,
  TEST_DATABASE_NAME: process.env.TEST_DATABASE_NAME,
  MONGODB_URI: process.env.MONGODB_URI,
};
const originalConnect = mongoose.connect;

afterEach(() => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  mongoose.connect = originalConnect;
});

test("requires an explicit test database URI in test mode", async () => {
  process.env.NODE_ENV = "test";
  delete process.env.TEST_MONGODB_URI;
  process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect";

  await assert.rejects(
    () => connectDB(),
    /TEST_MONGODB_URI is required when NODE_ENV=test/,
  );
});

test("does not fall back to MONGODB_URI in test mode", async () => {
  process.env.NODE_ENV = "test";
  delete process.env.TEST_MONGODB_URI;
  process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect";

  let connectCalls = 0;
  mongoose.connect = async () => {
    connectCalls += 1;
  };

  await assert.rejects(() => connectDB());
  assert.equal(connectCalls, 0);
});

test("requires the primary URI in test mode", async () => {
  process.env.NODE_ENV = "test";
  delete process.env.MONGODB_URI;
  process.env.TEST_MONGODB_URI =
    "mongodb://127.0.0.1:27017/careconnect_test";
  process.env.TEST_DATABASE_NAME = "careconnect_test";

  await assert.rejects(() => connectDB(), /MONGODB_URI is required/);
});

test("rejects a test URI equal to the primary URI", async () => {
  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect";
  process.env.TEST_MONGODB_URI = process.env.MONGODB_URI;

  await assert.rejects(
    () => connectDB(),
    /TEST_MONGODB_URI must not equal MONGODB_URI/,
  );
});

test("rejects a test URI that points at the primary database", async () => {
  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect";
  process.env.TEST_MONGODB_URI =
    "mongodb://localhost:27017/careconnect";
  process.env.TEST_DATABASE_NAME = "careconnect";

  await assert.rejects(
    () => connectDB(),
    /TEST_MONGODB_URI must not use the primary database/,
  );
});

test("uses the explicit local test URI in test mode", async () => {
  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect";
  process.env.TEST_MONGODB_URI =
    "mongodb://127.0.0.1:27017/careconnect_test";
  process.env.TEST_DATABASE_NAME = "careconnect_test";

  let connectedUri;
  mongoose.connect = async (uri, options) => {
    connectedUri = { uri, options };
  };

  await connectDB();

  assert.deepEqual(connectedUri, {
    uri: "mongodb://127.0.0.1:27017/careconnect_test",
    options: { serverSelectionTimeoutMS: 10000 },
  });
});

test("rejects a test URI whose database name does not match", async () => {
  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect";
  process.env.TEST_MONGODB_URI =
    "mongodb://127.0.0.1:27017/different_test_database";
  process.env.TEST_DATABASE_NAME = "careconnect_test";

  await assert.rejects(
    () => connectDB(),
    /TEST_MONGODB_URI must use TEST_DATABASE_NAME/,
  );
});

test("uses MONGODB_URI outside test mode", async () => {
  delete process.env.NODE_ENV;
  delete process.env.TEST_MONGODB_URI;
  process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect";

  let connectedUri;
  mongoose.connect = async (uri) => {
    connectedUri = uri;
  };

  await connectDB();

  assert.equal(connectedUri, "mongodb://127.0.0.1:27017/careconnect");
});
