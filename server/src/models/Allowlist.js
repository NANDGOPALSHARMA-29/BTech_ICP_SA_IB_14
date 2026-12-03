const mongoose = require('mongoose');

const allowlistSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    apps: { type: [String], default: [] },
    domains: { type: [String], default: [] },
  },
  { timestamps: true },
);

module.exports = mongoose.models.Allowlist || mongoose.model('Allowlist', allowlistSchema);
