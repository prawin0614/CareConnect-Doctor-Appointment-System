const User = require("../models/User");
const { updatePatientProfileSchema } = require("../validators/userValidators");

async function getCurrentUser(req, res) {
  try {
    const user = await User.findById(req.user.id)
      .select("_id name email phone role isActive")
      .lean();

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({
      message: "User profile retrieved successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        ...(user.phone ? { phone: user.phone } : {}),
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to retrieve user profile.",
    });
  }
}

async function updatePatientProfile(req, res) {
  if (req.user.role !== "patient") {
    return res.status(403).json({
      message: "Only patients can update their profile.",
    });
  }

  const validationResult = updatePatientProfileSchema.safeParse(req.body);

  if (!validationResult.success) {
    return res.status(400).json({
      message: "User profile data is invalid.",
      errors: validationResult.error.flatten().fieldErrors,
    });
  }

  try {
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: validationResult.data },
      {
        new: true,
        runValidators: true,
      },
    )
      .select("_id name email phone role isActive")
      .lean();

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({
      message: "User profile updated successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        ...(user.phone ? { phone: user.phone } : {}),
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "Email is already registered.",
      });
    }

    return res.status(500).json({
      message: "Unable to update user profile.",
    });
  }
}

module.exports = { getCurrentUser, updatePatientProfile };
