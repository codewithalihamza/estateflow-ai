import {
  DEPARTMENT_LABELS,
  departments,
  HealthResponseSchema,
  ListDepartmentsResponseSchema,
} from '@estateflow/contracts';
import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  health() {
    return HealthResponseSchema.parse({
      status: 'ok',
      service: 'estateflow-api',
      timestamp: new Date().toISOString(),
    });
  }

  listDepartments() {
    return ListDepartmentsResponseSchema.parse({
      departments: departments.map((id) => ({
        id,
        label: DEPARTMENT_LABELS[id],
      })),
    });
  }
}