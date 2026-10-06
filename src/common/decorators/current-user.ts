import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/** Shape attached to `req.user` by JwtStrategy.validate / ReadAuthGuard. */
export interface AuthenticatedUser {
  id: string;
  role: string;
  fullname: string;
  email: string;
}

export const CurrentUser = createParamDecorator(
  (data: unknown, context: ExecutionContext) => {
    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();
    return request.user;
  },
);
