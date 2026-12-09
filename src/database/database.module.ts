import { Global, Module } from '@nestjs/common';
import { AuditEventsRepository } from '../approvals/audit-events.repository';
import { PrismaAuditEventsRepository } from '../approvals/audit-events.prisma.repository';
import { BalancesRepository } from '../balances/balances.repository';
import { PrismaBalancesRepository } from '../balances/balances.prisma.repository';
import { UnitOfWork } from '../common/unit-of-work';
import { AppConfig } from '../config/app-config';
import { EmployeesRepository } from '../employees/employees.repository';
import { PrismaEmployeesRepository } from '../employees/employees.prisma.repository';
import { LeaveRequestsRepository } from '../leave-requests/leave-requests.repository';
import { PrismaLeaveRequestsRepository } from '../leave-requests/leave-requests.prisma.repository';
import { LeaveTypesRepository } from '../leave-types/leave-types.repository';
import { PrismaLeaveTypesRepository } from '../leave-types/leave-types.prisma.repository';
import { PrismaUnitOfWork } from './prisma-unit-of-work';
import { createSqliteClient } from './sqlite-client';
import { PrismaService } from './prisma.service';

/**
 * Binds every repository interface to its Prisma (SQLite) implementation. Tests and the OpenAPI
 * export override `PrismaService` with a client on a temporary SQLite file, so the same
 * repository code runs everywhere.
 */
@Global()
@Module({
  providers: [
    {
      provide: PrismaService,
      inject: [AppConfig],
      useFactory: (config: AppConfig) => new PrismaService(createSqliteClient(config.databaseUrl)),
    },
    { provide: UnitOfWork, useClass: PrismaUnitOfWork },
    { provide: EmployeesRepository, useClass: PrismaEmployeesRepository },
    { provide: LeaveTypesRepository, useClass: PrismaLeaveTypesRepository },
    { provide: BalancesRepository, useClass: PrismaBalancesRepository },
    { provide: LeaveRequestsRepository, useClass: PrismaLeaveRequestsRepository },
    { provide: AuditEventsRepository, useClass: PrismaAuditEventsRepository },
  ],
  exports: [
    PrismaService,
    UnitOfWork,
    EmployeesRepository,
    LeaveTypesRepository,
    BalancesRepository,
    LeaveRequestsRepository,
    AuditEventsRepository,
  ],
})
export class DatabaseModule {}
