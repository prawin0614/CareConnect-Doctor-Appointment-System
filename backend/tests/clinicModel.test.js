const assert = require("node:assert/strict");
const { test } = require("node:test");
const mongoose = require("mongoose");

const Clinic = require("../models/Clinic");

function validClinicData() {
  return {
    name: " Downtown Medical Center ",
    address: " 12 Main Street ",
    city: " Chennai ",
    postalCode: " 600001 ",
    latitude: 13.0827,
    longitude: 80.2707,
    openingHours: {
      monday: { open: "09:00", close: "17:00" },
      friday: { open: "09:00", close: "15:00" },
    },
  };
}

test("creates a valid clinic with required fields", async () => {
  const clinic = new Clinic(validClinicData());

  await assert.doesNotReject(() => clinic.validate());
  assert.equal(clinic.name, "Downtown Medical Center");
  assert.equal(clinic.address, "12 Main Street");
  assert.equal(clinic.city, "Chennai");
  assert.equal(clinic.postalCode, "600001");
  assert.equal(clinic.openingHours.monday.open, "09:00");
});

test("requires name, address, city, and postalCode", async () => {
  const clinic = new Clinic();

  await assert.rejects(() => clinic.validate(), (error) => {
    assert.ok(error instanceof mongoose.Error.ValidationError);
    for (const field of ["name", "address", "city", "postalCode"]) {
      assert.ok(error.errors[field]);
    }
    return true;
  });
});

test("trims required string fields", () => {
  const clinic = new Clinic(validClinicData());

  assert.equal(clinic.name, "Downtown Medical Center");
  assert.equal(clinic.address, "12 Main Street");
  assert.equal(clinic.city, "Chennai");
  assert.equal(clinic.postalCode, "600001");
});

test("validates string length limits", async () => {
  const clinic = new Clinic({
    ...validClinicData(),
    name: "N".repeat(201),
    address: "A".repeat(501),
    city: "C".repeat(101),
    postalCode: "P".repeat(21),
  });

  await assert.rejects(() => clinic.validate(), (error) => {
    for (const field of ["name", "address", "city", "postalCode"]) {
      assert.ok(error.errors[field]);
    }
    return true;
  });
});

test("accepts coordinate boundary values", async () => {
  const clinic = new Clinic({
    ...validClinicData(),
    latitude: -90,
    longitude: 180,
  });

  await assert.doesNotReject(() => clinic.validate());
});

test("rejects coordinates outside valid boundaries", async () => {
  const clinic = new Clinic({
    ...validClinicData(),
    latitude: 90.01,
    longitude: -180.01,
  });

  await assert.rejects(() => clinic.validate(), (error) => {
    assert.ok(error.errors.latitude);
    assert.ok(error.errors.longitude);
    return true;
  });
});

test("validates opening-hours time values", async () => {
  const clinic = new Clinic({
    ...validClinicData(),
    openingHours: {
      monday: { open: "9:00", close: "25:00" },
    },
  });

  await assert.rejects(() => clinic.validate(), (error) => {
    assert.ok(error.errors["openingHours.monday.open"]);
    assert.ok(error.errors["openingHours.monday.close"]);
    return true;
  });
});

test("requires both times when a weekday schedule is provided", async () => {
  const clinic = new Clinic({
    ...validClinicData(),
    openingHours: {
      monday: { open: "09:00" },
    },
  });

  await assert.rejects(() => clinic.validate(), (error) => {
    assert.ok(error.errors["openingHours.monday.close"]);
    return true;
  });
});

test("enables timestamps", () => {
  assert.equal(Clinic.schema.options.timestamps, true);
  assert.equal(Clinic.schema.path("createdAt").instance, "Date");
  assert.equal(Clinic.schema.path("updatedAt").instance, "Date");
});
