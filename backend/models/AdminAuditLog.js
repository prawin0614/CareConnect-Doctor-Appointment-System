const mongoose = require("mongoose");

const adminAuditLogSchema = new mongoose.Schema(
  {
    adminUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    resourceType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    beforeStatus: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    afterStatus: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  },
);

adminAuditLogSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });
adminAuditLogSchema.index({ adminUserId: 1, createdAt: -1 });

module.exports = mongoose.model("AdminAuditLog", adminAuditLogSchema);
