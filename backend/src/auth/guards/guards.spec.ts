import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminGuard } from './admin.guard';
import { LandlordGuard } from './landlord.guard';

/**
 * ENG-009: guard hỏi **năng lực** thay vì so tên vai trò.
 */
describe('guards theo năng lực (ENG-009)', () => {
  function contextFor(user: unknown): ExecutionContext {
    return {
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as unknown as ExecutionContext;
  }

  const reflector = new Reflector();

  describe('LandlordGuard', () => {
    const guard = new LandlordGuard(reflector);

    it('AC-AUTH-007: người thuê bị Forbidden', () => {
      expect(() => guard.canActivate(contextFor({ role: 'RENTER' }))).toThrow(
        ForbiddenException,
      );
    });

    it('chủ phòng đi qua', () => {
      expect(guard.canActivate(contextFor({ role: 'LANDLORD' }))).toBe(true);
    });

    it('quản trị đi qua (có năng lực kiểm duyệt)', () => {
      expect(guard.canActivate(contextFor({ role: 'ADMIN' }))).toBe(true);
    });

    it('vai trò mới chỉ cần được cấp năng lực là đi qua', () => {
      expect(
        guard.canActivate(
          contextFor({ role: 'RENTER', capabilities: ['room.create'] }),
        ),
      ).toBe(true);
    });

    it('không có user thì trả false', () => {
      expect(guard.canActivate(contextFor(undefined))).toBe(false);
    });
  });

  describe('AdminGuard', () => {
    const guard = new AdminGuard(reflector);

    it('AC-AUTH-008: chủ phòng thường bị Forbidden', () => {
      expect(() => guard.canActivate(contextFor({ role: 'LANDLORD' }))).toThrow(
        ForbiddenException,
      );
    });

    it('quản trị đi qua', () => {
      expect(guard.canActivate(contextFor({ role: 'ADMIN' }))).toBe(true);
    });

    it('vai trò kiểm duyệt mới đi qua nhờ năng lực', () => {
      expect(
        guard.canActivate(
          contextFor({ role: 'RENTER', capabilities: ['room.moderate'] }),
        ),
      ).toBe(true);
    });

    it('không có user thì trả false', () => {
      expect(guard.canActivate(contextFor(undefined))).toBe(false);
    });
  });
});
