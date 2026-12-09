import { Injectable } from '@nestjs/common';
import { LeaveType } from '@prisma/client';
import { AppException } from '../common/app-exception';
import { ErrorCode } from '../common/error-codes';
import { isUniqueViolation } from '../database/database-errors';
import { PrismaService } from '../database/prisma.service';
import { LeaveTypeInput, LeaveTypeRecord, LeaveTypesRepository } from './leave-types.repository';

const toRecord = (row: LeaveType): LeaveTypeRecord => ({ ...row });

const duplicateName = () =>
  AppException.conflict(
    ErrorCode.DUPLICATE_LEAVE_TYPE,
    'A leave type with this name already exists',
  );

@Injectable()
export class PrismaLeaveTypesRepository extends LeaveTypesRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findById(id: string): Promise<LeaveTypeRecord | null> {
    const row = await this.prisma.db.leaveType.findUnique({ where: { id } });
    return row && toRecord(row);
  }

  async findByNameKey(nameKey: string): Promise<LeaveTypeRecord | null> {
    const row = await this.prisma.db.leaveType.findUnique({ where: { nameKey } });
    return row && toRecord(row);
  }

  async list(): Promise<LeaveTypeRecord[]> {
    const rows = await this.prisma.db.leaveType.findMany({ orderBy: { name: 'asc' } });
    return rows.map(toRecord);
  }

  async create(input: LeaveTypeInput, id?: string): Promise<LeaveTypeRecord> {
    try {
      return toRecord(
        await this.prisma.db.leaveType.create({ data: { ...input, ...(id && { id }) } }),
      );
    } catch (error) {
      throw isUniqueViolation(error) ? duplicateName() : error;
    }
  }

  async update(id: string, patch: Partial<LeaveTypeInput>): Promise<LeaveTypeRecord | null> {
    try {
      const row = await this.prisma.db.leaveType.update({ where: { id }, data: patch });
      return toRecord(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw duplicateName();
      if ((error as { code?: string }).code === 'P2025') return null;
      throw error;
    }
  }

  async lockById(id: string): Promise<LeaveTypeRecord | null> {
    return this.findById(id);
  }
}
