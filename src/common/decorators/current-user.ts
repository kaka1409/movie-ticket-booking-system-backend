import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedUser } from 'src/common/types/authenticated-user.type';

export const CurrentUser = createParamDecorator(
  (data: unknown, context: ExecutionContext) => {
    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();
    return request.user;
  },
);
