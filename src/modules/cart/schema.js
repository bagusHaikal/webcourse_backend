const { z } = require('zod');

const courseIdParamSchema = z.object({
  params: z.object({
    courseId: z.string().uuid('courseId harus UUID valid'),
  }),
});

const addToCartSchema = z.object({
  body: z.object({
    courseId: z.string().uuid('courseId harus UUID valid'),
  }),
});

module.exports = {
  courseIdParamSchema,
  addToCartSchema,
};