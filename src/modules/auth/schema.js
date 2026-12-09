const { z } = require('zod');

const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(120),
    email: z.string().email().max(255),
    password: z.string().min(8).max(100),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email().max(255),
    password: z.string().min(8).max(100),
  }),
});

const refreshSchema = z.object({
  cookies: z.object({
    refresh_token: z.string().optional(),
  }),
});

const logoutSchema = z.object({
  cookies: z.object({
    refresh_token: z.string().optional(),
  }),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
  logoutSchema,
};