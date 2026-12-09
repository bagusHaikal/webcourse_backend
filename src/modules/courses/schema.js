const { z } = require('zod');

const listQuerySchema = z.object({
  query: z.object({
    category: z.enum(['Technical', 'Non Technical']).optional(),
    search: z.string().max(100).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(50).default(20),
  }),
});

const slugParamSchema = z.object({
  params: z.object({
    slug: z.string().min(1).max(255),
  }),
});

module.exports = {
  listQuerySchema,
  slugParamSchema,
};