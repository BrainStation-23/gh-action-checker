import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AppException } from '../common/app-exception';
import { EmployeesRepository } from '../employees/employees.repository';
import type { AuthenticatedRequest, JwtPayload } from './auth.types';
import { IS_PUBLIC_KEY } from './decorators';

const BEARER_PREFIX = 'Bearer ';

/** Global guard: every route needs a valid token unless marked `@Public()`. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly employees: EmployeesRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const payload = await this.verify(request.headers.authorization);
    const employee = await this.employees.findById(payload.employeeId);
    if (!employee?.isActive) throw AppException.unauthorized('Invalid or expired token');

    request.user = {
      employeeId: employee.id,
      role: employee.role,
      email: employee.email,
      fullName: employee.fullName,
    };
    return true;
  }

  private async verify(header: string | undefined): Promise<JwtPayload> {
    if (!header?.startsWith(BEARER_PREFIX)) throw AppException.unauthorized();
    try {
      return await this.jwt.verifyAsync<JwtPayload>(header.slice(BEARER_PREFIX.length).trim());
    } catch {
      throw AppException.unauthorized('Invalid or expired token');
    }
  }
}
