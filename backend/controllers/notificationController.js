const {
  listPatientNotifications,
} = require("../services/notificationService");
const { notificationQuerySchema } = require("../validators/notificationValidators");

async function listNotifications(req, res) {
  const validationResult = notificationQuerySchema.safeParse(req.query);
  if (!validationResult.success) {
    return res.status(400).json({
      message: "Notification query parameters are invalid.",
      errors: validationResult.error.flatten().fieldErrors,
    });
  }

  try {
    const { page, limit } = validationResult.data;
    const { notifications, total } = await listPatientNotifications(
      req.user.id,
      page,
      limit,
    );
    return res.status(200).json({
      notifications,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve notifications.",
    });
  }
}

module.exports = { listNotifications };
