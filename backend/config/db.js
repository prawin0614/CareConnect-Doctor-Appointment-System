const mongoose = require("mongoose");

function getMongoDatabaseName(uri) {
  try {
    const databaseName = new URL(uri).pathname.replace(/^\/+/, "");
    return databaseName || null;
  } catch {
    return null;
  }
}

function getDatabaseUri(env = process.env) {
  if (env.NODE_ENV === "test") {
    const testUri = env.TEST_MONGODB_URI;

    if (!testUri) {
      throw new Error(
        "TEST_MONGODB_URI is required when NODE_ENV=test",
      );
    }

    if (!env.MONGODB_URI) {
      throw new Error(
        "MONGODB_URI is required to protect the primary database in test mode",
      );
    }

    if (testUri === env.MONGODB_URI) {
      throw new Error(
        "TEST_MONGODB_URI must not equal MONGODB_URI",
      );
    }

    if (!env.TEST_DATABASE_NAME) {
      throw new Error(
        "TEST_DATABASE_NAME is required when NODE_ENV=test",
      );
    }

    const testDatabaseName = getMongoDatabaseName(testUri);
    if (testDatabaseName !== env.TEST_DATABASE_NAME) {
      throw new Error(
        "TEST_MONGODB_URI must use TEST_DATABASE_NAME",
      );
    }

    if (testDatabaseName === getMongoDatabaseName(env.MONGODB_URI)) {
      throw new Error(
        "TEST_MONGODB_URI must not use the primary database",
      );
    }

    return testUri;
  }

  if (!env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing from .env");
  }

  return env.MONGODB_URI;
}

async function connectDB() {
  const uri = getDatabaseUri();

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log("MongoDB connected through Mongoose");
}

module.exports = connectDB;
module.exports.getDatabaseUri = getDatabaseUri;
