import 'server-only';
import { prismaDb } from 'prisma/prismaDb';
import type { EnrollmentInput } from './enrollments.dto';

export async function listAvailableStudents(tenantId: string, courseId: string) {
  const students = await prismaDb.academyMembership.findMany({
    where: { tenantId, role: 'STUDENT', user: { enrollments: { none: { courseId } } } },
    orderBy: { user: { fullName: 'asc' } },
    select: { user: { select: { id: true, fullName: true, email: true } } },
  });
  return students.map(member => member.user);
}

export function updateEnrollment(tenantId: string, userId: string, { courseId, studentId, action }: EnrollmentInput) {
  const scope = { courseId, studentId };
  return prismaDb.$transaction(async tx => {
    const course = await tx.course.findFirst({
      where: {
        id: courseId, tenantId, status: 'PUBLISHED',
        tenant: { memberships: { some: { userId, role: 'ADMIN' } } },
      },
      select: { id: true },
    });
    if (!course) return false;
    const student = await tx.academyMembership.findFirst({
      where: { tenantId, userId: studentId, role: 'STUDENT' },
      select: { userId: true },
    });
    if (!student) return false;
    if (action === 'enroll') {
      const result = await tx.enrollment.createMany({ data: [scope], skipDuplicates: true });
      return result.count === 1;
    }
    const result = await tx.enrollment.updateMany({
      where: { ...scope, status: action === 'cancel' ? 'ACTIVE' : 'CANCELLED' },
      data: action === 'cancel'
        ? { status: 'CANCELLED', cancelledAt: new Date() }
        : { status: 'ACTIVE', cancelledAt: null, enrolledAt: new Date() },
    });
    return result.count === 1;
  }, { isolationLevel: 'Serializable' });
}
