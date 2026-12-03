const { z } = require('zod');
const { objectId, pagination } = require('./common');

const pairingCodeBody = z.object({
  name: z.string().trim().min(1).max(80),
  platform: z.string().trim().max(80).optional(),
}).strict();
const pairBody = z.object({ pairingCode: z.string().trim().min(32).max(128) }).strict();
const deviceListQuery = pagination.extend({
  status: z.enum(['pending', 'paired']).optional(),
}).strict();
const deviceIdParams = z.object({ id: objectId }).strict();

module.exports = { deviceIdParams, deviceListQuery, pairBody, pairingCodeBody };
