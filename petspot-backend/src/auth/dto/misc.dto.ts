import { z } from 'zod';

export const LogoutSchema = z.object({
  all_devices: z.boolean().optional().default(false),
});

export type LogoutDto = z.infer<typeof LogoutSchema>;

export const AvatarUploadSchema = z.object({
  mime_type: z.enum(['image/jpeg', 'image/webp', 'image/png'], {
    errorMap: () => ({ message: 'mime_type must be image/jpeg, image/webp, or image/png' }),
  }),
});

export type AvatarUploadDto = z.infer<typeof AvatarUploadSchema>;

export const DeleteAccountSchema = z.object({
  confirm: z.literal(true, { errorMap: () => ({ message: 'confirm must be true' }) }),
});

export type DeleteAccountDto = z.infer<typeof DeleteAccountSchema>;

export const DeviceTokenSchema = z.object({
  token: z.string().min(1, { message: 'Device token is required' }),
  platform: z.enum(['ios', 'android', 'web'], {
    errorMap: () => ({ message: 'platform must be ios, android, or web' }),
  }),
});

export type DeviceTokenDto = z.infer<typeof DeviceTokenSchema>;
