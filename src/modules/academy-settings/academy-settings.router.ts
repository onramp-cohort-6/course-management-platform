import { createTRPCRouter } from '~/server/api/trpc';
import { getBrandingProcedure, updateBrandingProcedure } from './academy-settings.procedure';

export const academySettingsRouter = createTRPCRouter({
  get: getBrandingProcedure,
  update: updateBrandingProcedure,
});
