const assert = require("node:assert/strict");
const { after, afterEach, test } = require("node:test");

const modelPaths = [
  require.resolve("../models/Doctor"),
  require.resolve("../models/Appointment"),
  require.resolve("../models/AdminAuditLog"),
];
const auditServicePath = require.resolve("../services/adminAuditService");
const notificationServicePath = require.resolve("../services/notificationService");
const originals = new Map(
  modelPaths.map((path) => [path, require.cache[path]]),
);
const originalAuditService = require.cache[auditServicePath];
const originalNotificationService = require.cache[notificationServicePath];
const mockDoctor = {};
const mockAppointment = {};
const mockAdminAuditLog = {};
require.cache[modelPaths[0]] = {
  id: modelPaths[0],
  filename: modelPaths[0],
  loaded: true,
  exports: mockDoctor,
};
require.cache[modelPaths[1]] = {
  id: modelPaths[1],
  filename: modelPaths[1],
  loaded: true,
  exports: mockAppointment,
};
require.cache[modelPaths[2]] = {
  id: modelPaths[2],
  filename: modelPaths[2],
  loaded: true,
  exports: mockAdminAuditLog,
};
require.cache[auditServicePath] = {
  id: auditServicePath,
  filename: auditServicePath,
  loaded: true,
  exports: {
    createAdminAuditOrRollback: async () => null,
  },
};
require.cache[notificationServicePath] = {
  id: notificationServicePath,
  filename: notificationServicePath,
  loaded: true,
  exports: {
    invalidateAppointmentReminders: async () => {},
  },
};
mockAdminAuditLog.create = async () => ({});

const { cancelAppointment } = require("../controllers/appointmentController");

const patientId = "507f1f77bcf86cd799439011";
const doctorUserId = "507f1f77bcf86cd799439012";
const doctorId = "507f1f77bcf86cd799439013";
const appointmentId = "507f1f77bcf86cd799439014";
const otherAppointmentId = "507f1f77bcf86cd799439015";

const baseAppointment = {
  _id: appointmentId,
  patientId,
  doctorId,
  clinicId: "507f1f77bcf86cd799439016",
  slotStart: new Date("2099-01-02T03:30:00.000Z"),
  slotEnd: new Date("2099-01-02T04:00:00.000Z"),
  status: "CONFIRMED",
  reason: "Follow-up",
  consultationType: "in-person",
  createdAt: new Date("2098-01-01T00:00:00.000Z"),
  updatedAt: new Date("2098-01-01T00:00:00.000Z"),
};

const captured = { find: [], updates: [] };

function query(result, error) {
  const chain = {
    select() {
      return chain;
    },
    lean: async () => {
      if (error) {
        throw error;
      }
      return result;
    },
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

function matches(document, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (key === "_id" || key === "patientId" || key === "doctorId") {
      return String(document[key]) === String(value);
    }
    if (key === "status" && value?.$in) {
      return value.$in.includes(document.status);
    }
    return document[key] === value;
  });
}

function request(role, id, appointment = baseAppointment, body = {}, params = {}) {
  return {
    user: { id, role },
    body,
    params: { appointmentId: appointment._id, ...params },
  };
}

function configure({
  appointment = baseAppointment,
  findError,
  updateError,
  updateResult,
} = {}) {
  mockDoctor.findOne = (filter) => {
    captured.find.push(filter);
    return query(
      filter.userId === doctorUserId
        ? { _id: doctorId, userId: doctorUserId }
        : null,
    );
  };
  mockAppointment.findOne = (filter) => {
    captured.find.push(filter);
    return query(
      appointment && matches(appointment, filter) ? appointment : null,
      findError,
    );
  };
  mockAppointment.findOneAndUpdate = (filter, update, options) => {
    captured.updates.push({ filter, update, options });
    const result =
      updateResult === undefined
        ? appointment && matches(appointment, filter)
          ? { ...appointment, status: update.$set.status }
          : null
        : updateResult;
    return query(result, updateError);
  };
}

afterEach(() => {
  for (const model of [mockDoctor, mockAppointment]) {
    for (const key of Object.keys(model)) {
      delete model[key];
    }
  }
  captured.find.length = 0;
  captured.updates.length = 0;
});

after(() => {
  delete require.cache[require.resolve("../controllers/appointmentController")];
  for (const [path, original] of originals) {
    if (original) {
      require.cache[path] = original;
    } else {
      delete require.cache[path];
    }
  }
  if (originalAuditService) {
    require.cache[auditServicePath] = originalAuditService;
  } else {
    delete require.cache[auditServicePath];
  }
  if (originalNotificationService) {
    require.cache[notificationServicePath] = originalNotificationService;
  } else {
    delete require.cache[notificationServicePath];
  }
});

test("patient cancels their own confirmed appointment", async () => {
  configure();
  const res = response();

  await cancelAppointment(request("patient", patientId), res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.appointment.status, "CANCELLED");
  assert.deepEqual(captured.find, [
    { patientId, _id: appointmentId },
  ]);
  assert.equal(captured.updates[0].filter.patientId, patientId);
  assert.deepEqual(captured.updates[0].update, {
    $set: { status: "CANCELLED" },
  });
});

test("patient cannot cancel another patient's appointment", async () => {
  configure({ appointment: { ...baseAppointment, patientId: "507f1f77bcf86cd799439017" } });
  const res = response();

  await cancelAppointment(request("patient", patientId), res);

  assert.equal(res.statusCode, 404);
  assert.equal(captured.updates.length, 0);
});

test("doctor declines only an appointment assigned to their profile", async () => {
  configure({ appointment: { ...baseAppointment, status: "REQUESTED" } });
  const res = response();

  await cancelAppointment(request("doctor", doctorUserId), res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.appointment.status, "DECLINED");
  assert.deepEqual(captured.find, [
    { userId: doctorUserId },
    { doctorId, _id: appointmentId },
  ]);
  assert.equal(captured.updates[0].filter.doctorId, doctorId);
  assert.deepEqual(captured.updates[0].update, {
    $set: { status: "DECLINED" },
  });
});

test("doctor cannot cancel another doctor's appointment", async () => {
  configure({ appointment: { ...baseAppointment, doctorId: "507f1f77bcf86cd799439018" } });
  const res = response();

  await cancelAppointment(request("doctor", doctorUserId), res);

  assert.equal(res.statusCode, 404);
  assert.equal(captured.updates.length, 0);
});

test("admin cancels an eligible appointment without ownership filters", async () => {
  configure();
  const res = response();

  await cancelAppointment(
    request("admin", "507f1f77bcf86cd799439019", baseAppointment, {
      reason: "Administrative cancellation",
    }),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.appointment.status, "CANCELLED");
  assert.deepEqual(captured.find, [{ _id: appointmentId }]);
  assert.deepEqual(captured.updates[0].filter, {
    _id: appointmentId,
    status: { $in: ["REQUESTED", "CONFIRMED"] },
  });
});

test("rejects invalid IDs and missing appointments", async () => {
  configure();
  const invalidRes = response();
  await cancelAppointment(
    request("patient", patientId, baseAppointment, {}, { appointmentId: "bad-id" }),
    invalidRes,
  );
  assert.equal(invalidRes.statusCode, 400);

  configure({ appointment: null });
  const missingRes = response();
  await cancelAppointment(request("patient", patientId), missingRes);
  assert.equal(missingRes.statusCode, 404);
});

test("rejects already-cancelled and completed appointments", async () => {
  for (const status of ["CANCELLED", "COMPLETED"]) {
    configure({ appointment: { ...baseAppointment, status } });
    const res = response();

    await cancelAppointment(request("patient", patientId), res);

    assert.equal(res.statusCode, 409);
    assert.equal(captured.updates.length, 0);
  }
});

test("rejects invalid cancellation fields", async () => {
  configure();
  const res = response();

  await cancelAppointment(
    request("patient", patientId, baseAppointment, {
      reason: "x".repeat(1001),
    }),
    res,
  );

  assert.equal(res.statusCode, 400);
  assert.equal(captured.find.length, 0);
});

test("returns a safe generic response for database errors", async () => {
  configure({ findError: new Error("database credentials leaked") });
  const res = response();

  await cancelAppointment(request("patient", patientId), res);

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, {
    message: "Unable to cancel appointment.",
  });
  assert.equal(JSON.stringify(res.body).includes("credentials"), false);
});

test("rejects unsupported roles", async () => {
  configure();
  const res = response();

  await cancelAppointment(request("nurse", "507f1f77bcf86cd799439019"), res);

  assert.equal(res.statusCode, 403);
  assert.equal(captured.find.length, 0);
});
