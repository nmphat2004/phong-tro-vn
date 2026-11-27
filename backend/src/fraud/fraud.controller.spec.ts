import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { AdminGuard } from '../auth/guards/admin.guard';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { FraudController } from './fraud.controller';

describe('FraudController (AC-FRAUD-010, ENG-013)', () => {
  it('AC-FRAUD-010: attaches JwtGuard and AdminGuard at controller level', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      FraudController,
    ) as unknown[];
    expect(guards).toEqual([JwtGuard, AdminGuard]);
  });

  it('AC-FRAUD-010: AdminGuard blocks RENTER and allows ADMIN', () => {
    const guard = new AdminGuard(new Reflector());
    const makeCtx = (role: string) =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'u1', role } }),
        }),
      }) as unknown as ExecutionContext;

    expect(() => guard.canActivate(makeCtx('RENTER'))).toThrow(
      ForbiddenException,
    );
    expect(() => guard.canActivate(makeCtx('LANDLORD'))).toThrow(
      ForbiddenException,
    );
    expect(guard.canActivate(makeCtx('ADMIN'))).toBe(true);
  });
});
