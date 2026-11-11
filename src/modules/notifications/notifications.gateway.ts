import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { AuthRepository } from '../auth/auth.repository';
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
    private readonly authRepository: AuthRepository,
  ) {}

  async handleConnection(socket: Socket): Promise<void> {
    const token = this.extractToken(socket);
    if (!token) {
      socket.disconnect(true);
      return;
    }

    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
      });
    } catch {
      this.logger.debug('Rejected socket connection with an invalid token');
      socket.disconnect(true);
      return;
    }

    // The JWT has no ban claim, and a socket lives far longer than one REST
    // call: resolve the account once here so a banned user cannot keep a push
    // channel open until their access token expires.
    try {
      await this.admit(socket, payload);
    } catch (error) {
      this.logger.error(
        `Socket admission failed for user=${payload.sub}: ${(error as Error).message}`,
      );
      socket.disconnect(true);
    }
  }

  private async admit(socket: Socket, payload: JwtPayload): Promise<void> {
    const user = await this.authRepository.getUserById(payload.sub);
    if (!user || user.status === 'banned') {
      this.logger.debug(
        `Rejected socket connection: user=${payload.sub} banned=${user?.status === 'banned'}`,
      );
      socket.disconnect(true);
      return;
    }

    (socket.data as { userId: string }).userId = user.id;
    await socket.join(userRoom(user.id));
  }

  emitToUser(userId: string, notification: NotificationResponse): void {
    this.server.to(userRoom(userId)).emit(NOTIFICATION_EVENT, notification);
  }

  private extractToken(socket: Socket): string | null {
    const token: unknown = socket.handshake.auth?.token;
    return typeof token === 'string' && token.length > 0 ? token : null;
  }
}
