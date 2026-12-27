import { courseMutationSchema } from '../academy/course-types';
import { TRPCError } from '@trpc/server';
import { adminProcedure } from '~/server/api/trpc';
import { enrollmentSchema } from './enrollments.dto';
import { updateEnrollment } from './enrollments.service';

export const changeProcedure = adminProcedure.input(enrollmentSchema).output(courseMutationSchema)
  .mutation(async ({ ctx, input }) => {
    if (!await updateEnrollment(ctx.tenantId, ctx.account.id, input)) {
      throw new TRPCError({ code: 'CONFLICT', message: 'Enrollment unavailable or already changed. Check the roster.' });
    }
    return { success: true };
  });
