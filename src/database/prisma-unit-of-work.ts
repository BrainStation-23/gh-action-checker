import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../common/unit-of-work';
import { PrismaService } from './prisma.service';

@Injectable()
export class PrismaUnitOfWork extends UnitOfWork {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    return this.prisma.transaction(fn);
  }
}
