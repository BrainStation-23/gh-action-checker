import { Injectable } from '@nestjs/common';
import { Employee } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EmployeeInput, EmployeeRecord, EmployeesRepository, Role } from './employees.repository';

export function toEmployeeRecord(row: Employee): EmployeeRecord {
  return { ...row, role: row.role as Role };
}

@Injectable()
export class PrismaEmployeesRepository extends EmployeesRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findById(id: string): Promise<EmployeeRecord | null> {
    const row = await this.prisma.db.employee.findUnique({ where: { id } });
    return row && toEmployeeRecord(row);
  }

  async findByEmail(email: string): Promise<EmployeeRecord | null> {
    const row = await this.prisma.db.employee.findFirst({
      where: { email: email.trim().toLowerCase() },
    });
    return row && toEmployeeRecord(row);
  }

  async findByCode(employeeCode: string): Promise<EmployeeRecord | null> {
    const row = await this.prisma.db.employee.findUnique({ where: { employeeCode } });
    return row && toEmployeeRecord(row);
  }

  async listActive(): Promise<EmployeeRecord[]> {
    const rows = await this.prisma.db.employee.findMany({
      where: { isActive: true },
      orderBy: { employeeCode: 'asc' },
    });
    return rows.map(toEmployeeRecord);
  }

  async listDirectReports(managerId: string): Promise<EmployeeRecord[]> {
    const rows = await this.prisma.db.employee.findMany({
      where: { managerId, isActive: true },
      orderBy: { employeeCode: 'asc' },
    });
    return rows.map(toEmployeeRecord);
  }

  async lockById(id: string): Promise<EmployeeRecord | null> {
    return this.findById(id);
  }

  async upsert(input: EmployeeInput): Promise<EmployeeRecord> {
    const { id, ...fields } = input;
    const row = await this.prisma.db.employee.upsert({
      where: { id },
      create: input,
      update: fields,
    });
    return toEmployeeRecord(row);
  }
}
