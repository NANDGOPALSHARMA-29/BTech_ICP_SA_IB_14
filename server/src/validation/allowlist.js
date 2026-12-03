const { z } = require('zod');

const domain = z.string().trim().min(1).max(253).regex(
  /^(?:\*\.)?(?=.{1,253}$)(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)(?:\.(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?))*$/i,
  'Enter a domain name, optionally prefixed with *.',
).transform((value) => value.toLowerCase());

const appName = z.string().trim().min(1).max(80);

function dedupeAppsCaseInsensitive(apps) {
  const seen = new Set();
  const result = [];
  for (const item of apps) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
}

const putAllowlistBody = z.object({
  apps: z.array(appName).max(200).optional(),
  domains: z.array(domain).max(500).optional(),
}).strict()
  .refine((body) => body.apps !== undefined || body.domains !== undefined, 'At least one of apps or domains is required')
  .transform((body) => {
    const normalized = {};
    if (body.apps !== undefined) normalized.apps = dedupeAppsCaseInsensitive(body.apps);
    if (body.domains !== undefined) normalized.domains = [...new Set(body.domains)];
    return normalized;
  });

module.exports = { putAllowlistBody };
