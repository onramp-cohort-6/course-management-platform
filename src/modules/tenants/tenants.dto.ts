import { z } from 'zod';

const slugSchema = z.string().trim().toLowerCase().max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use letters or numbers separated by hyphens.');
const adminEmailSchema = z.string().trim().toLowerCase().max(254).email('Enter a valid Admin email.');

const optionalColor = z.string().trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Use a six-digit hex color such as #563CC9.')
  .or(z.literal('')).optional();
const optionalLogo = z.string().trim().max(2048).url('Enter a valid logo URL.')
  .regex(/^https?:\/\//i, 'Use an HTTP or HTTPS logo URL.')
  .or(z.literal('')).optional();

const adminInvitationSchema = z.object({
  id: z.string(),
  createdAt: z.date(),
  recipientEmail: z.string().nullable(),
  emailSentAt: z.date().nullable(),
  canRetry: z.boolean(),
  recoveryRequested: z.boolean(),
  status: z.enum(['Accepted', 'Expired', 'Pending', 'Revoked', 'Approved', 'Declined']),
});

export const tenantSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  logoUrl: z.string().nullable(),
  primaryColor: z.string().nullable(),
  hasAdmin: z.boolean(),
  inviteCodes: z.array(adminInvitationSchema),
});

export const listTenantsOutputSchema = z.array(tenantSchema);
export const tenantBySlugInputSchema = z.object({ slug: slugSchema });

export const createTenantInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter an academy name.').max(100),
  slug: slugSchema.refine((slug) => slug !== 'new', 'Choose a slug other than “new”.'),
  adminEmail: adminEmailSchema,
  primaryColor: optionalColor,
  logoUrl: optionalLogo,
});

export const declineAdminRecoveryInputSchema = tenantBySlugInputSchema.extend({ id: z.string().min(1) });
export const inviteAdminInputSchema = tenantBySlugInputSchema.extend({ email: adminEmailSchema, requestId: z.string().min(1).optional() });
const academyFormInputSchema = createTenantInputSchema.omit({ logoUrl: true }).extend({
  logo: z.instanceof(File).optional(),
});

export const createTenantRequestSchema = z.union([
  z.instanceof(FormData).transform((form) => {
    const logo = form.get('logo');
    return {
      name: form.get('name'),
      slug: form.get('slug'),
      adminEmail: form.get('adminEmail'),
      primaryColor: form.get('primaryColor') ?? undefined,
      logo: logo instanceof File && !logo.name && logo.size === 0 ? undefined : logo ?? undefined,
    };
  }).pipe(academyFormInputSchema),
  createTenantInputSchema.transform((input) => ({ ...input, logo: undefined })),
]);

export const invitationDeliverySchema = z.enum([
  'accepted', 'not_configured', 'sender_forbidden', 'failed',
]);
export const resendAdminInvitationInputSchema = tenantBySlugInputSchema.extend({
  id: z.string().uuid(),
});
export const inviteAdminOutputSchema = z.object({
  id: z.string().uuid(),
  recipientEmail: z.string(),
  delivery: invitationDeliverySchema,
});
export const createTenantOutputSchema = z.object({ slug: z.string(), name: z.string(), invitation: inviteAdminOutputSchema });

export type CreateTenantInput = z.infer<typeof createTenantInputSchema>;
export type InviteAdminInput = z.infer<typeof inviteAdminInputSchema>;
export type InvitationDelivery = z.infer<typeof invitationDeliverySchema>;
