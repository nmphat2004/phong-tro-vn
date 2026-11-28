import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CAPABILITIES, canAny } from '../capabilities';

/**
 * Chặn theo **năng lực** thay vì tên vai trò (`ADR-011`, `ENG-009`).
 *
 * Guard cũ so `user.role !== 'LANDLORD' && !== 'ADMIN'`; nay nó hỏi "người này
 * có năng lực đăng/sửa tin không", nên thêm vai trò mới (ví dụ `MODERATOR`)
 * chỉ cần cấp năng lực, không phải sửa guard.
 */
@Injectable()
export class LandlordGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      return false;
    }

    // REQ: `ADR-011` (năng lực `room.create` / `room.update_own`)
    const allowed = canAny(user, [
      CAPABILITIES.ROOM_CREATE,
      CAPABILITIES.ROOM_UPDATE_OWN,
      CAPABILITIES.ROOM_MODERATE,
    ]);

    if (!allowed) {
      throw new ForbiddenException(
        'Chỉ chủ trọ mới có thể thực hiện thao tác này. Vui lòng chuyển sang tài khoản chủ trọ.',
      );
    }

    return true;
  }
}
