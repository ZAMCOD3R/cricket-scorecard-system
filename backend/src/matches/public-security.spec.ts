import { describe, it, expect, beforeEach } from 'vitest';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../auth/roles.guard.js';
import { UserRole } from '../auth/auth.constants.js';
import { InningsController } from '../innings/innings.controller.js';
import { PublicMatchesController } from './public-matches.controller.js';

describe('Public Access Security & Protected Mutation Regression (Phase 1E)', () => {
  let reflector: Reflector;
  let rolesGuard: RolesGuard;

  beforeEach(() => {
    reflector = new Reflector();
    rolesGuard = new RolesGuard(reflector);
  });

  const createMockContext = (handler: unknown, user?: { role: UserRole }): ExecutionContext => {
    return {
      getHandler: () => handler,
      getClass: () => InningsController,
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;
  };

  it('should block unauthenticated public requests from recording a ball', () => {
    const handler = Reflect.get(InningsController.prototype, 'recordBall');
    reflector.getAllAndOverride = () => [UserRole.ADMIN, UserRole.SCORER];

    const unauthenticatedContext = createMockContext(handler, undefined);
    expect(() => rolesGuard.canActivate(unauthenticatedContext)).toThrow(ForbiddenException);
  });

  it('should block unauthenticated public requests from undoing a ball', () => {
    const handler = Reflect.get(InningsController.prototype, 'undoLastBall');
    reflector.getAllAndOverride = () => [UserRole.ADMIN, UserRole.SCORER];

    const unauthenticatedContext = createMockContext(handler, undefined);
    expect(() => rolesGuard.canActivate(unauthenticatedContext)).toThrow(ForbiddenException);
  });

  it('should block unauthenticated public requests from editing a ball', () => {
    const handler = Reflect.get(InningsController.prototype, 'editBall');
    reflector.getAllAndOverride = () => [UserRole.ADMIN, UserRole.SCORER];

    const unauthenticatedContext = createMockContext(handler, undefined);
    expect(() => rolesGuard.canActivate(unauthenticatedContext)).toThrow(ForbiddenException);
  });

  it('should block unauthenticated public requests from changing strike', () => {
    const handler = Reflect.get(InningsController.prototype, 'changeStrike');
    reflector.getAllAndOverride = () => [UserRole.ADMIN, UserRole.SCORER];

    const unauthenticatedContext = createMockContext(handler, undefined);
    expect(() => rolesGuard.canActivate(unauthenticatedContext)).toThrow(ForbiddenException);
  });

  it('should block public VIEWER role from scoring or altering match', () => {
    const handler = Reflect.get(InningsController.prototype, 'recordBall');
    reflector.getAllAndOverride = () => [UserRole.ADMIN, UserRole.SCORER];

    const viewerContext = createMockContext(handler, { role: UserRole.VIEWER });
    expect(() => rolesGuard.canActivate(viewerContext)).toThrow(ForbiddenException);
  });

  it('should allow authorized SCORER and ADMIN roles to score', () => {
    const handler = Reflect.get(InningsController.prototype, 'recordBall');
    reflector.getAllAndOverride = () => [UserRole.ADMIN, UserRole.SCORER];

    const scorerContext = createMockContext(handler, { role: UserRole.SCORER });
    expect(rolesGuard.canActivate(scorerContext)).toBe(true);

    const adminContext = createMockContext(handler, { role: UserRole.ADMIN });
    expect(rolesGuard.canActivate(adminContext)).toBe(true);
  });

  it('should verify PublicMatchesController has NO mutation methods and only exposes GET scoreboard', () => {
    const prototype = PublicMatchesController.prototype as unknown as Record<string, unknown>;
    const propertyNames = Object.getOwnPropertyNames(prototype);

    expect(propertyNames).toContain('getPublicScoreboard');
    expect(propertyNames).not.toContain('recordBall');
    expect(propertyNames).not.toContain('undoBall');
    expect(propertyNames).not.toContain('editBall');
    expect(propertyNames).not.toContain('finalizeMatch');
    expect(propertyNames).not.toContain('changeStrike');
  });
});
