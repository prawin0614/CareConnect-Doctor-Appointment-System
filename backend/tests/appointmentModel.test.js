const assert = require("node:assert/strict");
const { test } = require("node:test");
const mongoose = require("mongoose");
const Appointment = require("../models/Appointment");

test("defines appointment references, workflow fields and timestamps", () => {
  const appointment = new Appointment({
    patientId: new mongoose.Types.ObjectId(),
    doctorId: new mongoose.Types.ObjectId(),
    clinicId: new mongoose.Types.ObjectId(),
    slotStart: new Date("2099-01-02T09:00:00.000Z"),
    slotEnd: new Date("2099-01-02T09:30:00.000Z"),
    reason: "Annual checkup",
    consultationType: "in-person",
  });

  assert.equal(appointment.status, "REQUESTED");
  assert.deepEqual(Appointment.schema.path("status").enumValues, [
    "REQUESTED",
    "CONFIRMED",
    "CHECKED_IN",
    "IN_CONSULTATION",
    "COMPLETED",
    "CANCELLED",
    "RESCHEDULED",
    "DECLINED",
    "NO_SHOW",
    "PAYMENT_PENDING",
  ]);
  assert.equal(Appointment.schema.path("patientId").options.ref, "User");
  assert.equal(Appointment.schema.path("doctorId").options.ref, "Doctor");
  assert.equal(Appointment.schema.path("clinicId").options.ref, "Clinic");
  assert.equal(Appointment.schema.options.timestamps, true);
});

test("defines a partial unique index for active doctor slots", () => {
  const index = Appointment.schema.indexes().find(
    ([fields, options]) =>
      fields.doctorId === 1 &&
      fields.slotStart === 1 &&
      options.unique === true,
  );

  assert.ok(index);
  assert.deepEqual(index[1].partialFilterExpression, {
    status: {
      $in: [
        "REQUESTED",
        "CONFIRMED",
        "CHECKED_IN",
        "IN_CONSULTATION",
        "PAYMENT_PENDING",
      ],
    },
  });
  assert.equal(
    index[1].partialFilterExpression.status.$in.includes("CANCELLED"),
    false,
  );
  assert.equal(
    index[1].partialFilterExpression.status.$in.includes("RESCHEDULED"),
    false,
  );
});

test("validates appointment workflow fields", async () => {
  const appointment = new Appointment({
    patientId: new mongoose.Types.ObjectId(),
    doctorId: new mongoose.Types.ObjectId(),
    clinicId: new mongoose.Types.ObjectId(),
    slotStart: new Date("2099-01-02T09:00:00.000Z"),
    slotEnd: new Date("2099-01-02T09:30:00.000Z"),
    reason: "x",
    consultationType: "invalid",
  });

  await assert.rejects(() => appointment.validate(), (error) => {
    assert.ok(error.errors.reason);
    assert.ok(error.errors.consultationType);
    return true;
  });
});
