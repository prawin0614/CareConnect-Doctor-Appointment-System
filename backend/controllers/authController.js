const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { registerSchema } = require("../validators/authValidators");

async function register(req, res) {
  const validationResult = registerSchema.safeParse(req.body);

  if (!validationResult.success) {
    const fieldErrors = validationResult.error.flatten().fieldErrors;

    return res.status(400).json({
      message: "Registration data is invalid.",
      errors: fieldErrors,
    });
  }

  const { name, email, phone, password, role = "patient" } = validationResult.data;

  try {
    const existingUser = await User.findOne({ email }).select("_id").lean();

    if (existingUser) {
      return res.status(409).json({
        message: "Email is already registered.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      phone,
      passwordHash,
      role,
    });

    return res.status(201).json({
      message: "User registered successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to register user.",
    });
  }
}

module.exports = { register };
