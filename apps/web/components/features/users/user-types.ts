import { z } from 'zod';

import { passwordPolicySchema } from '@/lib/validation/password-policy';

// Operator-set password: the same client policy the settings password form uses, plus a
// match check. The API enforces the policy again; this is only early feedback.
export const setProjectUserPasswordSchema = z
  .object({
    password: passwordPolicySchema,
    confirmPassword: z.string().min(1, 'errors.validation.confirmPasswordRequired'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'errors.validation.passwordMismatch',
    path: ['confirmPassword'],
  });

const createUserBaseSchema = z.object({
  name: z.string().min(3, 'errors.validation.nameMin3'),
  email: z.union([z.email('errors.validation.invalidEmail'), z.literal('')]).optional(),
  roleIds: z.array(z.string()).optional(),
  groupIds: z.array(z.string()).optional(),
  permissionIds: z.array(z.string()).optional(),
  tagIds: z.array(z.string()).optional(),
  primaryTagId: z.string().optional(),
  metadataEnabled: z.boolean().optional(),
  metadata: z.any().optional(),
  // Optional operator-set password. Present only when the field is shown (`ProjectUser:SetPassword`).
  password: z.string().optional(),
  confirmPassword: z.string().optional(),
});

// The password pair is optional on create: both empty sends nothing. Once either is filled it
// is checked by `setProjectUserPasswordSchema` itself (one policy, no second schema).
export const createUserSchema = createUserBaseSchema.superRefine((data, ctx) => {
  const password = data.password ?? '';
  const confirmPassword = data.confirmPassword ?? '';
  if (password === '' && confirmPassword === '') return;
  const result = setProjectUserPasswordSchema.safeParse({ password, confirmPassword });
  if (result.success) return;
  for (const issue of result.error.issues) {
    ctx.addIssue({ code: 'custom', message: issue.message, path: issue.path });
  }
});

export type SetProjectUserPasswordFormValues = z.infer<typeof setProjectUserPasswordSchema>;

export type UserCreateFormValues = z.infer<typeof createUserSchema>;

export enum UserView {
  CARD = 'card',
  TABLE = 'table',
}
