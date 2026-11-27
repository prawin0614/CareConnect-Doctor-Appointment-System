const { z } = require("zod");

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must use HH:mm format.");
const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Availability ID must be a valid ObjectId.");

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Date must be a valid calendar date.");

const breakSchema = z
  .object({
    startTime: timeSchema,
    endTime: timeSchema,
  })
  .strict()
  .superRefine((value, context) => {
    if (value.startTime >= value.endTime) {
      context.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "Break end time must be after its start time.",
      });
    }
  });

const availabilityFields = {
  date: dateSchema,
  startTime: timeSchema,
  endTime: timeSchema,
  slotDuration: z
    .number({ error: "Slot duration is required." })
    .int("Slot duration must be a whole number.")
    .min(5, "Slot duration must be at least 5 minutes.")
    .max(240, "Slot duration must not exceed 240 minutes."),
  breaks: z.array(breakSchema).max(20, "Too many breaks.").default([]),
  status: z.enum(["draft", "published"]),
};

function addWorkingHoursIssues(value, context) {
  if (value.startTime >= value.endTime) {
    context.addIssue({
      code: "custom",
      path: ["endTime"],
      message: "End time must be after start time.",
    });
  }

  const breaks = [...(value.breaks || [])].sort((left, right) =>
    left.startTime.localeCompare(right.startTime),
  );
  for (const [index, currentBreak] of breaks.entries()) {
    if (
      currentBreak.startTime < value.startTime ||
      currentBreak.endTime > value.endTime
    ) {
      context.addIssue({
        code: "custom",
        path: ["breaks", index],
        message: "Break must be inside working hours.",
      });
    }

    const nextBreak = breaks[index + 1];
    if (nextBreak && currentBreak.endTime > nextBreak.startTime) {
      context.addIssue({
        code: "custom",
        path: ["breaks", index + 1],
        message: "Breaks must not overlap.",
      });
    }
  }
}

const availabilitySchema = z
  .object({
    ...availabilityFields,
    status: availabilityFields.status.default("draft"),
  })
  .strict()
  .superRefine(addWorkingHoursIssues);

const availabilityUpdateSchema = z
  .object({
    date: dateSchema.optional(),
    startTime: timeSchema.optional(),
    endTime: timeSchema.optional(),
    slotDuration: availabilityFields.slotDuration.optional(),
    breaks: z.array(breakSchema).max(20, "Too many breaks.").optional(),
    status: z.enum(["draft", "published"]).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one availability field is required.",
  });

module.exports = {
  availabilitySchema,
  availabilityUpdateSchema,
  dateSchema,
  objectIdSchema,
  timeSchema,
};
