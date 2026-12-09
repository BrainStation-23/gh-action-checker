import { Module } from '@nestjs/common';
import { ApprovalsModule } from './approvals/approvals.module';
import { AuthModule } from './auth/auth.module';
import { BalancesModule } from './balances/balances.module';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { EmployeesModule } from './employees/employees.module';
import { HealthModule } from './health/health.module';
import { LeaveRequestsModule } from './leave-requests/leave-requests.module';
import { LeaveTypesModule } from './leave-types/leave-types.module';
import { LettersModule } from './letters/letters.module';
import { WebModule } from './web/web.module';

/** Every feature module is registered here once; later work only edits files inside a module. */
@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    AuthModule,
    HealthModule,
    EmployeesModule,
    LeaveTypesModule,
    BalancesModule,
    LeaveRequestsModule,
    ApprovalsModule,
    LettersModule,
    WebModule,
  ],
})
export class AppModule {}
