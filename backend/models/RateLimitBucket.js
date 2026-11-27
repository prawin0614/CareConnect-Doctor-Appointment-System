const mongoose = require("mongoose");

const rateLimitBucketSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },
    count: {
      type: Number,
      required: true,
      default: 0,
    },
    expiresAt: {
      type: Date,
      required: true,
      expires: 0,
    },
  },
  {
    versionKey: false,
  },
);

module.exports =
  mongoose.models.RateLimitBucket ||
  mongoose.model("RateLimitBucket", rateLimitBucketSchema);
