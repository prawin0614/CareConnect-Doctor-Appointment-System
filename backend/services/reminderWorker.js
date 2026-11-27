const {
  processDueReminder,
} = require("./notificationService");

const DEFAULT_INTERVAL_MS = 30 * 1000;
let intervalHandle = null;
let processing = false;

function getIntervalMs() {
  const configured = Number(process.env.REMINDER_WORKER_INTERVAL_MS);
  return Number.isInteger(configured) && configured >= 1000
    ? configured
    : DEFAULT_INTERVAL_MS;
}

async function processDueReminders() {
  if (processing) {
    return;
  }
  processing = true;
  try {
    await processDueReminder();
  } catch (error) {
    console.error(
      "Reminder worker processing failed:",
      error.code || error.message || "REMINDER_PROCESSING_FAILED",
    );
  } finally {
    processing = false;
  }
}

function isEnabled() {
  return process.env.REMINDER_WORKER_ENABLED !== "false";
}

function startReminderWorker() {
  if (!isEnabled() || intervalHandle) {
    return false;
  }

  void processDueReminders();
  intervalHandle = setInterval(processDueReminders, getIntervalMs());
  intervalHandle.unref?.();
  return true;
}

function stopReminderWorker() {
  if (!intervalHandle) {
    return false;
  }
  clearInterval(intervalHandle);
  intervalHandle = null;
  return true;
}

module.exports = {
  processDueReminders,
  startReminderWorker,
  stopReminderWorker,
};
