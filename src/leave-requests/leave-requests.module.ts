import { Module } from '@nestjs/common';
import { LeaveRequestsController } from './leave-requests.controller';
import { LeaveRequestsService } from './leave-requests.service';

/**
 * Apply, preview, list own and cancel. Repositories come from the global DatabaseModule;
 * the clock and config from ConfigModule.
 */
@Module({
  controllers: [LeaveRequestsController],
  providers: [LeaveRequestsService],
  exports: [LeaveRequestsService],
})
export class LeaveRequestsModule {}
