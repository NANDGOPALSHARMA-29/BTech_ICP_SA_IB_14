const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    platform: { type: String, trim: true, maxlength: 80, default: 'unknown' },
    status: { type: String, enum: ['pending', 'paired'], default: 'pending', required: true },
    pairingCodeHash: { type: String, select: false },
    pairingCodeExpiresAt: { type: Date },
    pairedAt: { type: Date },
    lastSeenAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, result) {
        delete result.pairingCodeHash;
        delete result.__v;
        return result;
      },
    },
  },
);

deviceSchema.index(
  { pairingCodeExpiresAt: 1 },
  { expireAfterSeconds: 0, partialFilterExpression: { status: 'pending' } },
);
deviceSchema.index(
  { pairingCodeHash: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } },
);

module.exports = mongoose.models.Device || mongoose.model('Device', deviceSchema);
