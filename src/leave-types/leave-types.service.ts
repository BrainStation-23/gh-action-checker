import { Injectable } from '@nestjs/common';
import { BalancesService } from '../balances/balances.service';
import { isUuid } from '../balances/uuid';
import { AppException } from '../common/app-exception';
import { UnitOfWork } from '../common/unit-of-work';
import { normalizeNameKey } from '../common/text';
import { CreateLeaveTypeDto, LeaveTypeDto, UpdateLeaveTypeDto } from './dto/leave-type.dto';
import { LeaveTypeRecord, LeaveTypesRepository } from './leave-types.repository';

const toDto = (record: LeaveTypeRecord): LeaveTypeDto => ({
  id: record.id,
  name: record.name,
  daysPerYear: record.daysPerYear,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt,
});

const notFound = () => AppException.notFound('Leave type not found');

const nothingToChange = () =>
  AppException.validation([{ field: 'name', message: 'Provide name or daysPerYear' }]);

@Injectable()
export class LeaveTypesService {
  constructor(
    private readonly leaveTypes: LeaveTypesRepository,
    private readonly balances: BalancesService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async list(): Promise<LeaveTypeDto[]> {
    return (await this.leaveTypes.list()).map(toDto);
  }

  /** Creates the type and, in the same transaction, balances for active employees (this and next year). */
  create(dto: CreateLeaveTypeDto): Promise<LeaveTypeDto> {
    return this.unitOfWork.runExclusive(async () => {
      const created = await this.leaveTypes.create({
        name: dto.name,
        nameKey: normalizeNameKey(dto.name),
        daysPerYear: dto.daysPerYear,
      });
      await this.balances.createForNewLeaveType(created);
      return toDto(created);
    });
  }

  /** Changing days per year never alters balances that already exist. */
  update(id: string, dto: UpdateLeaveTypeDto): Promise<LeaveTypeDto> {
    if (!isUuid(id)) throw notFound();
    if (dto.name === undefined && dto.daysPerYear === undefined) throw nothingToChange();
    return this.unitOfWork.runExclusive(async () => {
      if (!(await this.leaveTypes.lockById(id))) throw notFound();
      const updated = await this.leaveTypes.update(id, {
        ...(dto.name !== undefined && { name: dto.name, nameKey: normalizeNameKey(dto.name) }),
        ...(dto.daysPerYear !== undefined && { daysPerYear: dto.daysPerYear }),
      });
      if (!updated) throw notFound();
      return toDto(updated);
    });
  }
}
