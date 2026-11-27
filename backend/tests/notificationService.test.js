const assert = require("node:assert/strict");
const { after, afterEach, test } = require("node:test");

const modelPaths = [
  require.resolve("../models/Appointment"),
  require.resolve("../models/Notification"),
];
const originals = new Map(
  modelPaths.map((path) => [path, require.cache[path]]),
);
const mockAppointment = {};
const mockNotification = { db: { readyState: 1 } };
require.cache[modelPaths[0]] = {
  id: modelPaths[0],
  filename: modelPaths[0],
  loaded: true,
  exports: mockAppointment,
};
require.cache[modelPaths[1]] = {
  id: modelPaths[1],
  filename: modelPaths[1],
  loaded: true,
  exports: mockNotification,
};

const {
  appointmentIsEligible,
  invalidateAppointmentReminders,
  processDueReminder,
  scheduleAppointmentReminders,
} = require("../services/notificationService");
const {
  resetNotificationProvider,
  setNotificationProvider,
} = require("../services/notificationProvider");

const patientId = "507f1f77bcf86cd799439011";
const appointmentId = "507f1f77bcf86cd799439012";
const appointment = {
  _id: appointmentId,
  patientId,
  slotStart: new Date("2099-01-02T03:30:00.000Z"),
  slotEnd: new Date("2099-01-02T04:00:00.000Z"),
  status: "CONFIRMED",
};
const captured = { updates: [], claims: [], invalidations: [] };

function query(result, error) {
  const chain = {
    select() {
      return chain;
    },
    sort() {
      return chain;
    },
    skip() {
      return chain;
    },
    limit() {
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

function configure({
  existingAppointment = appointment,
  claimResults = [],
  providerError,
} = {}) {
  mockNotification.updateOne = async (filter, update) => {
    captured.updates.push({ filter, update });
    if (update.$set.status === "obsolete") {
      captured.invalidations.push({ filter, update });
    }
    return { acknowledged: true };
  };
  mockNotification.updateMany = async (filter, update) => {
    captured.invalidations.push({ filter, update });
    return { acknowledged: true };
  };
  mockNotification.findOneAndUpdate = (filter, update) => {
    captured.claims.push({ filter, update });
    return query(claimResults.shift() || null);
  };
  mockAppointment.findOne = (filter) =>
    query(
      existingAppointment &&
        String(existingAppointment._id) === String(filter._id) &&
        String(existingAppointment.patientId) === String(filter.patientId)
        ? existingAppointment
        : null,
    );
  setNotificationProvider({
    async send() {
      if (providerError) {
        throw providerError;
      }
    },
  });
}

afterEach(() => {
  for (const key of Object.keys(mockAppointment)) {
    delete mockAppointment[key];
  }
  for (const key of Object.keys(mockNotification)) {
    if (key !== "db") {
      delete mockNotification[key];
    }
  }
  captured.updates.length = 0;
  captured.claims.length = 0;
  captured.invalidations.length = 0;
  resetNotificationProvider();
});

after(() => {
  delete require.cache[require.resolve("../services/notificationService")];
  delete require.cache[require.resolve("../services/notificationProvider")];
  for (const [path, original] of originals) {
    if (original) {
      require.cache[path] = original;
    } else {
      delete require.cache[path];
    }
  }
});

test("identifies only eligible upcoming appointments", () => {
  assert.equal(appointmentIsEligible(appointment), true);
  assert.equal(
    appointmentIsEligible({ ...appointment, status: "CANCELLED" }),
    false,
  );
  assert.equal(
    appointmentIsEligible({ ...appointment, status: "COMPLETED" }),
    false,
  );
  assert.equal(
    appointmentIsEligible({ ...appointment, slotStart: "invalid" }),
    false,
  );
});

test("schedules one durable reminder per interval and is duplicate-safe", async () => {
  configure();
  await scheduleAppointmentReminders(appointment);
  await scheduleAppointmentReminders(appointment);

  assert.equal(captured.updates.length, 4);
  assert.deepEqual(captured.updates[0].filter, {
    appointmentId,
    reminderType: "24h",
  });
  assert.equal(captured.updates[1].filter.reminderType, "1h");
});

test("uses IST correctly at a UTC date boundary", async () => {
  configure();
  const boundaryAppointment = {
    ...appointment,
    slotStart: new Date("2099-01-01T19:00:00.000Z"),
    slotEnd: new Date("2099-01-01T19:30:00.000Z"),
  };

  assert.equal(appointmentIsEligible(boundaryAppointment), true);
  await scheduleAppointmentReminders(boundaryAppointment);
  assert.equal(captured.updates[0].update.$set.appointmentSlotStart, boundaryAppointment.slotStart);
});

test("invalidates pending reminders without changing the appointment", async () => {
  configure();
  await invalidateAppointmentReminders(appointmentId);

  assert.deepEqual(captured.invalidations[0].filter, {
    appointmentId,
    status: { $in: ["pending", "processing"] },
  });
  assert.deepEqual(captured.invalidations[0].update, {
    $set: { status: "obsolete", lockedAt: null },
  });
});

test("claims one due reminder and sends a provider-independent payload", async () => {
  let sent;
  const reminder = {
    _id: "notification-1",
    appointmentId,
    recipientId: patientId,
    appointmentSlotStart: appointment.slotStart,
    scheduledFor: new Date("2099-01-01T03:30:00.000Z"),
    reminderType: "24h",
    attempts: 1,
  };
  configure({ claimResults: [reminder] });
  setNotificationProvider({
    async send(notification) {
      sent = notification;
    },
  });

  const result = await processDueReminder(new Date("2099-01-01T04:00:00.000Z"));

  assert.equal(result.status, "sent");
  assert.equal(sent.idempotencyKey, "notification-1");
  assert.deepEqual(sent.payload, {
    appointmentId,
    reminderType: "24h",
    scheduledFor: reminder.scheduledFor.toISOString(),
    appointmentSlotStart: appointment.slotStart.toISOString(),
  });
  assert.equal(sent.payload.patientId, undefined);
});

test("obsolete reminders are not delivered after cancellation or rescheduling", async () => {
  const reminder = {
    _id: "notification-2",
    appointmentId,
    recipientId: patientId,
    appointmentSlotStart: appointment.slotStart,
    scheduledFor: new Date("2099-01-01T03:30:00.000Z"),
    reminderType: "1h",
    attempts: 1,
  };
  configure({
    existingAppointment: { ...appointment, status: "CANCELLED" },
    claimResults: [reminder],
  });

  const result = await processDueReminder(new Date("2099-01-01T04:00:00.000Z"));

  assert.equal(result.status, "obsolete");
  assert.equal(captured.invalidations.length, 1);
});

test("provider failures are recorded for retry and never reported as sent", async () => {
  configure({
    claimResults: [
      {
        _id: "notification-3",
        appointmentId,
        recipientId: patientId,
        appointmentSlotStart: appointment.slotStart,
        scheduledFor: new Date("2099-01-01T03:30:00.000Z"),
        reminderType: "1h",
        attempts: 1,
      },
    ],
    providerError: Object.assign(new Error("provider unavailable"), {
      code: "PROVIDER_UNAVAILABLE",
    }),
  });

  const result = await processDueReminder(new Date("2099-01-01T04:00:00.000Z"));

  assert.equal(result.status, "failed");
  assert.equal(captured.updates.at(-1).update.$set.status, "pending");
  assert.equal(captured.updates.at(-1).update.$set.lastErrorCode, "PROVIDER_UNAVAILABLE");
});

test("concurrent workers cannot both claim the same reminder", async () => {
  const reminder = {
    _id: "notification-4",
    appointmentId,
    recipientId: patientId,
    appointmentSlotStart: appointment.slotStart,
    scheduledFor: new Date("2099-01-01T03:30:00.000Z"),
    reminderType: "1h",
    attempts: 1,
  };
  configure({ claimResults: [reminder, null] });
  let sends = 0;
  setNotificationProvider({
    async send() {
      sends += 1;
    },
  });

  const results = await Promise.all([
    processDueReminder(new Date("2099-01-01T04:00:00.000Z")),
    processDueReminder(new Date("2099-01-01T04:00:00.000Z")),
  ]);

  assert.equal(sends, 1);
  assert.equal(results.filter((result) => result.status === "sent").length, 1);
  assert.equal(results.filter((result) => result.status === "empty").length, 1);
});
