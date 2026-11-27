const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const { z } = require("zod");
const User = require("../models/User");
const connectDB = require("../config/db");

const adminCredentialsSchema = z.object({
  email: z
    .string({ error: "ADMIN_EMAIL is required." })
    .trim()
    .email("ADMIN_EMAIL must be a valid email address.")
    .transform((value) => value.toLowerCase()),
  phone: z
    .string({ error: "ADMIN_PHONE is required." })
    .trim()
    .min(7, "ADMIN_PHONE must be at least 7 characters long.")
    .max(20, "ADMIN_PHONE must not exceed 20 characters.")
    .regex(/^[+]?[0-9\s().-]+$/, "ADMIN_PHONE is invalid."),
  password: z
    .string({ error: "ADMIN_PASSWORD is required." })
    .min(8, "ADMIN_PASSWORD must be at least 8 characters long."),
});

const ADMIN_PROVISIONING_ID = "singleton-admin";

async function provisionAdmin({
  env = process.env,
  UserModel = User,
  hashPassword = bcrypt.hash,
  connect = connectDB,
  disconnect = mongoose.disconnect,
  isConnected = () => mongoose.connection.readyState === 1,
  getProvisioningCollection = () =>
    mongoose.connection.collection("adminProvisioning"),
  createClaimToken = crypto.randomUUID,
} = {}) {
  const validationResult = adminCredentialsSchema.safeParse({
    email: env.ADMIN_EMAIL,
    phone: env.ADMIN_PHONE,
    password: env.ADMIN_PASSWORD,
  });

  if (!validationResult.success) {
    return {
      status: "invalid-config",
      message:
        "ADMIN_EMAIL, ADMIN_PHONE, and ADMIN_PASSWORD must be configured correctly.",
    };
  }

  const alreadyConnected = isConnected();
  let ownsConnection = !alreadyConnected;
  let provisioningCollection;
  let provisioningClaimed = false;
  let adminCreated = false;
  const claimToken = createClaimToken();

  try {
    try {
      if (!alreadyConnected) {
        await connect();
      } else {
        ownsConnection = false;
      }

      provisioningCollection = getProvisioningCollection();

      let claimResult;
      try {
        claimResult = await provisioningCollection.findOneAndUpdate(
          { _id: ADMIN_PROVISIONING_ID },
          {
            $setOnInsert: {
              state: "provisioning",
              createdAt: new Date(),
              claimToken,
            },
          },
          { upsert: true, returnDocument: "before" },
        );
      } catch (error) {
        if (error?.code === 11000) {
          return {
            status: "admin-exists",
            message: "Admin provisioning is already claimed. No changes were made.",
          };
        }
        throw error;
      }

      const existingClaim =
        claimResult && Object.hasOwn(claimResult, "value")
          ? claimResult.value
          : claimResult;
      if (existingClaim) {
        return {
          status: "admin-exists",
          message: "Admin provisioning is already claimed. No changes were made.",
        };
      }
      provisioningClaimed = true;

      const existingEmailUser = await UserModel.findOne({
        email: validationResult.data.email,
      })
        .select("_id role")
        .lean();

      if (existingEmailUser) {
        return {
          status: "email-exists",
          message:
            existingEmailUser.role === "admin"
              ? "An admin with this email already exists. No changes were made."
              : "This email already belongs to an existing account. No changes were made.",
        };
      }

      const existingAdmin = await UserModel.findOne({ role: "admin" })
        .select("_id")
        .lean();

      if (existingAdmin) {
        return {
          status: "admin-exists",
          message: "An admin account already exists. No changes were made.",
        };
      }

      const passwordHash = await hashPassword(
        validationResult.data.password,
        12,
      );

      try {
        await UserModel.create({
          name: "Administrator",
          email: validationResult.data.email,
          phone: validationResult.data.phone,
          passwordHash,
          role: "admin",
          isActive: true,
        });
      } catch (error) {
        if (error?.code === 11000) {
          return {
            status: "email-exists",
            message: "An account with this email already exists. No changes were made.",
          };
        }
        throw error;
      }
      adminCreated = true;

      return {
        status: "created",
        message: "Admin account created successfully.",
      };
    } catch (error) {
      return {
        status: "database-error",
        message: "Admin provisioning failed because the database is unavailable.",
      };
    }
  } finally {
    if (provisioningClaimed && !adminCreated) {
      try {
        await provisioningCollection.deleteOne({
          _id: ADMIN_PROVISIONING_ID,
          claimToken,
        });
      } catch (error) {
        // The provisioning result already remains generic; cleanup is best-effort.
      }
    }
    if (ownsConnection) {
      try {
        await disconnect();
      } catch (error) {
        // Do not expose database or connection details during cleanup.
      }
    }
  }
}

async function run() {
  require("dotenv").config();

  try {
    const result = await provisionAdmin();
    console.log(result.message);
    if (result.status === "invalid-config") {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error("Admin provisioning failed.");
    process.exitCode = 1;
  }
}

if (require.main === module) {
  run();
}

module.exports = {
  adminCredentialsSchema,
  provisionAdmin,
};
