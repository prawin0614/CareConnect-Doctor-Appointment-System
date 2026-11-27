const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Appointment = require("../models/Appointment");

async function getDashboardSummary(req, res) {
  try {
    const [
      totalPatients,
      activeDoctors,
      pendingDoctors,
      appointmentStatusCounts,
      cancellationCount,
    ] = await Promise.all([
      User.countDocuments({ role: "patient" }),
      Doctor.aggregate([
        { $match: { verificationStatus: "approved" } },
        {
          $lookup: {
            from: "users",
            localField: "userId",
            foreignField: "_id",
            as: "user",
          },
        },
        { $unwind: "$user" },
        {
          $match: {
            "user.role": "doctor",
            "user.isActive": true,
          },
        },
        { $count: "count" },
      ]),
      Doctor.countDocuments({ verificationStatus: "pending" }),
      Appointment.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Appointment.countDocuments({ status: "CANCELLED" }),
    ]);

    const appointmentsByStatus = Object.fromEntries(
      appointmentStatusCounts.map((entry) => [entry._id, entry.count]),
    );

    return res.status(200).json({
      dashboard: {
        totalPatients,
        activeDoctors: activeDoctors[0]?.count || 0,
        pendingDoctors,
        appointmentsByStatus,
        cancellationCount,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve admin dashboard summary.",
    });
  }
}

module.exports = { getDashboardSummary };
