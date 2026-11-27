const { getDatabaseUri } = require("./db");

function validateApiTestEnvironment(env = process.env) {
  if (env.NODE_ENV !== "test") {
    throw new Error("NODE_ENV=test is required for API tests");
  }

  const uri = getDatabaseUri(env);
  if (!env.TEST_DATABASE_NAME) {
    throw new Error("TEST_DATABASE_NAME is required for API tests");
  }

  return {
    databaseUri: uri,
    databaseName: env.TEST_DATABASE_NAME,
  };
}

module.exports = { validateApiTestEnvironment };
