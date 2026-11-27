const assert = require("node:assert/strict");
const test = require("node:test");
const { provisionAdmin } = require("../scripts/createAdmin");

function createQuery(result) {
  return {
    select() {
      return this;
    },
    lean: async () => result,
  };
}

function createUserModel({ emailUser = null, adminUser = null } = {}) {
  const calls = { findOne: [], create: [] };

  return {
    calls,
    findOne(query) {
      calls.findOne.push(query);
      return createQuery(query.role === "admin" ? adminUser : emailUser);
    },
    async create(document) {
      calls.create.push(document);
      return document;
    },
  };
}

function createProvisioningCollection({
  existingClaim = null,
  returnShape = "wrapper",
  duplicateKey = false,
} = {}) {
  let marker = existingClaim;
  const calls = { claim: [], delete: [] };

  return {
    calls,
    getMarker: () => marker,
    async findOneAndUpdate(filter, update) {
      calls.claim.push({ filter, update });

      if (duplicateKey) {
        const error = new Error("duplicate key");
        error.code = 11000;
        throw error;
      }

      if (marker) {
        return returnShape === "wrapper" ? { value: marker } : marker;
      }

      marker = {
        _id: filter._id,
        ...update.$setOnInsert,
      };
      return returnShape === "wrapper" ? { value: null } : null;
    },
    async deleteOne(filter) {
      calls.delete.push(filter);
      if (marker?._id === filter._id && marker.claimToken === filter.claimToken) {
        marker = null;
      }
    },
  };
}

function baseEnv(overrides = {}) {
  return {
    ADMIN_EMAIL: "admin@example.com",
    ADMIN_PHONE: "+91 9876543210",
    ADMIN_PASSWORD: "SecureAdminPassword123!",
    ...overrides,
  };
}

function dependencies(overrides = {}) {
  const provisioningCollection =
    overrides.provisioningCollection || createProvisioningCollection();

  return {
    env: baseEnv(),
    UserModel: createUserModel(),
    connect: async () => {},
    disconnect: async () => {},
    isConnected: () => false,
    createClaimToken: () => "claim-token",
    ...overrides,
    getProvisioningCollection:
      overrides.getProvisioningCollection || (() => provisioningCollection),
  };
}

test("rejects missing required administrator fields before connecting", async () => {
  let connectCalls = 0;
  const connect = async () => {
    connectCalls += 1;
  };

  const missingEmail = await provisionAdmin({
    ...dependencies({ connect }),
    env: baseEnv({ ADMIN_EMAIL: undefined }),
  });
  const missingPassword = await provisionAdmin({
    ...dependencies({ connect }),
    env: baseEnv({ ADMIN_PASSWORD: undefined }),
  });
  const missingPhone = await provisionAdmin({
    ...dependencies({ connect }),
    env: baseEnv({ ADMIN_PHONE: undefined }),
  });

  assert.equal(missingEmail.status, "invalid-config");
  assert.equal(missingPassword.status, "invalid-config");
  assert.equal(missingPhone.status, "invalid-config");
  assert.equal(connectCalls, 0);
});

test("rejects an invalid administrator phone before connecting", async () => {
  let connectCalls = 0;
  const result = await provisionAdmin({
    ...dependencies({
      connect: async () => {
        connectCalls += 1;
      },
    }),
    env: baseEnv({ ADMIN_PHONE: "not a phone" }),
  });

  assert.equal(result.status, "invalid-config");
  assert.equal(connectCalls, 0);
});

test("prevents concurrent attempts from creating two admins", async () => {
  const provisioningCollection = createProvisioningCollection();
  const UserModel = createUserModel();
  let createCalls = 0;
  UserModel.create = async (document) => {
    createCalls += 1;
    return document;
  };

  const options = dependencies({
    UserModel,
    provisioningCollection,
    hashPassword: async () => "safe-hash",
  });
  const [first, second] = await Promise.all([
    provisionAdmin(options),
    provisionAdmin({ ...options, createClaimToken: () => "second-token" }),
  ]);

  assert.deepEqual(
    [first.status, second.status].sort(),
    ["admin-exists", "created"],
  );
  assert.equal(createCalls, 1);
  assert.equal(provisioningCollection.calls.claim.length, 2);
});

test("handles E11000 during claim acquisition safely", async () => {
  const result = await provisionAdmin({
    ...dependencies({
      provisioningCollection: createProvisioningCollection({ duplicateKey: true }),
    }),
  });

  assert.equal(result.status, "admin-exists");
});

test("handles direct-document and value-wrapper return shapes", async () => {
  for (const returnShape of ["direct", "wrapper"]) {
    const collection = createProvisioningCollection({
      existingClaim: { _id: "singleton-admin", claimToken: "other-token" },
      returnShape,
    });
    const UserModel = createUserModel();

    const result = await provisionAdmin({
      ...dependencies({
        UserModel,
        provisioningCollection: collection,
      }),
    });

    assert.equal(result.status, "admin-exists");
    assert.equal(UserModel.calls.create.length, 0);
  }
});

test("stores the unique token when inserting a new singleton claim", async () => {
  const collection = createProvisioningCollection();
  await provisionAdmin({
    ...dependencies({ provisioningCollection: collection }),
  });

  assert.equal(
    collection.calls.claim[0].update.$setOnInsert.claimToken,
    "claim-token",
  );
});

test("cleans up only a matching claim token after User.create failure", async () => {
  const collection = createProvisioningCollection();
  const UserModel = createUserModel();
  UserModel.create = async () => {
    throw new Error("create failed with sensitive database details");
  };

  const result = await provisionAdmin({
    ...dependencies({
      UserModel,
      provisioningCollection: collection,
    }),
    hashPassword: async () => "safe-hash",
  });

  assert.equal(result.status, "database-error");
  assert.doesNotMatch(JSON.stringify(result), /sensitive|database details/);
  assert.deepEqual(collection.calls.delete, [
    { _id: "singleton-admin", claimToken: "claim-token" },
  ]);
});

test("does not delete a marker with a different token", async () => {
  const collection = createProvisioningCollection();
  const UserModel = createUserModel();
  UserModel.create = async () => {
    throw new Error("create failed");
  };
  const originalDelete = collection.deleteOne.bind(collection);
  collection.deleteOne = async (filter) => {
    await originalDelete({ ...filter, claimToken: "other-token" });
  };

  const result = await provisionAdmin({
    ...dependencies({
      UserModel,
      provisioningCollection: collection,
    }),
    hashPassword: async () => "safe-hash",
  });

  assert.equal(result.status, "database-error");
  assert.equal(collection.calls.delete.length, 1);
  assert.equal(collection.getMarker().claimToken, "claim-token");
});

test("handles duplicate administrator email safely", async () => {
  const collection = createProvisioningCollection();
  const UserModel = createUserModel();
  UserModel.create = async () => {
    const error = new Error("duplicate key");
    error.code = 11000;
    throw error;
  };

  const result = await provisionAdmin({
    ...dependencies({
      UserModel,
      provisioningCollection: collection,
    }),
    hashPassword: async () => "safe-hash",
  });

  assert.equal(result.status, "email-exists");
  assert.equal(collection.calls.delete.length, 1);
});

test("leaves the claim permanently after successful creation", async () => {
  const collection = createProvisioningCollection();
  const result = await provisionAdmin({
    ...dependencies({ provisioningCollection: collection }),
    hashPassword: async () => "safe-hash",
  });

  assert.equal(result.status, "created");
  assert.equal(collection.calls.delete.length, 0);
});

test("disconnects after connection failure but not an externally owned connection", async () => {
  let disconnectCalls = 0;
  const failure = await provisionAdmin({
    ...dependencies({
      connect: async () => {
        throw new Error("connection failed with sensitive URI");
      },
      disconnect: async () => {
        disconnectCalls += 1;
      },
    }),
  });
  assert.equal(failure.status, "database-error");
  assert.doesNotMatch(JSON.stringify(failure), /URI|sensitive|connection failed/);
  assert.equal(disconnectCalls, 1);

  const result = await provisionAdmin({
    ...dependencies({
      isConnected: () => true,
      disconnect: async () => {
        disconnectCalls += 1;
      },
    }),
  });
  assert.equal(result.status, "created");
  assert.equal(disconnectCalls, 1);
});

test("uses bcrypt cost 12 and valid User fields", async () => {
  const UserModel = createUserModel();
  const hashCalls = [];
  UserModel.create = async (document) => {
    assert.deepEqual(document, {
      name: "Administrator",
      email: "admin@example.com",
      phone: "+91 9876543210",
      passwordHash: "safe-hash",
      role: "admin",
      isActive: true,
    });
    return document;
  };

  const result = await provisionAdmin({
    ...dependencies({ UserModel }),
    hashPassword: async (password, cost) => {
      hashCalls.push({ password, cost });
      return "safe-hash";
    },
  });

  assert.equal(result.status, "created");
  assert.deepEqual(hashCalls, [
    { password: "SecureAdminPassword123!", cost: 12 },
  ]);
});

test("refuses existing email and existing admin without creating", async () => {
  const emailUser = createUserModel({
    emailUser: { _id: "existing-user", role: "patient" },
  });
  const emailResult = await provisionAdmin({
    ...dependencies({ UserModel: emailUser }),
  });
  assert.equal(emailResult.status, "email-exists");
  assert.equal(emailUser.calls.create.length, 0);

  const adminUser = createUserModel({
    adminUser: { _id: "existing-admin" },
  });
  const adminResult = await provisionAdmin({
    ...dependencies({ UserModel: adminUser }),
    env: baseEnv({ ADMIN_EMAIL: "new-admin@example.com" }),
  });
  assert.equal(adminResult.status, "admin-exists");
  assert.equal(adminUser.calls.create.length, 0);
});

test("importing the module does not execute provisioning", () => {
  const exported = require("../scripts/createAdmin");
  assert.equal(typeof exported.provisionAdmin, "function");
});
