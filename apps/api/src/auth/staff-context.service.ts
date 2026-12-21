import { type Department } from '@estateflow/contracts';
import { prisma } from '@estateflow/db';
import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';

import { apiEnv } from '../config/env';

export type StaffPrincipal = {
  id: string;
  role: 'staff' | 'admin';
  departmentId: string | null;
  departmentSlug: Department | null;
};

@Injectable()
export class StaffContextService {
  async resolve(headers: Record<string, string | string[] | undefined>): Promise<StaffPrincipal> {
    const headerId = headers['x-staff-user-id'];
    const raw =
      typeof headerId === 'string' && headerId.trim()
        ? headerId.trim()
        : apiEnv.DEFAULT_STAFF_USER_ID;

    const user = await prisma.user.findUnique({
      where: { id: raw },
      include: { department: true },
    });
    if (!user) {
      throw new UnauthorizedException('Staff user not found');
    }

    return {
      id: user.id,
      role: user.role,
      departmentId: user.departmentId,
      departmentSlug: user.department?.slug as Department | null,
    };
  }

  assertCanReviewDraft(staff: StaffPrincipal, draftDepartmentSlug: Department) {
    if (staff.role === 'admin') return;
    if (!staff.departmentSlug) {
      throw new ForbiddenException('Staff user has no department assignment');
    }
    if (staff.departmentSlug !== draftDepartmentSlug) {
      throw new ForbiddenException('Not authorized for this department draft');
    }
  }
}