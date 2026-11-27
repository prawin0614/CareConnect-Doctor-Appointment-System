const assert = require("node:assert/strict");
const { test } = require("node:test");
const { validateApiTestEnvironment } = require("../config/apiTest");

const safeUri = "mongodb://127.0.0.1:27017/careconnect_api_test";

function validEnvironment(overrides = {}) {
  return {
    NODE_ENV: "test",
    TEST_MONGODB_URI: safeUri,
    TEST_DATABASE_NAME: "careconnect_api_test",
    MONGODB_URI: "mongodb://127.0.0.1:27017/careconnect",
    ...overrides,
  };
}

test("requires test mode for API startup", () => {
  assert.throws(
    () => validateApiTestEnvironment(validEnvironment({ NODE_ENV: "development" })),
    /NODE_ENV=test is required/,
  );
});

test("requires an explicit test URI", () => {
  assert.throws(
    () =>
      validateApiTestEnvironment(
        validEnvironment({ TEST_MONGODB_URI: undefined }),
      ),
    /TEST_MONGODB_URI is required/,
  );
});

test("requires an explicit test database name", () => {
  assert.throws(
    () =>
      validateApiTestEnvironment(
        validEnvironment({ TEST_DATABASE_NAME: undefined }),
      ),
    /TEST_DATABASE_NAME is required/,
  );
});

test("requires the URI database name to match the test database name", () => {
  assert.throws(
    () =>
      validateApiTestEnvironment(
        validEnvironment({ TEST_DATABASE_NAME: "different_test_database" }),
      ),
    /TEST_MONGODB_URI must use TEST_DATABASE_NAME/,
  );
});

test("rejects the primary database as the test database", () => {
  assert.throws(
    () =>
      validateApiTestEnvironment({
        ...validEnvironment({
          TEST_MONGODB_URI: "mongodb://localhost:27017/careconnect",
          TEST_DATABASE_NAME: "careconnect",
        }),
      }),
    /TEST_MONGODB_URI must not use the primary database/,
  );
});

test("accepts an isolated local test configuration", () => {
  assert.deepEqual(validateApiTestEnvironment(validEnvironment()), {
    databaseUri: safeUri,
    databaseName: "careconnect_api_test",
  });
});
