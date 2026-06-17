import type { Role } from '@prisma/client';

/**
 * Sistema de control de acceso basado en roles (RBAC).
 *
 * Jerarquía: SUPER_ADMIN ⊇ ADMIN ⊇ USER. Un rol superior hereda todos los
 * permisos de los inferiores. Los permisos son granulares para no atar la
 * autorización a comprobaciones de rol dispersas por el código.
 */

export const PERMISSIONS = {
  // Recursos propios del usuario
  ACCOUNT_MANAGE: 'account:manage',
  TRANSACTION_MANAGE: 'transaction:manage',
  BUDGET_MANAGE: 'budget:manage',
  // Administración
  USER_READ: 'user:read',
  USER_MANAGE: 'user:manage',
  AUDIT_READ: 'audit:read',
  // Solo super admin
  ROLE_ASSIGN: 'role:assign',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const USER_PERMISSIONS: Permission[] = [
  PERMISSIONS.ACCOUNT_MANAGE,
  PERMISSIONS.TRANSACTION_MANAGE,
  PERMISSIONS.BUDGET_MANAGE,
];

const ADMIN_PERMISSIONS: Permission[] = [
  ...USER_PERMISSIONS,
  PERMISSIONS.USER_READ,
  PERMISSIONS.USER_MANAGE,
  PERMISSIONS.AUDIT_READ,
];

const SUPER_ADMIN_PERMISSIONS: Permission[] = [...ADMIN_PERMISSIONS, PERMISSIONS.ROLE_ASSIGN];

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  USER: new Set(USER_PERMISSIONS),
  ADMIN: new Set(ADMIN_PERMISSIONS),
  SUPER_ADMIN: new Set(SUPER_ADMIN_PERMISSIONS),
};

/** Nivel numérico de cada rol para comparar jerarquía. */
const ROLE_LEVEL: Record<Role, number> = {
  USER: 1,
  ADMIN: 2,
  SUPER_ADMIN: 3,
};

/** ¿El rol tiene el permiso indicado? */
export function roleHasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

/** ¿`role` es al menos tan privilegiado como `required`? */
export function roleAtLeast(role: Role, required: Role): boolean {
  return ROLE_LEVEL[role] >= ROLE_LEVEL[required];
}
