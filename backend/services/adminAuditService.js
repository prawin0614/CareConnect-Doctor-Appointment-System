const AdminAuditLog = require("../models/AdminAuditLog");

async function createAdminAuditOrRollback({
  adminUserId,
  action,
  resourceType,
  resourceId,
  beforeStatus,
  afterStatus,
  reason,
  rollback,
}) {
  try {
    await AdminAuditLog.create({
      adminUserId,
      action,
      resourceType,
      resourceId,
      beforeStatus,
      afterStatus,
      reason,
    });
    return null;
  } catch (error) {
    console.error(
      `Admin audit logging failed for ${action}:`,
      error.code || "AUDIT_LOG_CREATE_FAILED",
    );

    try {
      await rollback();
      return {
        status: 500,
        body: {
          message: "Administrative action was not completed because audit logging failed.",
        },
      };
    } catch (rollbackError) {
      console.error(
        `Admin audit rollback failed for ${action}:`,
        rollbackError.code || rollbackError.message || "ROLLBACK_FAILED",
      );
      return {
        status: 500,
        body: {
          message: "Administrative action and audit logging are inconsistent.",
        },
      };
    }
  }
}

module.exports = { createAdminAuditOrRollback };
