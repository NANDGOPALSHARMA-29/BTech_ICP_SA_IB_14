const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid resource ID');
const idParams = z.object({ id: objectId }).strict();
const pagination = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  skip: z.coerce.number().int().min(0).default(0),
}).strict();

module.exports = { idParams, objectId, pagination };
