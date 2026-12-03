const mongoose = require('mongoose');

const scheduleSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    weekdays: {
      type: [{ type: Number, min: 0, max: 6 }],
      required: true,
      validate: [(days) => days.length > 0 && new Set(days).size === days.length, 'Weekdays must be unique and non-empty'],
    },
    timezone: { type: String, required: true, default: 'UTC' },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true },
);

module.exports = mongoose.models.Schedule || mongoose.model('Schedule', scheduleSchema);
