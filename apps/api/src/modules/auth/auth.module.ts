import { Module } from '@nestjs/common'

/**
 * Local AuthModule re-exports auth decorators and guards for convenience.
 *
 * The actual global AuthGuard is registered by AuthModule.forRoot({ auth })
 * from @thallesp/nestjs-better-auth in app.module.ts.
 *
 * Decorators available:
 * - @AllowAnonymous() — from @thallesp/nestjs-better-auth (re-exported via common/decorators)
 * - @Session() — from @thallesp/nestjs-better-auth (import * as BetterAuth)
 * - @Roles('admin', 'manager') — custom decorator at common/decorators/roles.decorator.ts
 *
 * Guards:
 * - AuthGuard (global) — from @thallesp/nestjs-better-auth, registered in app.module.ts
 * - RoleGuard — custom guard at common/guards/role.guard.ts, reads role from user_profiles
 */
@Module({})
export class LocalAuthModule {}
