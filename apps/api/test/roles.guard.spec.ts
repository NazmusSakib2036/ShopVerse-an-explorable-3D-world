import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../src/common/guards/roles.guard';

describe('RolesGuard', () => {
  function makeCtx(role?: string): ExecutionContext {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user: role ? { sub: 'u-1', role, email: 'a@b.com' } : undefined }),
      }),
    } as unknown as ExecutionContext;
  }

  it('allows access when no roles metadata is set', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(guard.canActivate(makeCtx('CUSTOMER'))).toBe(true);
  });

  it('blocks unauthorized roles with ForbiddenException', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(['ADMIN']) } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(() => guard.canActivate(makeCtx('CUSTOMER'))).toThrow(ForbiddenException);
  });

  it('allows matching role', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(['SELLER', 'ADMIN']) } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(guard.canActivate(makeCtx('SELLER'))).toBe(true);
  });
});
