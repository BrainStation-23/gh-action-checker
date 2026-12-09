import { Module } from '@nestjs/common';
import { ApprovalsController } from './approvals.controller';
import { ApprovalsService } from './approvals.service';

/**
 * Approvals feature module: the manager inbox, approve and reject. Repositories come from the
 * global DatabaseModule; the clock and config from ConfigModule.
 */
@Module({
  controllers: [ApprovalsController],
  providers: [ApprovalsService],
})
export class ApprovalsModule {}
