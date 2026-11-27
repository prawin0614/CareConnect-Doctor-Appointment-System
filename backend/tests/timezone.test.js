const assert = require("node:assert/strict");
const { test } = require("node:test");

const {
  BUSINESS_TIMEZONE,
  businessDateTimeToUtc,
  getBusinessDate,
  getBusinessMinutes,
  getCurrentBusinessDate,
  getCurrentBusinessMinutes,
  isSlotGridAligned,
  toCanonicalDateKey,
} = require("../utils/timezone");

test("uses Asia/Kolkata and converts 09:00 IST to 03:30 UTC", () => {
  assert.equal(BUSINESS_TIMEZONE, "Asia/Kolkata");

  const utcInstant = businessDateTimeToUtc("2026-12-01", "09:00");

  assert.equal(utcInstant.toISOString(), "2026-12-01T03:30:00.000Z");
});

test("converts UTC instants to the Asia/Kolkata business date and minutes", () => {
  const utcInstant = new Date("2026-12-01T03:30:00.000Z");

  assert.equal(getBusinessDate(utcInstant), "2026-12-01");
  assert.equal(getBusinessMinutes(utcInstant), 540);
});

test("preserves Asia/Kolkata dates across UTC midnight boundaries", () => {
  assert.equal(
    getBusinessDate(new Date("2026-11-30T19:00:00.000Z")),
    "2026-12-01",
  );
  assert.equal(
    getBusinessDate(new Date("2026-12-01T18:29:59.999Z")),
    "2026-12-01",
  );
  assert.equal(
    getBusinessDate(new Date("2026-12-01T18:30:00.000Z")),
    "2026-12-02",
  );
});

test("converts business dates to the existing UTC-midnight date key", () => {
  const dateKey = toCanonicalDateKey("2026-12-01");

  assert.equal(dateKey.toISOString(), "2026-12-01T00:00:00.000Z");
});

test("returns null for invalid dates, times and instants", () => {
  assert.equal(toCanonicalDateKey("2026-02-30"), null);
  assert.equal(businessDateTimeToUtc("2026-12-01", "25:00"), null);
  assert.equal(businessDateTimeToUtc("not-a-date", "09:00"), null);
  assert.equal(getBusinessDate(new Date("invalid")), null);
  assert.equal(getBusinessMinutes(new Date("invalid")), null);
});

test("gets the current business date and minutes from a supplied instant", () => {
  const now = new Date("2026-12-01T03:30:00.000Z");

  assert.equal(getCurrentBusinessDate(now), "2026-12-01");
  assert.equal(getCurrentBusinessMinutes(now), 540);
});

test("checks slot-grid alignment and safely rejects invalid durations", () => {
  assert.equal(isSlotGridAligned(540, 540, 30), true);
  assert.equal(isSlotGridAligned(570, 540, 30), true);
  assert.equal(isSlotGridAligned(555, 540, 30), false);
  assert.equal(isSlotGridAligned(540, 540, 0), false);
  assert.equal(isSlotGridAligned(540, 540, 30.5), false);
  assert.equal(isSlotGridAligned(540, 1500, 30), false);
});
