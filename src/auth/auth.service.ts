import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AppException } from '../common/app-exception';
import { EmployeeRecord, EmployeesRepository } from '../employees/employees.repository';
import { LoginResponseDto, UserDto } from './dto/login.dto';
import type { JwtPayload } from './auth.types';

const BCRYPT_ROUNDS = 10;

/** Compared against when the email is unknown, so timing does not reveal which emails exist. */
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

export function toUserDto(employee: EmployeeRecord): UserDto {
  return {
    id: employee.id,
    employeeCode: employee.employeeCode,
    fullName: employee.fullName,
    email: employee.email,
    role: employee.role,
    managerId: employee.managerId,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly employees: EmployeesRepository,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string): Promise<LoginResponseDto> {
    const employee = await this.employees.findByEmail(email);
    const matches = await bcrypt.compare(password, employee?.passwordHash ?? DUMMY_HASH);
    if (!employee || !employee.isActive || !matches) throw AppException.invalidCredentials();

    const payload: JwtPayload = { sub: employee.id, employeeId: employee.id, role: employee.role };
    return { token: await this.jwt.signAsync(payload), user: toUserDto(employee) };
  }

  async currentUser(employeeId: string): Promise<UserDto> {
    const employee = await this.employees.findById(employeeId);
    if (!employee) throw AppException.unauthorized();
    return toUserDto(employee);
  }
}
