const { z } = require("zod");

const appointmentStatusUpdateSchema = z
  .object({
    status: z.enum([
      "CONFIRMED",
      "DECLINED",
      "CHECKED_IN",
      "IN_CONSULTATION",
      "COMPLETED",
      "NO_SHOW",
    ]),
  })
  .strict();

module.exports = { appointmentStatusUpdateSchema };
