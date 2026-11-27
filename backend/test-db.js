require("dotenv").config();
const { MongoClient } = require("mongodb");

async function testConnection() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is missing from .env");
  }

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  try {
    await client.connect();
    console.log("Connected to MongoDB successfully!");

    const result = await client
      .db("admin")
      .command({ ping: 1 });

    console.log("Ping result:", result);
  } finally {
    await client.close();
  }
}

testConnection().catch((error) => {
  console.error(
    "MongoDB connection verification failed:",
    error.code || error.name || "unknown error",
  );
  process.exitCode = 1;
});