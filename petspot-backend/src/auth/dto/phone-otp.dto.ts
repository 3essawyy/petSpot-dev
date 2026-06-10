import { z } from 'zod';

const EgyptianPhone = z
  .string()
  .regex(/^\+20[0-9]{10}$/, { message: 'Phone must be a valid Egyptian number (+20XXXXXXXXXX)' });

export const SendPhoneOtpSchema = z.object({
  phone: EgyptianPhone,
});

export type SendPhoneOtpDto = z.infer<typeof SendPhoneOtpSchema>;

export const VerifyPhoneOtpSchema = z.object({
  phone: EgyptianPhone,
  token: z
    .string()
    .min(4, { message: 'OTP token is required' })
    .max(10, { message: 'OTP token is too long' }),
});

export type VerifyPhoneOtpDto = z.infer<typeof VerifyPhoneOtpSchema>;
