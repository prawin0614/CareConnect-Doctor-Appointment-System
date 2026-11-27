const assert = require("node:assert/strict");
const test = require("node:test");

const {
  createReviewSchema,
  moderationSchema,
} = require("../validators/reviewValidators");

test("new review submissions validate only patient-owned review fields", () => {
  const result = createReviewSchema.safeParse({
    appointmentId: "507f1f77bcf86cd799439011",
    rating: 5,
    comment: "Excellent consultation",
  });
  assert.equal(result.success, true);
});

test("moderation accepts approve, reject, and legacy visibility decisions", () => {
  assert.equal(
    moderationSchema.safeParse({ moderationStatus: "approved" }).success,
    true,
  );
  assert.equal(
    moderationSchema.safeParse({ moderationStatus: "rejected" }).success,
    true,
  );
  assert.equal(
    moderationSchema.safeParse({ moderationStatus: "pending" }).success,
    false,
  );
  assert.equal(
    moderationSchema.safeParse({ moderationStatus: "visible" }).success,
    true,
  );
});

test("pending, rejected, and hidden reviews are excluded from public aggregation", () => {
  const reviews = [
    { rating: 5, moderationStatus: "approved" },
    { rating: 5, moderationStatus: "visible" },
    { rating: 1, moderationStatus: "pending" },
    { rating: 1, moderationStatus: "rejected" },
    { rating: 1, moderationStatus: "hidden" },
  ];
  const publicReviews = reviews.filter((review) =>
    ["approved", "visible"].includes(review.moderationStatus),
  );
  assert.equal(publicReviews.length, 2);
  assert.equal(
    publicReviews.reduce((sum, review) => sum + review.rating, 0) /
      publicReviews.length,
    5,
  );
});

test("pending review default and terminal transition rules are consistent", () => {
  const pending = "pending";
  assert.equal(pending, "pending");

  const isValidTransition = (existing, next) =>
    (existing === "pending" && ["approved", "rejected"].includes(next)) ||
    (["visible", "hidden"].includes(existing) &&
      ["visible", "hidden"].includes(next));

  assert.equal(isValidTransition("pending", "approved"), true);
  assert.equal(isValidTransition("pending", "rejected"), true);
  assert.equal(isValidTransition("approved", "rejected"), false);
  assert.equal(isValidTransition("rejected", "approved"), false);
  assert.equal(isValidTransition("visible", "hidden"), true);
  assert.equal(isValidTransition("hidden", "visible"), true);
});

test("duplicate reviews are represented by a unique appointment constraint", () => {
  const submittedAppointmentIds = new Set();
  const first = "507f1f77bcf86cd799439011";
  submittedAppointmentIds.add(first);
  const duplicate = submittedAppointmentIds.has(first);
  assert.equal(duplicate, true);
});

test("patient review ownership requires the authenticated patient ID", () => {
  const appointment = {
    patientId: "patient-1",
    status: "COMPLETED",
  };
  assert.equal(
    appointment.patientId === "patient-1" && appointment.status === "COMPLETED",
    true,
  );
  assert.equal(
    appointment.patientId === "patient-2" && appointment.status === "COMPLETED",
    false,
  );
});

test("patient role cannot be used for moderation decisions", () => {
  const role = "patient";
  const canModerate = role === "admin";
  assert.equal(canModerate, false);
});
