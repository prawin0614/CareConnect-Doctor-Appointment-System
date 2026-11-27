const { DateTime } = require("luxon");

const BUSINESS_TIMEZONE = "Asia/Kolkata";
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidDateInput(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    return false;
  }

  return DateTime.fromISO(value, {
    zone: BUSINESS_TIMEZONE,
  }).isValid;
}

function isValidTimeInput(value) {
  return typeof value === "string" && TIME_PATTERN.test(value);
}

function isValidInstant(value) {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

function toCanonicalDateKey(date) {
  if (!isValidDateInput(date)) {
    return null;
  }

  return DateTime.fromISO(date, { zone: "UTC" }).startOf("day").toJSDate();
}

function getBusinessDate(instant) {
  if (!isValidInstant(instant)) {
    return null;
  }

  return DateTime.fromJSDate(instant, {
    zone: BUSINESS_TIMEZONE,
  }).toISODate();
}

function getBusinessMinutes(instant) {
  if (!isValidInstant(instant)) {
    return null;
  }

  const businessTime = DateTime.fromJSDate(instant, {
    zone: BUSINESS_TIMEZONE,
  });
  return businessTime.hour * 60 + businessTime.minute;
}

function getBusinessWeekday(instant) {
  if (!isValidInstant(instant)) {
    return null;
  }

  return DateTime.fromJSDate(instant, {
    zone: BUSINESS_TIMEZONE,
  }).toFormat("cccc").toLowerCase();
}

function businessDateTimeToUtc(date, time) {
  if (!isValidDateInput(date) || !isValidTimeInput(time)) {
    return null;
  }

  const businessDateTime = DateTime.fromISO(`${date}T${time}`, {
    zone: BUSINESS_TIMEZONE,
  });
  return businessDateTime.isValid ? businessDateTime.toUTC().toJSDate() : null;
}

function getCurrentBusinessDate(now = new Date()) {
  return getBusinessDate(now);
}

function getCurrentBusinessMinutes(now = new Date()) {
  return getBusinessMinutes(now);
}

function isSlotGridAligned(
  startMinutes,
  availabilityStartMinutes,
  slotDuration,
) {
  if (
    !Number.isInteger(startMinutes) ||
    !Number.isInteger(availabilityStartMinutes) ||
    !Number.isInteger(slotDuration) ||
    startMinutes < 0 ||
    startMinutes > 1439 ||
    availabilityStartMinutes < 0 ||
    availabilityStartMinutes > 1439 ||
    slotDuration <= 0
  ) {
    return false;
  }

  return (
    startMinutes >= availabilityStartMinutes &&
    (startMinutes - availabilityStartMinutes) % slotDuration === 0
  );
}

module.exports = {
  BUSINESS_TIMEZONE,
  businessDateTimeToUtc,
  getBusinessDate,
  getBusinessMinutes,
  getBusinessWeekday,
  getCurrentBusinessDate,
  getCurrentBusinessMinutes,
  isSlotGridAligned,
  toCanonicalDateKey,
};
