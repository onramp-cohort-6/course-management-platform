import { TRPCError } from '@trpc/server';
import { adminFormProcedure, adminProcedure } from '~/server/api/trpc';
import { AcademyLogoStorageError, InvalidAcademyLogoError } from '~/server/storage/academy-logos';
import { academyBrandingSchema, updateBrandingRequestSchema } from './academy-settings.dto';
import { updateAcademyBranding } from './academy-settings.service';

export const getBrandingProcedure = adminProcedure.output(academyBrandingSchema)
  .query(({ ctx }) => ctx.tenant);

export const updateBrandingProcedure = adminFormProcedure
  .input(updateBrandingRequestSchema)
  .output(academyBrandingSchema)
  .mutation(async ({ ctx, input }) => {
    try {
      const branding = await updateAcademyBranding(ctx.tenant, ctx.account.id, input);
      if (!branding) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Settings changed while saving. Reload and try again.' });
      }
      return branding;
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      if (error instanceof InvalidAcademyLogoError) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: error.message });
      }
      if (error instanceof AcademyLogoStorageError) {
        throw new TRPCError({ code: 'SERVICE_UNAVAILABLE', message: error.message });
      }
      throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Could not save academy settings. Try again.', cause: error });
    }
  });
