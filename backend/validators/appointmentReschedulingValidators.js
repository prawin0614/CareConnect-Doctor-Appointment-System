const { z } = require("zod");

const rescheduleSchema = z
  .object({
    slotStart: z.string().datetime({ offset: true }),
    slotEnd: z.string().datetime({ offset: true }),
  })
  .strict();

module.exports = { rescheduleSchema };
