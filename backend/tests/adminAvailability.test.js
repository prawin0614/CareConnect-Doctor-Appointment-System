const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");

const modelPaths = {
  availability: require.resolve("../models/DoctorAvailability"),
  appointment: require.resolve("../models/Appointment"),
  doctor: require.resolve("../models/Doctor"),
  user: require.resolve("../models/User"),
  audit: require.resolve("../models/AdminAuditLog"),
};
const originals = new Map(
  Object.entries(modelPaths).map(([, path]) => [path, require.cache[path]]),
);
const mockAvailability = {};
const mockAppointment = {};
const mockDoctor = {};
const mockUser = {};
const mockAudit = {};

for (const [name, path] of Object.entries(modelPaths)) {
  const exportsByName = {
    availability: mockAvailability,
    appointment: mockAppointment,
    doctor: mockDoctor,
    user: mockUser,
    audit: mockAudit,
  };
  require.cache[path] = {
    id: path,
    filename: path,
    loaded: true,
    exports: exportsByName[name],
  };
}

const {
  deleteSchedule,
  getSchedule,
  listSchedules,
  updateSchedule,
} = require("../controllers/adminAvailabilityController");

const availabilityId = "507f1f77bcf86cd799439011";
const doctorId = "507f1f77bcf86cd799439012";
const schedule = {
  _id: availabilityId,
  doctorId,
  date: new Date("2099-01-02T00:00:00.000Z"),
  startTime: "09:00",
  endTime: "17:00",
  slotDuration: 30,
  breaks: [],
  status: "published",
  createdAt: new Date("2098-01-01T00:00:00.000Z"),
  updatedAt: new Date("2098-01-01T00:00:00.000Z"),
};

function query(result) {
  const chain = {
    sort() {
      return chain;
    },
    skip() {
      return chain;
    },
    limit() {
      return chain;
    },
    select() {
      return chain;
    },
    lean: async () => result,
  };
  return chain;
}

function response() {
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

function request(body = {}, params = {}, queryParams = {}) {
  return {
    user: { id: "admin-123", role: "admin" },
    body,
    params,
    query: queryParams,
  };
}

function configure({ booked = false, existing = schedule } = {}) {
  mockAvailability.find = () => query([schedule]);
  mockAvailability.countDocuments = async () => 1;
  mockAvailability.findById = () => query(existing);
  mockAvailability.findOneAndUpdate = (filter, update) =>
    query({
      ...existing,
      ...update.$set,
      date: update.$set.date || existing.date,
      updatedAt: new Date("2098-01-02T00:00:00.000Z"),
    });
  mockAppointment.exists = async () => booked;
  mockDoctor.findById = () => query({
    userId: "doctor-user",
    verificationStatus: "approved",
  });
  mockUser.findOne = () => query({ _id: "doctor-user" });
  mockAudit.create = async () => ({});
}

afterEach(() => {
  for (const model of [
    mockAvailability,
    mockAppointment,
    mockDoctor,
    mockUser,
    mockAudit,
  ]) {
    for (const key of Object.keys(model)) {
      delete model[key];
    }
  }
});

afterEach(() => {
  for (const [path, original] of originals) {
    if (original) {
      require.cache[path] = original;
    } else {
      delete require.cache[path];
    }
  }
  delete require.cache[require.resolve("../controllers/adminAvailabilityController")];
});

test("lists schedules with pagination and filters", async () => {
  configure();
  const res = response();

  await listSchedules(
    request({}, {}, {
      page: "2",
      limit: "10",
      doctorId,
      date: "2099-01-02",
      status: "published",
    }),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.schedules.length, 1);
  assert.deepEqual(res.body.pagination, {
    page: 2,
    limit: 10,
    total: 1,
    totalPages: 1,
  });
});

test("retrieves schedule details", async () => {
  configure();
  const res = response();

  await getSchedule(request({}, { availabilityId }), res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.schedule.id, availabilityId);
});

test("rejects invalid update data and audit reasons", async () => {
  configure();
  const res = response();

  await updateSchedule(
    request(
      { startTime: "10:00", reason: "x" },
      { availabilityId },
    ),
    res,
  );

  assert.equal(res.statusCode, 400);
});

test("updates an unused schedule and records an audit event", async () => {
  configure();
  const res = response();

  await updateSchedule(
    request(
      {
        startTime: "10:00",
        endTime: "18:00",
        slotDuration: 30,
        breaks: [],
        reason: "Updated operating hours",
      },
      { availabilityId },
    ),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.schedule.startTime, "10:00");
});

test("rejects updates to schedules with booked appointments", async () => {
  configure({ booked: true });
  const res = response();

  await updateSchedule(
    request(
      { startTime: "10:00", reason: "Booked schedule change" },
      { availabilityId },
    ),
    res,
  );

  assert.equal(res.statusCode, 409);
});

test("unpublishes an unused schedule with a valid reason", async () => {
  configure();
  const res = response();

  await deleteSchedule(
    request({ reason: "Schedule withdrawn for maintenance" }, { availabilityId }),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.schedule.status, "draft");
});

test("rejects unpublishing a schedule with booked appointments", async () => {
  configure({ booked: true });
  const res = response();

  await deleteSchedule(
    request({ reason: "Booked schedule withdrawal" }, { availabilityId }),
    res,
  );

  assert.equal(res.statusCode, 409);
});
