import { SetMetadata } from '@nestjs/common';
import { UserRole, ROLES_KEY } from './auth.constants.js';

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
