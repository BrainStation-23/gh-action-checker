import type { Request } from 'express';
import type { Role } from '../employees/employees.repository';

/** The signed-in person, attached to the request by JwtAuthGuard. */
export interface AuthenticatedUser {
  employeeId: string;
  role: Role;
  email: string;
  fullName: string;
}

export interface JwtPayload {
  sub: string;
  employeeId: string;
  role: Role;
}

export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };
