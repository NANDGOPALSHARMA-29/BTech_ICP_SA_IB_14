const { z } = require('zod');

const domain = z.string().trim().min(1).max(253).regex(
  /^(?:\*\.)?(?=.{1,253}$)(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)(?:\.(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?))*$/i,
  'Enter a domain name, optionally prefixed with *.',
).transform((value) => value.toLowerCase());
const putAllowlistBody = z.object({
  domains: z.array(domain).max(500),
}).strict().transform(({ domains }) => ({ domains: [...new Set(domains)] }));

module.exports = { putAllowlistBody };
