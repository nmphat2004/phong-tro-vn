import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CAPABILITIES, can } from '../capabilities';

/**
 * Chặn theo năng lực quản trị (`ADR-011`, `ENG-009`).
 *
 * Trước đây guard so `user.role !== 'ADMIN'`; nay hỏi năng lực `room.moderate`,
 * nên một vai trò kiểm duyệt mới chỉ cần được cấp năng lực đó.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      return false; // JwtGuard chạy trước, user phải có
    }

    // REQ: `ADR-011` (năng lực `room.moderate` thay `role === 'ADMIN'`)
    if (!can(user, CAPABILITIES.ROOM_MODERATE)) {
      throw new ForbiddenException('Admin access required');
    }

    return true;
  }
}
