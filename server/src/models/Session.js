const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    deviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Device', required: true },
    startedAt: { type: Date, required: true, default: Date.now },
    endedAt: { type: Date },
    plannedDurationMinutes: { type: Number, required: true, min: 1, max: 1440 },
    status: { type: String, enum: ['active', 'completed', 'cancelled'], default: 'active', required: true },
  },
  { timestamps: true },
);

sessionSchema.index(
  { deviceId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } },
);
sessionSchema.index({ userId: 1, startedAt: -1 });

module.exports = mongoose.models.Session || mongoose.model('Session', sessionSchema);
