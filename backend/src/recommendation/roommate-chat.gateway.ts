import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from 'src/prisma/prisma.service';

/** Payload JWT đã xác thực — cùng hình dạng với `chat.gateway.ts`. */
interface RoommateJwtPayload {
  sub: string;
  fullName?: string;
}

/**
 * Socket.io cho chat **ở ghép** (`ENG-036`).
 *
 * **Vì sao cần:** chat ở ghép trước đây chỉ có REST, nên tin nhắn chỉ hiện khi
 * người dùng tải lại hoặc chuyển cuộc — trễ tới 10 giây và người đang chờ trả lời
 * không biết đối phương vừa nhắn. Chat chính (`chat.gateway.ts`) đã có realtime;
 * hai chỗ cùng là "nhắn tin" mà cư xử khác nhau thì người dùng thấy một chỗ như
 * hỏng.
 *
 * **Dùng namespace riêng (`roommates`)** chứ không dùng chung `chat`: hai hệ chat
 * có bảng và quyền khác nhau (`RoommateConversation` ghép theo `pairKey`, cần đã
 * ghép mới mở — `BR-REC-001`). Dùng chung namespace thì một client phải join hai
 * tập room khác nhau và dễ gửi nhầm sự kiện sang cuộc của hệ kia.
 *
 * **Chỉ phát tin cho người đã ghép:** join phòng kiểm qua CSDL, không tin vào id
 * client gửi lên — nếu không ai cũng nghe được cuộc của người khác.
 */
@WebSocketGateway({
  cors: { origin: process.env.FRONTEND_URL },
  namespace: 'roommates',
})
export class RoommateChatGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(RoommateChatGateway.name);

  @WebSocketServer()
  server: Server;

  /** userId → các socketId (một người có thể mở nhiều tab). */
  private readonly connectedUsers = new Map<string, Set<string>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  handleConnection(client: Socket) {
    try {
      const rawToken: unknown =
        client.handshake.auth?.token ??
        client.handshake.headers?.authorization?.split(' ')[1];

      if (typeof rawToken !== 'string' || rawToken.length === 0) {
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify<RoommateJwtPayload>(rawToken, {
        secret: process.env.JWT_SECRET as string,
      });

      client.data.userId = payload.sub;

      let sockets = this.connectedUsers.get(payload.sub);
      if (!sockets) {
        sockets = new Set<string>();
        this.connectedUsers.set(payload.sub, sockets);
      }
      sockets.add(client.id);

      this.logger.log(`User ${payload.sub} connected (roommates)`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId: unknown = client.data.userId;
    if (typeof userId !== 'string') return;

    const sockets = this.connectedUsers.get(userId);
    if (!sockets) return;
    sockets.delete(client.id);
    if (sockets.size === 0) this.connectedUsers.delete(userId);
  }

  /**
   * Vào phòng của một cuộc ở ghép.
   *
   * Kiểm quyền ở **tầng CSDL** chứ không tin id client gửi: chỉ thành viên của
   * cuộc mới join được.
   */
  @SubscribeMessage('join_roommate_conversation')
  async handleJoin(
    @MessageBody() conversationId: string,
    @ConnectedSocket() client: Socket,
  ): Promise<{ success: boolean; error?: string }> {
    const userId: unknown = client.data.userId;
    if (typeof conversationId !== 'string' || typeof userId !== 'string') {
      return { success: false, error: 'Thiếu thông tin' };
    }

    const member = await this.prisma.roommateConversation.findFirst({
      where: {
        id: conversationId,
        OR: [{ userAId: userId }, { userBId: userId }],
      },
      select: { id: true },
    });
    if (!member) return { success: false, error: 'Không phải cuộc của bạn' };

    await client.join(conversationId);
    return { success: true };
  }

  @SubscribeMessage('leave_roommate_conversation')
  async handleLeave(
    @MessageBody() conversationId: string,
    @ConnectedSocket() client: Socket,
  ): Promise<{ success: boolean }> {
    if (typeof conversationId === 'string') await client.leave(conversationId);
    return { success: true };
  }

  /**
   * Phát một tin mới cho phòng của cuộc.
   *
   * Gọi từ service **sau khi** đã ghi CSDL — không phát trước, vì phát trước mà
   * ghi lỗi thì người nhận thấy tin không tồn tại khi tải lại.
   *
   * Không bao giờ ném lỗi: socket là phụ, ghi CSDL mới là việc chính. Nếu socket
   * chưa có ai kết nối thì `emit` không làm gì, và đó là trạng thái bình thường.
   */
  emitNewMessage(
    conversationId: string,
    message: {
      id: string;
      senderId: string;
      content: string;
      sentAt: Date;
    },
  ): void {
    try {
      this.server
        ?.to(conversationId)
        .emit('roommate_message', { conversationId, ...message });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Không phát được tin nhắn ở ghép: ${reason}`);
    }
  }

  /** Phát sự kiện "đã đọc" để bên kia thấy trạng thái. */
  emitRead(conversationId: string, readerId: string, readAt: Date): void {
    try {
      this.server
        ?.to(conversationId)
        .emit('roommate_read', { conversationId, readerId, readAt });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Không phát được trạng thái đã đọc: ${reason}`);
    }
  }
}
