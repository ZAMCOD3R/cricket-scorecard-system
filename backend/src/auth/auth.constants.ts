export enum UserRole {
  ADMIN = 'ADMIN',
  SCORER = 'SCORER',
  PLAYER = 'PLAYER',
  VIEWER = 'VIEWER',
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  academyId?: string;
}

export const ROLES_KEY = 'roles';