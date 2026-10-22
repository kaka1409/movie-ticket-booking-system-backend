import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { JwtPayload } from 'src/common/types/jwt-payload.type';
import { NOTIFICATION_EVENT } from './constants';
import type { NotificationPublisher } from './interfaces/notification-publisher.interface';
import type { NotificationResponse } from './schemas/notification.response.schema';

const userRoom = (userId: string) => `user:${userId}`;

/**
 * Push-only gateway: clients connect and receive `notification:new`; they never
 * send messages. With zero `@SubscribeMessage` handlers the global guards /
 * interceptors / filters registered as `APP_GUARD` (all HTTP-shaped) never run
 * on the socket context, so auth is resolved once here in `handleConnection`.
 */
@WebSocketGateway()
export class NotificationsGateway
  implements OnGatewayConnection, NotificationPublisher
{
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  private server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  handleConnection(socket: Socket): void {
    const token = this.extractToken(socket);
    if (!token) {
      socket.disconnect(true);
      return;
    }

    try {
      const payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
      });
      (socket.data as { userId: string }).userId = payload.sub;
      void socket.join(userRoom(payload.sub));
    } catch {
      this.logger.debug('Rejected socket connection with an invalid token');
      socket.disconnect(true);
    }
  }

  emitToUser(userId: string, notification: NotificationResponse): void {
    this.server.to(userRoom(userId)).emit(NOTIFICATION_EVENT, notification);
  }

  private extractToken(socket: Socket): string | null {
    const token: unknown = socket.handshake.auth?.token;
    return typeof token === 'string' && token.length > 0 ? token : null;
  }
}
