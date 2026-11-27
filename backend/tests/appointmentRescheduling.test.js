const assert = require("node:assert/strict");
const { after, afterEach, test } = require("node:test");

const modelPaths = [
  require.resolve("../models/DoctorAvailability"),
  require.resolve("../models/Appointment"),
  require.resolve("../models/Clinic"),
];
const originals = new Map(
  modelPaths.map((path) => [path, require.cache[path]]),
);
const mockAvailability = {};
const mockAppointment = {};
const mockClinic = {};
require.cache[modelPaths[0]] = {
  id: modelPaths[0],
  filename: modelPaths[0],
  loaded: true,
  exports: mockAvailability,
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
  exports: mockClinic,
};

const {
  rescheduleAppointment,
} = require("../controllers/appointmentController");

const patientId = "507f1f77bcf86cd799439011";
const otherPatientId = "507f1f77bcf86cd799439012";
const doctorId = "507f1f77bcf86cd799439013";
const appointmentId = "507f1f77bcf86cd799439014";
const futureStart = "2099-01-02T09:00:00+05:30";
const futureEnd = "2099-01-02T09:30:00+05:30";

const baseAppointment = {
  _id: appointmentId,
  patientId,
  doctorId,
  clinicId: "507f1f77bcf86cd799439015",
  slotStart: new Date("2099-01-02T03:30:00.000Z"),
  slotEnd: new Date("2099-01-02T04:00:00.000Z"),
  status: "CONFIRMED",
  reason: "Follow-up",
  consultationType: "in-person",
  createdAt: new Date("2098-01-01T00:00:00.000Z"),
  updatedAt: new Date("2098-01-01T00:00:00.000Z"),
};

const baseAvailability = {
  _id: "507f1f77bcf86cd799439016",
  date: new Date("2099-01-02T00:00:00.000Z"),
  startTime: "09:00",
  endTime: "17:00",
  slotDuration: 30,
  breaks: [],
  status: "published",
};

const captured = { appointment: [], availability: [], updates: [] };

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

function request(role = "patient", id = patientId, body = {}, params = {}) {
  return {
    user: { id, role },
    body,
    params: { appointmentId, ...params },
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

function configure({
  appointment = baseAppointment,
  availability = baseAvailability,
  findError,
  availabilityError,
  updateError,
  updateResult,
} = {}) {
  mockClinic.findById = () =>
    query({
      _id: baseAppointment.clinicId,
      openingHours: {
        monday: { open: "09:00", close: "17:00" },
        tuesday: { open: "09:00", close: "17:00" },
        wednesday: { open: "09:00", close: "17:00" },
        thursday: { open: "09:00", close: "17:00" },
        friday: { open: "09:00", close: "17:00" },
        saturday: { open: "09:00", close: "17:00" },
        sunday: { open: "09:00", close: "17:00" },
      },
    });
  mockAppointment.findOne = (filter) => {
    captured.appointment.push(filter);
    return query(
      appointment && matches(appointment, filter) ? appointment : null,
      findError,
    );
  };
  mockAvailability.findOne = (filter) => {
    captured.availability.push(filter);
    return query(availability, availabilityError);
  };
  mockAppointment.findOneAndUpdate = (filter, update, options) => {
    captured.updates.push({ filter, update, options });
    const result =
      updateResult === undefined
        ? appointment && matches(appointment, filter)
          ? { ...appointment, slotStart: update.$set.slotStart, slotEnd: update.$set.slotEnd }
          : null
        : updateResult;
    return query(result, updateError);
  };
}

afterEach(() => {
  for (const model of [mockAvailability, mockAppointment]) {
    for (const key of Object.keys(model)) {
      delete model[key];
    }
  }
  for (const key of Object.keys(captured)) {
    captured[key].length = 0;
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

test("patient reschedules their own eligible appointment", async () => {
  configure();
  const res = response();

  await rescheduleAppointment(
    request("patient", patientId, {
      slotStart: futureStart,
      slotEnd: futureEnd,
    }),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.appointment.id, appointmentId);
  assert.equal(res.body.appointment.patientId, patientId);
  assert.equal(res.body.appointment.slotStart.toISOString(), "2099-01-02T03:30:00.000Z");
  assert.deepEqual(captured.appointment, [{ patientId, _id: appointmentId }]);
  assert.deepEqual(captured.availability[0], {
    doctorId,
    status: "published",
    date: new Date("2099-01-02T00:00:00.000Z"),
  });
  assert.equal(captured.updates[0].filter.patientId, patientId);
  assert.equal(captured.updates[0].filter._id, appointmentId);
  assert.deepEqual(captured.updates[0].update.$set.slotEnd, new Date("2099-01-02T04:00:00.000Z"));
});

test("cannot reschedule another patient's appointment", async () => {
  configure({ appointment: { ...baseAppointment, patientId: otherPatientId } });
  const res = response();

  await rescheduleAppointment(
    request("patient", patientId, { slotStart: futureStart, slotEnd: futureEnd }),
    res,
  );

  assert.equal(res.statusCode, 404);
  assert.equal(captured.updates.length, 0);
});

test("rejects invalid IDs, malformed timestamps and unknown fields", async () => {
  configure();
  for (const [body, params] of [
    [{ slotStart: futureStart, slotEnd: futureEnd }, { appointmentId: "bad-id" }],
    [{ slotStart: "not-a-date", slotEnd: futureEnd }, {}],
    [{ slotStart: futureStart, slotEnd: futureEnd, reason: "unexpected" }, {}],
  ]) {
    const res = response();
    await rescheduleAppointment(request("patient", patientId, body, params), res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(captured.appointment.length, 0);
});

test("rejects missing and ineligible appointments", async () => {
  configure({ appointment: null });
  const missing = response();
  await rescheduleAppointment(
    request("patient", patientId, { slotStart: futureStart, slotEnd: futureEnd }),
    missing,
  );
  assert.equal(missing.statusCode, 404);

  for (const status of ["COMPLETED", "CANCELLED", "DECLINED", "RESCHEDULED", "NO_SHOW"]) {
    configure({ appointment: { ...baseAppointment, status } });
    const res = response();
    await rescheduleAppointment(
      request("patient", patientId, { slotStart: futureStart, slotEnd: futureEnd }),
      res,
    );
    assert.equal(res.statusCode, 409);
    assert.equal(captured.updates.length, 0);
  }
});

test("rejects past, wrong-duration, outside-hours, break, and misaligned slots", async () => {
  const cases = [
    { slotStart: "2020-01-02T09:00:00+05:30", slotEnd: "2020-01-02T09:30:00+05:30" },
    { slotStart: "2099-01-02T09:00:00+05:30", slotEnd: "2099-01-02T10:00:00+05:30" },
    { slotStart: "2099-01-02T08:30:00+05:30", slotEnd: "2099-01-02T09:00:00+05:30" },
    { slotStart: "2099-01-02T10:00:00+05:30", slotEnd: "2099-01-02T10:30:00+05:30" },
    { slotStart: "2099-01-02T09:15:00+05:30", slotEnd: "2099-01-02T09:45:00+05:30" },
  ];
  for (const [index, body] of cases.entries()) {
    configure({
      availability:
        index === 3
          ? { ...baseAvailability, breaks: [{ startTime: "10:00", endTime: "11:00" }] }
          : baseAvailability,
    });
    const res = response();
    await rescheduleAppointment(request("patient", patientId, body), res);
    assert.equal(res.statusCode, 409);
  }
});

test("rejects unavailable dates and non-zero seconds or milliseconds", async () => {
  configure({
    availability: {
      ...baseAvailability,
      date: new Date("2099-01-03T00:00:00.000Z"),
    },
  });
  const dateRes = response();
  await rescheduleAppointment(
    request("patient", patientId, { slotStart: futureStart, slotEnd: futureEnd }),
    dateRes,
  );
  assert.equal(dateRes.statusCode, 409);

  configure();
  const precisionRes = response();
  await rescheduleAppointment(
    request("patient", patientId, {
      slotStart: "2099-01-02T09:00:01+05:30",
      slotEnd: futureEnd,
    }),
    precisionRes,
  );
  assert.equal(precisionRes.statusCode, 400);
});

test("returns conflict for an already-booked or concurrently changed slot", async () => {
  configure({ updateError: { code: 11000 } });
  const duplicate = response();
  await rescheduleAppointment(
    request("patient", patientId, { slotStart: futureStart, slotEnd: futureEnd }),
    duplicate,
  );
  assert.equal(duplicate.statusCode, 409);

  configure({ updateResult: null });
  const changed = response();
  await rescheduleAppointment(
    request("patient", patientId, { slotStart: futureStart, slotEnd: futureEnd }),
    changed,
  );
  assert.equal(changed.statusCode, 409);
});

test("rejects doctor and admin rescheduling without a documented workflow", async () => {
  configure();
  for (const role of ["doctor", "admin"]) {
    const res = response();
    await rescheduleAppointment(
      request(role, role === "doctor" ? doctorId : "507f1f77bcf86cd799439017", {
        slotStart: futureStart,
        slotEnd: futureEnd,
      }),
      res,
    );
    assert.equal(res.statusCode, 403);
    assert.equal(captured.updates.length, 0);
  }
});

test("returns a generic response for database errors", async () => {
  configure({ findError: new Error("database credentials leaked") });
  const res = response();
  await rescheduleAppointment(
    request("patient", patientId, { slotStart: futureStart, slotEnd: futureEnd }),
    res,
  );
  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, {
    message: "Unable to reschedule appointment.",
  });
  assert.equal(JSON.stringify(res.body).includes("credentials"), false);
});
