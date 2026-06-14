import { z } from 'zod';

// LogoutDto is the only auth-specific misc schema remaining.
// AvatarUploadSchema, DeleteAccountSchema, DeviceTokenSchema have moved to src/users/dto/user-misc.dto.ts

export const LogoutSchema = z.object({
  all_devices: z.boolean().optional().default(false),
});

export type LogoutDto = z.infer<typeof LogoutSchema>;
