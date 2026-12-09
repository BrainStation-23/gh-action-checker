import { Injectable } from '@nestjs/common';
import { LeaveRequestEvent } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import type { LeaveRequestStatus } from '../leave-requests/leave-requests.repository';
import {
  AuditAction,
  AuditEventInput,
  AuditEventRecord,
  AuditEventsRepository,
} from './audit-events.repository';

const toRecord = (row: LeaveRequestEvent): AuditEventRecord => ({
  id: row.id,
  leaveRequestId: row.leaveRequestId,
  actorId: row.actorId,
  action: row.action as AuditAction,
  fromStatus: row.fromStatus as LeaveRequestStatus | null,
  toStatus: row.toStatus as LeaveRequestStatus,
  createdAt: row.createdAt,
});

@Injectable()
export class PrismaAuditEventsRepository extends AuditEventsRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async append(input: AuditEventInput) {
    return toRecord(await this.prisma.db.leaveRequestEvent.create({ data: input }));
  }

  async listForRequest(leaveRequestId: string) {
    const rows = await this.prisma.db.leaveRequestEvent.findMany({
      where: { leaveRequestId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toRecord);
  }
}
