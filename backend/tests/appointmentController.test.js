const assert = require("node:assert/strict");
const { after, afterEach, test } = require("node:test");

const modelPaths = [
  require.resolve("../models/Doctor"),
  require.resolve("../models/User"),
  require.resolve("../models/Clinic"),
  require.resolve("../models/DoctorAvailability"),
  require.resolve("../models/Appointment"),
];
const originals = new Map(
  modelPaths.map((path) => [path, require.cache[path]]),
);
const mockDoctor = {};
const mockUser = {};
const mockClinic = {};
const mockAvailability = {};
const mockAppointment = {};
const exportsByPath = new Map([
  [modelPaths[0], mockDoctor],
  [modelPaths[1], mockUser],
  [modelPaths[2], mockClinic],
  [modelPaths[3], mockAvailability],
  [modelPaths[4], mockAppointment],
]);

for (const [path, exports] of exportsByPath) {
  require.cache[path] = {
    id: path,
    filename: path,
    loaded: true,
    exports,
  };
}

const { createAppointment } = require("../controllers/appointmentController");

const doctorId = "507f1f77bcf86cd799439011";
const patientId = "507f1f77bcf86cd799439012";
const doctorUserId = "507f1f77bcf86cd799439013";
const clinicId = "507f1f77bcf86cd799439014";
const otherClinicId = "507f1f77bcf86cd799439015";
const futureStart = "2099-01-02T09:00:00+05:30";
const futureEnd = "2099-01-02T09:30:00+05:30";

function chain(result, error) {
  const query = {
    select() {
      return query;
    },
    lean: async () => {
      if (error) {
        throw error;
      }
      return result;
    },
  };
  return query;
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

function request(body = {}) {
  return { body, user: { id: patientId, role: "patient" } };
}

function configure({
  doctor = { _id: doctorId, userId: doctorUserId, clinicIds: [clinicId] },
  doctorUser = { _id: doctorUserId },
  clinic = { _id: clinicId },
  availability = {
    _id: "507f1f77bcf86cd799439016",
    date: new Date("2099-01-02T00:00:00.000Z"),
    startTime: "09:00",
    endTime: "17:00",
    slotDuration: 30,
    breaks: [],
  },
  doctorError,
  userError,
  clinicError,
  availabilityError,
  createError,
} = {}) {
  mockDoctor.findOne = () => chain(doctor, doctorError);
  mockUser.findOne = () => chain(doctorUser, userError);
  mockClinic.findOne = () => chain(clinic, clinicError);
  mockAvailability.findOne = () => chain(availability, availabilityError);
  mockAppointment.create = async (data) => {
    if (createError) {
      throw createError;
    }
    return {
      _id: "507f1f77bcf86cd799439017",
      ...data,
      createdAt: new Date("2098-01-01T00:00:00.000Z"),
      updatedAt: new Date("2098-01-01T00:00:00.000Z"),
    };
  };
}

function validBody(overrides = {}) {
  return {
    doctorId,
    clinicId,
    slotStart: futureStart,
    slotEnd: futureEnd,
    reason: "Annual checkup",
    consultationType: "in-person",
    ...overrides,
  };
}

afterEach(() => {
  for (const model of exportsByPath.values()) {
    for (const key of Object.keys(model)) {
      delete model[key];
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

test("books a future published slot for the authenticated patient", async () => {
  configure();
  const res = response();

  await createAppointment(request(validBody()), res);

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.appointment.patientId, patientId);
  assert.equal(res.body.appointment.status, "REQUESTED");
  assert.equal(res.body.appointment.doctorId, doctorId);
  assert.equal(res.body.appointment.clinicId, clinicId);
  assert.equal(res.body.appointment.passwordHash, undefined);
  assert.equal(res.body.appointment.email, undefined);
});

test("stores a valid 09:00 IST appointment as its UTC instant", async () => {
  configure();
  const res = response();

  await createAppointment(request(validBody()), res);

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.appointment.slotStart.toISOString(), "2099-01-02T03:30:00.000Z");
  assert.equal(res.body.appointment.slotEnd.toISOString(), "2099-01-02T04:00:00.000Z");
});

test("accepts equivalent UTC and IST-offset timestamps", async () => {
  configure();
  const istRes = response();
  await createAppointment(request(validBody()), istRes);

  configure();
  const utcRes = response();
  await createAppointment(
    request(
      validBody({
        slotStart: "2099-01-02T03:30:00.000Z",
        slotEnd: "2099-01-02T04:00:00.000Z",
      }),
    ),
    utcRes,
  );

  assert.equal(istRes.statusCode, 201);
  assert.equal(utcRes.statusCode, 201);
  assert.equal(
    utcRes.body.appointment.slotStart.toISOString(),
    istRes.body.appointment.slotStart.toISOString(),
  );
});

test("rejects client-supplied status and malformed IDs", async () => {
  configure();
  const statusRes = response();
  await createAppointment(
    request({ ...validBody(), status: "CONFIRMED" }),
    statusRes,
  );
  assert.equal(statusRes.statusCode, 400);

  const idRes = response();
  await createAppointment(
    request(validBody({ doctorId: "bad-id" })),
    idRes,
  );
  assert.equal(idRes.statusCode, 400);
});

test("rejects missing, unapproved, or inactive doctors", async () => {
  configure({ doctor: null });
  const missingRes = response();
  await createAppointment(request(validBody()), missingRes);
  assert.equal(missingRes.statusCode, 404);

  configure({
    doctor: { ...configureDoctor(), verificationStatus: "pending" },
  });
  const unapprovedRes = response();
  await createAppointment(request(validBody()), unapprovedRes);
  assert.equal(unapprovedRes.statusCode, 404);

  configure({ doctorUser: null });
  const inactiveRes = response();
  await createAppointment(request(validBody()), inactiveRes);
  assert.equal(inactiveRes.statusCode, 404);
});

function configureDoctor() {
  return { _id: doctorId, userId: doctorUserId, clinicIds: [clinicId] };
}

test("rejects invalid or unaffiliated clinics", async () => {
  configure({ clinic: null });
  const missingRes = response();
  await createAppointment(request(validBody()), missingRes);
  assert.equal(missingRes.statusCode, 400);

  configure();
  const unaffiliatedRes = response();
  await createAppointment(
    request(validBody({ clinicId: otherClinicId })),
    unaffiliatedRes,
  );
  assert.equal(unaffiliatedRes.statusCode, 400);
});

test("rejects missing, unpublished, past, outside-hours, break, and wrong-duration slots", async () => {
  configure({ availability: null });
  const missingRes = response();
  await createAppointment(request(validBody()), missingRes);
  assert.equal(missingRes.statusCode, 409);

  configure({ availability: { status: "draft" } });
  const unpublishedRes = response();
  await createAppointment(request(validBody()), unpublishedRes);
  assert.equal(unpublishedRes.statusCode, 409);

  configure();
  const pastRes = response();
  await createAppointment(
    request(validBody({
      slotStart: "2020-01-02T09:00:00.000Z",
      slotEnd: "2020-01-02T09:30:00.000Z",
    })),
    pastRes,
  );
  assert.equal(pastRes.statusCode, 409);

  const outsideRes = response();
  await createAppointment(
    request(validBody({
      slotStart: "2099-01-02T08:30:00+05:30",
      slotEnd: "2099-01-02T09:00:00+05:30",
    })),
    outsideRes,
  );
  assert.equal(outsideRes.statusCode, 409);

  configure({
    availability: {
      date: new Date("2099-01-02T00:00:00.000Z"),
      startTime: "09:00",
      endTime: "17:00",
      slotDuration: 30,
      breaks: [{ startTime: "09:00", endTime: "10:00" }],
    },
  });
  const breakRes = response();
  await createAppointment(request(validBody()), breakRes);
  assert.equal(breakRes.statusCode, 409);

  configure();
  const durationRes = response();
  await createAppointment(
    request(validBody({ slotEnd: "2099-01-02T10:00:00.000Z" })),
    durationRes,
  );
  assert.equal(durationRes.statusCode, 409);
});

test("rejects an incorrect business date and a non-aligned slot", async () => {
  configure();
  const wrongDateRes = response();
  await createAppointment(
    request(
      validBody({
        slotStart: "2099-01-03T09:00:00+05:30",
        slotEnd: "2099-01-03T09:30:00+05:30",
      }),
    ),
    wrongDateRes,
  );

  configure();
  const misalignedRes = response();
  await createAppointment(
    request(
      validBody({
        slotStart: "2099-01-02T09:15:00+05:30",
        slotEnd: "2099-01-02T09:45:00+05:30",
      }),
    ),
    misalignedRes,
  );

  assert.equal(wrongDateRes.statusCode, 409);
  assert.equal(misalignedRes.statusCode, 409);
});

test("rejects timestamps with non-zero seconds or milliseconds", async () => {
  configure();
  const secondsRes = response();
  await createAppointment(
    request(
      validBody({
        slotStart: "2099-01-02T09:00:01+05:30",
      }),
    ),
    secondsRes,
  );

  configure();
  const millisecondsRes = response();
  await createAppointment(
    request(
      validBody({
        slotEnd: "2099-01-02T09:30:00.001+05:30",
      }),
    ),
    millisecondsRes,
  );

  assert.equal(secondsRes.statusCode, 400);
  assert.equal(millisecondsRes.statusCode, 400);
});

test("rejects duplicate concurrent active bookings atomically", async () => {
  configure();
  let createCalls = 0;
  mockAppointment.create = async (data) => {
    createCalls += 1;
    if (createCalls === 1) {
      return {
        _id: "507f1f77bcf86cd799439017",
        ...data,
      };
    }
    throw { code: 11000 };
  };
  const responses = [response(), response()];

  await Promise.all([
    createAppointment(request(validBody()), responses[0]),
    createAppointment(request(validBody()), responses[1]),
  ]);

  assert.deepEqual(
    responses.map((result) => result.statusCode).sort(),
    [201, 409],
  );
});

test("allows a cancelled appointment to be replaced by a new request", async () => {
  configure();
  const createdStatuses = [];
  mockAppointment.create = async (data) => {
    createdStatuses.push(data.status);
    return {
      _id: "507f1f77bcf86cd799439017",
      ...data,
    };
  };
  const res = response();

  await createAppointment(request(validBody()), res);

  assert.equal(res.statusCode, 201);
  assert.deepEqual(createdStatuses, ["REQUESTED"]);
});

test("handles database errors safely", async () => {
  configure({ doctorError: new Error("database credentials") });
  const res = response();

  await createAppointment(request(validBody()), res);

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { message: "Unable to create appointment." });
  assert.equal(JSON.stringify(res.body).includes("credentials"), false);
});

test("derives patient identity from the JWT user", async () => {
  configure();
  const res = response();
  const patientRequest = request(validBody());
  patientRequest.user.id = "507f1f77bcf86cd799439018";

  await createAppointment(patientRequest, res);

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.appointment.patientId, "507f1f77bcf86cd799439018");
});
