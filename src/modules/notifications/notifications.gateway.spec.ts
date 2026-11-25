import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Socket } from 'socket.io';
import { NotificationsGateway } from './notifications.gateway';
import { AuthService } from '../auth/auth.service';

// @nestjs/config (and jwt) are ESM-only under Jest — inject fakes instead.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('@nestjs/jwt', () => ({
  JwtService: class JwtService {},
}));
// The real AuthService pulls @nestjs/schedule + redis — mock the module so the
// spec only needs the DI token, not the implementation.
jest.mock('../auth/auth.service', () => ({
  AuthService: class AuthService {},
}));

interface FakeSocket {
  handshake: { auth: Record<string, unknown> };
  data: Record<string, unknown>;
  join: jest.Mock;
  disconnect: jest.Mock;
}

const makeSocket = (auth: Record<string, unknown>): FakeSocket => ({
  handshake: { auth },
  data: {},
  join: jest.fn().mockResolvedValue(undefined),
  disconnect: jest.fn(),
});

describe('NotificationsGateway', () => {
  let gateway: NotificationsGateway;
  let jwtService: { verify: jest.Mock };
  let authService: { getActiveUserById: jest.Mock };

  beforeEach(async () => {
    jwtService = { verify: jest.fn() };
    authService = {
      getActiveUserById: jest
        .fn()
        .mockResolvedValue({ id: 'u-1', status: 'active' }),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        NotificationsGateway,
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: { getOrThrow: () => 'secret' } },
        { provide: AuthService, useValue: authService },
      ],
    }).compile();

    gateway = moduleRef.get(NotificationsGateway);
  });

  it('joins the user room for a valid token of an active account', async () => {
    jwtService.verify.mockReturnValue({ sub: 'u-1' });
    const socket = makeSocket({ token: 'valid.jwt' });

    await gateway.handleConnection(socket as unknown as Socket);

    expect(socket.data.userId).toBe('u-1');
    expect(socket.join).toHaveBeenCalledWith('user:u-1');
    expect(socket.disconnect).not.toHaveBeenCalled();
  });

  it('disconnects when no token is present', async () => {
    const socket = makeSocket({});

    await gateway.handleConnection(socket as unknown as Socket);

    expect(socket.disconnect).toHaveBeenCalledWith(true);
    expect(socket.join).not.toHaveBeenCalled();
  });

  it('disconnects when the token fails verification', async () => {
    jwtService.verify.mockImplementation(() => {
      throw new Error('invalid signature');
    });
    const socket = makeSocket({ token: 'tampered.jwt' });

    await gateway.handleConnection(socket as unknown as Socket);

    expect(socket.disconnect).toHaveBeenCalledWith(true);
    expect(socket.join).not.toHaveBeenCalled();
  });

  it('refuses a valid token whose account was banned after the token was minted', async () => {
    jwtService.verify.mockReturnValue({ sub: 'u-1' });
    authService.getActiveUserById.mockResolvedValue(null);
    const socket = makeSocket({ token: 'valid.jwt' });

    await gateway.handleConnection(socket as unknown as Socket);

    expect(socket.disconnect).toHaveBeenCalledWith(true);
    expect(socket.join).not.toHaveBeenCalled();
  });

  it('drops the socket when the account lookup fails', async () => {
    jwtService.verify.mockReturnValue({ sub: 'u-1' });
    authService.getActiveUserById.mockRejectedValue(new Error('db down'));
    const socket = makeSocket({ token: 'valid.jwt' });

    await gateway.handleConnection(socket as unknown as Socket);

    expect(socket.disconnect).toHaveBeenCalledWith(true);
    expect(socket.join).not.toHaveBeenCalled();
  });
});
