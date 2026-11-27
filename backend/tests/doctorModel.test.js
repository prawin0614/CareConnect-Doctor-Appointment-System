const assert = require("node:assert/strict");
const { test } = require("node:test");
const mongoose = require("mongoose");

const Doctor = require("../models/Doctor");

function validDoctorData() {
  return {
    userId: new mongoose.Types.ObjectId(),
    specialtyIds: [new mongoose.Types.ObjectId()],
    qualifications: " MD, Cardiology ",
    registrationNumber: " MED-123456 ",
    experience: 12,
    consultationFee: 1500,
    clinicIds: [new mongoose.Types.ObjectId()],
    bio: " Experienced cardiologist. ",
  };
}

test("defines a doctor profile with the required fields and defaults", () => {
  const doctor = new Doctor(validDoctorData());

  assert.equal(doctor.isAvailable, true);
  assert.equal(doctor.verificationStatus, "pending");
  assert.equal(doctor.qualifications, "MD, Cardiology");
  assert.equal(doctor.registrationNumber, "MED-123456");
  assert.equal(doctor.bio, "Experienced cardiologist.");
  assert.equal(Doctor.schema.options.timestamps, true);
  assert.equal(Doctor.schema.path("createdAt").instance, "Date");
  assert.equal(Doctor.schema.path("updatedAt").instance, "Date");
  assert.equal(doctor.schema.path("userId").options.ref, "User");
  assert.equal(doctor.schema.path("userId").instance, "ObjectId");
  assert.equal(doctor.schema.path("specialtyIds.$").options.ref, "Specialty");
  assert.equal(doctor.schema.path("specialtyIds.$").instance, "ObjectId");
  assert.equal(doctor.schema.path("clinicIds.$").options.ref, "Clinic");
  assert.equal(doctor.schema.path("clinicIds.$").instance, "ObjectId");
});

test("validates a complete doctor profile without a database connection", async () => {
  const doctor = new Doctor(validDoctorData());

  await assert.doesNotReject(() => doctor.validate());
});

test("stores an optional secure doctor photo URL", async () => {
  const photoUrl =
    "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg";
  const doctor = new Doctor({ ...validDoctorData(), photoUrl });

  await assert.doesNotReject(() => doctor.validate());
  assert.equal(doctor.photoUrl, photoUrl);

  const invalidDoctor = new Doctor({
    ...validDoctorData(),
    photoUrl: "http://example.com/photo.jpg",
  });
  await assert.rejects(() => invalidDoctor.validate(), (error) => {
    assert.ok(error.errors.photoUrl);
    return true;
  });
});

test("requires the user reference and required profile fields", async () => {
  const doctor = new Doctor();

  await assert.rejects(() => doctor.validate(), (error) => {
    assert.ok(error instanceof mongoose.Error.ValidationError);
    for (const field of [
      "userId",
      "qualifications",
      "registrationNumber",
      "experience",
      "consultationFee",
    ]) {
      assert.ok(error.errors[field]);
    }
    return true;
  });
});

test("rejects negative experience and consultation fee", async () => {
  const doctor = new Doctor({
    ...validDoctorData(),
    experience: -1,
    consultationFee: -1,
  });

  await assert.rejects(() => doctor.validate(), (error) => {
    assert.ok(error.errors.experience);
    assert.ok(error.errors.consultationFee);
    return true;
  });
});

test("rejects blank required strings after trimming", async () => {
  const doctor = new Doctor({
    ...validDoctorData(),
    qualifications: "   ",
    registrationNumber: "   ",
  });

  await assert.rejects(() => doctor.validate(), (error) => {
    assert.ok(error.errors.qualifications);
    assert.ok(error.errors.registrationNumber);
    return true;
  });
});

test("enforces a unique user index for doctor profiles", () => {
  const userPath = Doctor.schema.path("userId");
  const uniqueIndex = Doctor.schema.indexes().find(([fields, options]) => {
    return fields.userId === 1 && options.unique === true;
  });

  assert.equal(userPath.options.unique, true);
  assert.ok(uniqueIndex);
});

test("does not define password or passwordHash fields", () => {
  assert.equal(Doctor.schema.path("password"), undefined);
  assert.equal(Doctor.schema.path("passwordHash"), undefined);
});

test("rejects unsupported verification statuses", async () => {
  const doctor = new Doctor({
    ...validDoctorData(),
    verificationStatus: "suspended",
  });

  await assert.rejects(() => doctor.validate(), (error) => {
    assert.ok(error.errors.verificationStatus);
    return true;
  });
});
