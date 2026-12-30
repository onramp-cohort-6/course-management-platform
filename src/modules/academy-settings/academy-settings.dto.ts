import { z } from 'zod';
import { createTenantInputSchema, tenantSchema } from '../tenants/tenants.dto';

export const academyBrandingSchema = tenantSchema.pick({
  id: true, name: true, logoUrl: true, primaryColor: true,
});

export const updateBrandingSchema = createTenantInputSchema
  .pick({ name: true, primaryColor: true })
  .required()
  .extend({
    logo: z.instanceof(File, { message: 'Choose a valid logo.' }).nullable(),
    removeLogo: z.boolean(),
  });

export const updateBrandingRequestSchema = z.instanceof(FormData).transform(form => ({
  name: form.get('name'),
  primaryColor: form.get('primaryColor'),
  logo: form.get('logo'),
  removeLogo: form.get('removeLogo') === 'yes',
})).pipe(updateBrandingSchema);

export type AcademyBranding = z.infer<typeof academyBrandingSchema>;
export type UpdateBrandingInput = z.infer<typeof updateBrandingSchema>;
