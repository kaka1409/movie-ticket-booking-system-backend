import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { Logger, type INestApplicationContext } from '@nestjs/common';
import type { Server, ServerOptions } from 'socket.io';

export interface RedisConnectionOptions {
  host: string;
  port: number;
  password?: string;
  db?: number;
}

export interface SocketCorsOptions {
  origin: string[];
  credentials: boolean;
}

/**
 * Socket.IO adapter backed by Redis pub/sub so `emitToUser` fans out across
 * every API instance (no sticky sessions required). Uses dedicated pub/sub
 * connections — a subscriber connection cannot run normal commands — kept
 * separate from RedisService's guarded client on purpose.
 */
export class RedisIoAdapter extends IoAdapter {
  // `IoAdapter` already owns `logger`; a private shadow is a type error.
  private readonly redisLogger = new Logger(RedisIoAdapter.name);
  private readonly adapterConstructor: ReturnType<typeof createAdapter>;
  private readonly pubClient: Redis;
  private readonly subClient: Redis;

  constructor(
    app: INestApplicationContext,
    redisOptions: RedisConnectionOptions,
    private readonly cors: SocketCorsOptions,
  ) {
    super(app);

    const base = {
      host: redisOptions.host,
      port: redisOptions.port,
      db: redisOptions.db ?? 0,
      ...(redisOptions.password ? { password: redisOptions.password } : {}),
      // Pub/sub connections must survive blips — never give up retrying.
      maxRetriesPerRequest: null,
    };
    this.pubClient = new Redis(base);
    this.subClient = this.pubClient.duplicate();
    this.adapterConstructor = createAdapter(this.pubClient, this.subClient);

    // Error handlers to suppress ioredis warnings (deduplication to avoid spam)
    let lastPubError: string | null = null;
    this.pubClient.on('error', (error: Error) => {
      const message = error?.message ?? 'unknown error';
      if (message === lastPubError) return;
      lastPubError = message;
      this.redisLogger.warn(`RedisIoAdapter pub client error: ${message}`);
    });

    let lastSubError: string | null = null;
    this.subClient.on('error', (error: Error) => {
      const message = error?.message ?? 'unknown error';
      if (message === lastSubError) return;
      lastSubError = message;
      this.redisLogger.warn(`RedisIoAdapter sub client error: ${message}`);
    });
  }

  /**
   * Best-effort wait for the pub connection. Boot must not hang when Redis is
   * down — the clients reconnect in the background and offline pub/sub commands
   * flush once ready.
   */
  async connectToRedis(timeoutMs = 3_000): Promise<void> {
    if (this.pubClient.status === 'ready') return;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, timeoutMs);
      this.pubClient.once('ready', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  createIOServer(port: number, options?: ServerOptions): Server {
    const server = super.createIOServer(port, {
      ...options,
      cors: this.cors,
    }) as Server;

    server.adapter(this.adapterConstructor);

    return server;
  }

  async close(server: Server): Promise<void> {
    await Promise.allSettled([this.pubClient.quit(), this.subClient.quit()]);
    await super.close(server);
  }
}
