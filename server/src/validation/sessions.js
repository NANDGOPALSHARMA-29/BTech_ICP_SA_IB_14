const { z } = require('zod');
const { objectId, pagination } = require('./common');

const createSessionBody = z.object({
  deviceId: objectId,
  plannedDurationMinutes: z.number().int().min(1).max(1440),
}).strict();
const patchSessionBody = z.object({
  status: z.enum(['completed', 'cancelled']).optional(),
  plannedDurationMinutes: z.number().int().min(1).max(1440).optional(),
}).strict().refine((body) => Object.keys(body).length > 0, 'At least one field is required');
const sessionListQuery = pagination.extend({
  status: z.enum(['active', 'completed', 'cancelled']).optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
}).strict().refine((query) => !query.from || !query.to || new Date(query.from) <= new Date(query.to), {
  message: '`from` must be earlier than or equal to `to`',
});
const sessionIdParams = z.object({ id: objectId }).strict();

module.exports = { createSessionBody, patchSessionBody, sessionIdParams, sessionListQuery };
