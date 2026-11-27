const assert = require("node:assert/strict");
const { test } = require("node:test");
const mongoose = require("mongoose");

const Specialty = require("../models/Specialty");

function validSpecialtyData() {
  return {
    name: " Cardiology ",
    description: " Conditions affecting the heart and blood vessels. ",
  };
}

test("creates a valid specialty with required fields", async () => {
  const specialty = new Specialty(validSpecialtyData());

  await assert.doesNotReject(() => specialty.validate());
  assert.equal(specialty.name, "Cardiology");
  assert.equal(
    specialty.description,
    "Conditions affecting the heart and blood vessels.",
  );
});

test("requires a specialty name", async () => {
  const specialty = new Specialty({ description: "A specialty." });

  await assert.rejects(() => specialty.validate(), (error) => {
    assert.ok(error instanceof mongoose.Error.ValidationError);
    assert.ok(error.errors.name);
    return true;
  });
});

test("rejects a blank specialty name after trimming", async () => {
  const specialty = new Specialty({ name: "   " });

  await assert.rejects(() => specialty.validate(), (error) => {
    assert.ok(error.errors.name);
    return true;
  });
});

test("trims the name and validates its length", async () => {
  const specialty = new Specialty({
    name: ` ${"A".repeat(101)} `,
  });

  assert.equal(specialty.name.length, 101);
  await assert.rejects(() => specialty.validate(), (error) => {
    assert.ok(error.errors.name);
    return true;
  });
});

test("trims the description and rejects an overlong description", async () => {
  const specialty = new Specialty({
    name: "Neurology",
    description: ` ${"D".repeat(1001)} `,
  });

  assert.equal(specialty.description.length, 1001);
  await assert.rejects(() => specialty.validate(), (error) => {
    assert.ok(error.errors.description);
    return true;
  });

  const trimmedSpecialty = new Specialty({
    name: "Oncology",
    description: " Cancer care ",
  });
  await assert.doesNotReject(() => trimmedSpecialty.validate());
  assert.equal(trimmedSpecialty.description, "Cancer care");
});

test("defaults active to true", () => {
  const specialty = new Specialty({ name: "Dermatology" });

  assert.equal(specialty.active, true);
});

test("supports explicitly inactive specialties", async () => {
  const specialty = new Specialty({
    name: "Pediatrics",
    active: false,
  });

  await assert.doesNotReject(() => specialty.validate());
  assert.equal(specialty.active, false);
});

test("enables timestamps", () => {
  assert.equal(Specialty.schema.options.timestamps, true);
  assert.equal(Specialty.schema.path("createdAt").instance, "Date");
  assert.equal(Specialty.schema.path("updatedAt").instance, "Date");
});

test("enforces a unique name index", () => {
  const namePath = Specialty.schema.path("name");
  const uniqueIndex = Specialty.schema.indexes().find(([fields, options]) => {
    return fields.name === 1 && options.unique === true;
  });

  assert.equal(namePath.options.unique, true);
  assert.ok(uniqueIndex);
});
