const assert = require("node:assert/strict");
const { test } = require("node:test");
const mongoose = require("mongoose");
const DoctorAvailability = require("../models/DoctorAvailability");

const doctorId = new mongoose.Types.ObjectId();

function validAvailability(overrides = {}) {
  return {
    doctorId,
    date: new Date("2026-12-01T00:00:00.000Z"),
    startTime: "09:00",
    endTime: "17:00",
    slotDuration: 30,
    breaks: [{ startTime: "12:00", endTime: "13:00" }],
    ...overrides,
  };
}

test("defines availability fields, reference, defaults and timestamps", () => {
  const availability = new DoctorAvailability(validAvailability());

  assert.equal(availability.doctorId.toString(), doctorId.toString());
  assert.equal(DoctorAvailability.schema.path("doctorId").options.ref, "Doctor");
  assert.deepEqual(availability.breaks[0].toObject(), {
    startTime: "12:00",
    endTime: "13:00",
  });
  assert.equal(availability.status, "draft");
  assert.equal(DoctorAvailability.schema.options.timestamps, true);
});

test("validates time formats, slot duration and required fields", async () => {
  const availability = new DoctorAvailability(
    validAvailability({
      startTime: "bad",
      endTime: "25:00",
      slotDuration: 4,
    }),
  );

  await assert.rejects(() => availability.validate(), (error) => {
    assert.ok(error.errors.startTime);
    assert.ok(error.errors.endTime);
    assert.ok(error.errors.slotDuration);
    return true;
  });
});

test("defines a unique doctor/date index", () => {
  const uniqueIndex = DoctorAvailability.schema.indexes().find(
    ([fields, options]) =>
      fields.doctorId === 1 && fields.date === 1 && options.unique === true,
  );

  assert.ok(uniqueIndex);
});
