const Appointment = require("../models/Appointment");
const Review = require("../models/Review");
const { createAdminAuditOrRollback } = require("../services/adminAuditService");
const {
  createReviewSchema,
  moderationSchema,
  objectIdSchema,
} = require("../validators/reviewValidators");

const reviewProjection =
  "_id appointmentId patientId doctorId rating comment moderationStatus moderatedBy moderatedAt moderationAction createdAt updatedAt";

function safeReview(review) {
  return {
    id: review._id,
    appointmentId: review.appointmentId,
    doctorId: review.doctorId,
    rating: review.rating,
    ...(review.comment !== undefined ? { comment: review.comment } : {}),
    moderationStatus: review.moderationStatus,
    ...(review.moderatedBy ? { moderatedBy: review.moderatedBy } : {}),
    ...(review.moderatedAt ? { moderatedAt: review.moderatedAt } : {}),
    ...(review.moderationAction ? { moderationAction: review.moderationAction } : {}),
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

async function createReview(req, res) {
  const validationResult = createReviewSchema.safeParse(req.body);
  if (!validationResult.success) {
    return res.status(400).json({
      message: "Review data is invalid.",
      errors: validationResult.error.flatten().fieldErrors,
    });
  }

  const { appointmentId, rating, comment } = validationResult.data;
  try {
    const appointment = await Appointment.findOne({
      _id: appointmentId,
      patientId: req.user.id,
      status: "COMPLETED",
    })
      .select("_id patientId doctorId status")
      .lean();
    if (!appointment) {
      return res.status(409).json({
        message: "A review requires a completed appointment owned by the patient.",
      });
    }

    const review = await Review.create({
      appointmentId: appointment._id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      rating,
      moderationStatus: "pending",
      ...(comment !== undefined ? { comment } : {}),
    });

    return res.status(201).json({
      message: "Review submitted successfully.",
      review: safeReview(review),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "A review already exists for this appointment.",
      });
    }
    return res.status(500).json({
      message: "Unable to submit review.",
    });
  }
}

async function listMyReviews(req, res) {
  try {
    const reviews = await Review.find({ patientId: req.user.id })
      .sort({ createdAt: -1, _id: -1 })
      .select(reviewProjection)
      .lean();
    return res.status(200).json({
      reviews: reviews.map(safeReview),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve reviews.",
    });
  }
}

async function listAdminReviews(req, res) {
  const status = req.query.moderationStatus;
  if (
    status !== undefined &&
    status !== "pending" &&
    status !== "approved" &&
    status !== "rejected" &&
    status !== "visible" &&
    status !== "hidden"
  ) {
    return res.status(400).json({
      message: "Review moderation status is invalid.",
    });
  }

  try {
    const filter = status ? { moderationStatus: status } : {};
    const reviews = await Review.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .select(reviewProjection)
      .lean();
    return res.status(200).json({
      reviews: reviews.map(safeReview),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve reviews.",
    });
  }
}

async function moderateReview(req, res) {
  const reviewIdResult = objectIdSchema.safeParse(req.params.reviewId);
  const moderationResult = moderationSchema.safeParse(req.body);
  if (!reviewIdResult.success || !moderationResult.success) {
    return res.status(400).json({
      message: "Review moderation data is invalid.",
      errors: {
        ...(reviewIdResult.success
          ? {}
          : { reviewId: reviewIdResult.error.issues.map((issue) => issue.message) }),
        ...(moderationResult.success
          ? {}
          : moderationResult.error.flatten().fieldErrors),
      },
    });
  }

  try {
    const existing = await Review.findById(reviewIdResult.data)
      .select(reviewProjection)
      .lean();
    if (!existing) {
      return res.status(404).json({ message: "Review not found." });
    }
    const nextStatus = moderationResult.data.moderationStatus;
    const isPendingDecision =
      existing.moderationStatus === "pending" &&
      (nextStatus === "approved" || nextStatus === "rejected");
    const isLegacyVisibilityTransition =
      (existing.moderationStatus === "visible" ||
        existing.moderationStatus === "hidden") &&
      (nextStatus === "visible" || nextStatus === "hidden");
    if (!isPendingDecision && !isLegacyVisibilityTransition) {
      return res.status(409).json({
        message: "Review moderation transition is not permitted.",
      });
    }
    const moderatedAt = new Date();
    const review = await Review.findOneAndUpdate(
      {
        _id: reviewIdResult.data,
        moderationStatus: existing.moderationStatus,
        updatedAt: existing.updatedAt,
      },
      {
        $set: {
          moderationStatus: nextStatus,
          moderatedBy: req.user.id,
          moderatedAt,
          moderationAction: nextStatus,
        },
      },
      { new: true, runValidators: true },
    )
      .select(reviewProjection)
      .lean();
    if (!review) {
      return res.status(409).json({ message: "Review changed concurrently." });
    }
    const auditFailure = await createAdminAuditOrRollback({
      adminUserId: req.user.id,
      action: "REVIEW_MODERATION_UPDATED",
      resourceType: "Review",
      resourceId: review._id,
      beforeStatus: existing.moderationStatus,
      afterStatus: review.moderationStatus,
      reason: "Administrative review moderation.",
      rollback: async () => {
        const rolledBack = await Review.findOneAndUpdate(
          {
            _id: review._id,
            moderationStatus: nextStatus,
            updatedAt: review.updatedAt,
          },
          {
            $set: {
              moderationStatus: existing.moderationStatus,
              moderatedBy: existing.moderatedBy ?? null,
              moderatedAt: existing.moderatedAt ?? null,
              moderationAction: existing.moderationAction ?? null,
            },
          },
          { new: true, runValidators: true },
        );
        if (!rolledBack) {
          throw new Error("Review changed before audit rollback.");
        }
      },
    });
    if (auditFailure) {
      return res.status(auditFailure.status).json(auditFailure.body);
    }
    return res.status(200).json({
      message: "Review moderation updated successfully.",
      review: safeReview(review),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to moderate review.",
    });
  }
}

module.exports = {
  createReview,
  listMyReviews,
  listAdminReviews,
  moderateReview,
};
