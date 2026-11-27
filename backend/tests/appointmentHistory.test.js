const assert = require("node:assert/strict");
const { after, afterEach, test } = require("node:test");

const modelPaths = [
  require.resolve("../models/Doctor"),
  require.resolve("../models/Appointment"),
];
const originals = new Map(
  modelPaths.map((path) => [path, require.cache[path]]),
);
const mockDoctor = {};
const mockAppointment = {};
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

const {
  getAppointmentDetails,
  listAppointments,
} = require("../controllers/appointmentController");

const patientId = "507f1f77bcf86cd799439011";
const otherPatientId = "507f1f77bcf86cd799439017";
const doctorUserId = "507f1f77bcf86cd799439012";
const doctorId = "507f1f77bcf86cd799439013";
const otherDoctorId = "507f1f77bcf86cd799439018";
const appointmentId = "507f1f77bcf86cd799439014";
const otherAppointmentId = "507f1f77bcf86cd799439019";

const appointments = [
  {
    _id: appointmentId,
    patientId,
    doctorId,
    clinicId: "507f1f77bcf86cd799439015",
    slotStart: new Date("2099-01-03T03:30:00.000Z"),
    slotEnd: new Date("2099-01-03T04:00:00.000Z"),
    status: "CONFIRMED",
    reason: "Follow-up",
    consultationType: "in-person",
    createdAt: new Date("2098-01-01T00:00:00.000Z"),
    updatedAt: new Date("2098-01-01T00:00:00.000Z"),
  },
  {
    _id: otherAppointmentId,
    patientId: otherPatientId,
    doctorId: otherDoctorId,
    clinicId: "507f1f77bcf86cd799439015",
    slotStart: new Date("2099-01-04T03:30:00.000Z"),
    slotEnd: new Date("2099-01-04T04:00:00.000Z"),
    status: "REQUESTED",
    reason: "Other appointment",
    consultationType: "telemedicine",
    createdAt: new Date("2098-01-01T00:00:00.000Z"),
    updatedAt: new Date("2098-01-01T00:00:00.000Z"),
  },
];

const captured = {
  doctor: [],
  list: [],
  detail: [],
  sort: [],
  skip: [],
  limit: [],
};

function matches(document, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (key === "_id" || key === "patientId" || key === "doctorId") {
      return String(document[key]) === String(value);
    }
    return document[key] === value;
  });
}

function query(result, error) {
  const chain = {
    select() {
      return chain;
    },
    sort(value) {
      captured.sort.push(value);
      return chain;
    },
    skip(value) {
      captured.skip.push(value);
      return chain;
    },
    limit(value) {
      captured.limit.push(value);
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

function configure({
  list = appointments,
  detail = appointments[0],
  total,
  doctor = { _id: doctorId, userId: doctorUserId },
  listError,
  detailError,
  doctorError,
} = {}) {
  mockDoctor.findOne = (filter) => {
    captured.doctor.push(filter);
    const result =
      doctor && matches(doctor, filter) ? doctor : null;
    return query(result, doctorError);
  };
  mockAppointment.find = (filter) => {
    captured.list.push(filter);
    return query(list.filter((appointment) => matches(appointment, filter)), listError);
  };
  mockAppointment.countDocuments = async (filter) => {
    if (listError) {
      throw listError;
    }
    return total === undefined
      ? list.filter((appointment) => matches(appointment, filter)).length
      : total;
  };
  mockAppointment.findOne = (filter) => {
    captured.detail.push(filter);
    const result =
      detail && matches(detail, filter) ? detail : null;
    return query(result, detailError);
  };
}

function request(role, id = patientId, queryParams = {}, params = {}) {
  return {
    user: { id, role },
    query: queryParams,
    params,
  };
}

afterEach(() => {
  for (const model of [mockDoctor, mockAppointment]) {
    for (const key of Object.keys(model)) {
      delete model[key];
    }
    for (const key of Object.keys(captured)) {
      captured[key].length = 0;
    }
  }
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
});

test("lists only the patient's appointments with pagination and status filtering", async () => {
  configure({ total: 1 });
  const res = response();

  await listAppointments(
    request("patient", patientId, { page: "2", limit: "2", status: "CONFIRMED" }),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.appointments.length, 1);
  assert.equal(res.body.appointments[0].patientId, patientId);
  assert.deepEqual(res.body.pagination, {
    page: 2,
    limit: 2,
    total: 1,
    totalPages: 1,
  });
  assert.deepEqual(captured.list, [{ patientId, status: "CONFIRMED" }]);
  assert.deepEqual(captured.sort, [{ slotStart: -1, _id: -1 }]);
  assert.deepEqual(captured.skip, [2]);
  assert.deepEqual(captured.limit, [2]);
  assert.equal(res.body.appointments[0].email, undefined);
  assert.equal(res.body.appointments[0].passwordHash, undefined);
});

test("lists appointments for the doctor's profile only", async () => {
  configure();
  const res = response();

  await listAppointments(request("doctor", doctorUserId), res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.appointments[0].doctorId, doctorId);
  assert.deepEqual(captured.doctor, [{ userId: doctorUserId }]);
  assert.deepEqual(captured.list, [{ doctorId }]);
});

test("allows admins to list appointments", async () => {
  configure();
  const res = response();

  await listAppointments(request("admin", "507f1f77bcf86cd799439016"), res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(captured.list, [{}]);
});

test("returns 404 when the doctor profile is missing", async () => {
  configure({ doctor: null });
  const res = response();

  await listAppointments(request("doctor", doctorUserId), res);

  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { message: "Doctor profile not found." });
});

test("validates pagination and status query parameters", async () => {
  configure();
  const res = response();

  await listAppointments(
    request("patient", patientId, { page: "0", limit: "101", status: "UNKNOWN" }),
    res,
  );

  assert.equal(res.statusCode, 400);
});

test("uses default pagination and accepts the maximum limit", async () => {
  configure();
  const defaultRes = response();
  await listAppointments(request("patient"), defaultRes);

  assert.equal(defaultRes.statusCode, 200);
  assert.deepEqual(defaultRes.body.pagination, {
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
  });
  assert.deepEqual(captured.skip, [0]);
  assert.deepEqual(captured.limit, [20]);

  configure();
  const maxRes = response();
  await listAppointments(request("patient", patientId, { limit: "100" }), maxRes);

  assert.equal(maxRes.statusCode, 200);
  assert.equal(maxRes.body.pagination.limit, 100);
});

test("rejects unknown query parameters", async () => {
  configure();
  const res = response();

  await listAppointments(request("patient", patientId, { unexpected: "value" }), res);

  assert.equal(res.statusCode, 400);
});

test("returns an authorized appointment detail", async () => {
  configure();
  const res = response();

  await getAppointmentDetails(
    request("patient", patientId, {}, { appointmentId }),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.appointment.id, appointmentId);
  assert.equal(res.body.appointment.email, undefined);
  assert.deepEqual(captured.detail, [
    { patientId, _id: appointmentId },
  ]);
});

test("rejects invalid IDs and missing appointments", async () => {
  configure({ detail: null });
  const invalidRes = response();
  await getAppointmentDetails(
    request("patient", patientId, {}, { appointmentId: "bad-id" }),
    invalidRes,
  );
  assert.equal(invalidRes.statusCode, 400);

  const missingRes = response();
  await getAppointmentDetails(
    request("patient", patientId, {}, { appointmentId }),
    missingRes,
  );
  assert.equal(missingRes.statusCode, 404);
  assert.deepEqual(missingRes.body, { message: "Appointment not found." });
});

test("does not return another patient's appointment", async () => {
  configure({ detail: appointments[1] });
  const res = response();

  await getAppointmentDetails(
    request("patient", patientId, {}, { appointmentId: otherAppointmentId }),
    res,
  );

  assert.equal(res.statusCode, 404);
  assert.deepEqual(captured.detail, [
    { patientId, _id: otherAppointmentId },
  ]);
});

test("does not return another doctor's appointment", async () => {
  configure({ detail: appointments[1] });
  const res = response();

  await getAppointmentDetails(
    request(
      "doctor",
      doctorUserId,
      {},
      { appointmentId: otherAppointmentId },
    ),
    res,
  );

  assert.equal(res.statusCode, 404);
  assert.deepEqual(captured.doctor, [{ userId: doctorUserId }]);
  assert.deepEqual(captured.detail, [
    { doctorId, _id: otherAppointmentId },
  ]);
});

test("admin detail lookup is restricted only by the requested appointment ID", async () => {
  configure();
  const res = response();

  await getAppointmentDetails(
    request("admin", "507f1f77bcf86cd799439016", {}, { appointmentId }),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(captured.detail, [{ _id: appointmentId }]);
});

test("returns generic errors for list and detail database failures", async () => {
  configure({ listError: new Error("database credentials leaked") });
  const listRes = response();
  await listAppointments(request("patient"), listRes);

  assert.equal(listRes.statusCode, 500);
  assert.deepEqual(listRes.body, {
    message: "Unable to retrieve appointments.",
  });
  assert.equal(JSON.stringify(listRes.body).includes("credentials"), false);

  configure({ detailError: new Error("database credentials leaked") });
  const detailRes = response();
  await getAppointmentDetails(
    request("patient", patientId, {}, { appointmentId }),
    detailRes,
  );

  assert.equal(detailRes.statusCode, 500);
  assert.deepEqual(detailRes.body, {
    message: "Unable to retrieve appointment.",
  });
  assert.equal(JSON.stringify(detailRes.body).includes("credentials"), false);
});

test("returns forbidden for unsupported roles", async () => {
  configure();
  const res = response();

  await listAppointments(request("nurse", "507f1f77bcf86cd799439017"), res);

  assert.equal(res.statusCode, 403);
});
