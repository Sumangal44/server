import { z } from 'zod';

export const updateUserSchema = z
  .object({
    name: z
      .string()
      .min(1, 'Name is required')
      .max(100, 'Name must be at most 100 characters')
      .optional(),
    email: z.string().email('A valid email is required').toLowerCase().optional(),
  })
  .refine((data) => data.name !== undefined || data.email !== undefined, {
    message: 'At least one of name or email must be provided',
  });

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
