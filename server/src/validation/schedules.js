const { z } = require('zod');
const { objectId } = require('./common');

const timezone = z.string().min(1).max(64).refine((value) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, 'Timezone must be a valid IANA timezone');
const scheduleFields = {
  name: z.string().trim().min(1).max(80),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour HH:mm time'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour HH:mm time'),
  weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7)
    .refine((days) => new Set(days).size === days.length, 'Weekdays must not contain duplicates'),
  timezone,
  enabled: z.boolean(),
};
const createScheduleBody = z.object({
  ...scheduleFields,
  timezone: timezone.default('UTC'),
  enabled: z.boolean().default(true),
}).strict();
const patchScheduleBody = z.object(
  Object.fromEntries(Object.entries(scheduleFields).map(([key, schema]) => [key, schema.optional()])),
).strict().refine((body) => Object.keys(body).length > 0, 'At least one field is required');
const scheduleIdParams = z.object({ id: objectId }).strict();

module.exports = { createScheduleBody, patchScheduleBody, scheduleIdParams };
