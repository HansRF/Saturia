import type { Permission, WorkspaceRole, WorkspaceType } from './types.ts';

const ALL_PERMISSIONS: Permission[] = [
  'workspace:manage',
  'members:manage',
  'tasks:read',
  'tasks:write',
  'projects:read',
  'projects:write',
  'business:manage',
  'products:read',
  'products:write',
  'orders:read',
  'orders:write',
  'inventory:read',
  'inventory:write',
  'finance:read',
  'finance:write',
  'marketplace:write',
  'community:manage',
  'analytics:read',
  'audit:read',
];

const ROLE_PERMISSIONS: Record<WorkspaceRole, Permission[]> = {
  owner: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS.filter((p) => p !== 'workspace:manage'),
  manager: [
    'tasks:read',
    'tasks:write',
    'projects:read',
    'projects:write',
    'products:read',
    'products:write',
    'orders:read',
    'orders:write',
    'inventory:read',
    'inventory:write',
    'finance:read',
    'marketplace:write',
    'analytics:read',
  ],
  staff: [
    'tasks:read',
    'tasks:write',
    'projects:read',
    'products:read',
    'orders:read',
    'orders:write',
    'inventory:read',
    'analytics:read',
  ],
  finance: [
    'tasks:read',
    'projects:read',
    'orders:read',
    'finance:read',
    'finance:write',
    'analytics:read',
    'audit:read',
  ],
  inventory_staff: [
    'tasks:read',
    'products:read',
    'products:write',
    'orders:read',
    'inventory:read',
    'inventory:write',
  ],
  viewer: ['tasks:read', 'projects:read', 'products:read', 'orders:read', 'inventory:read', 'analytics:read'],
  community_admin: [
    'members:manage',
    'tasks:read',
    'tasks:write',
    'projects:read',
    'projects:write',
    'community:manage',
    'analytics:read',
  ],
  member: ['tasks:read', 'tasks:write', 'projects:read', 'analytics:read'],
};

const WORKSPACE_TYPE_ALLOWED_ROLES: Record<WorkspaceType, WorkspaceRole[]> = {
  personal: ['owner', 'admin', 'member', 'viewer'],
  business: ['owner', 'admin', 'manager', 'staff', 'finance', 'inventory_staff', 'viewer'],
  organization: ['owner', 'admin', 'manager', 'staff', 'finance', 'viewer'],
  community: ['owner', 'community_admin', 'admin', 'member', 'viewer'],
};

export function getAllowedRolesForWorkspace(type: WorkspaceType): WorkspaceRole[] {
  return WORKSPACE_TYPE_ALLOWED_ROLES[type];
}

export function getPermissionsForRole(type: WorkspaceType, role: WorkspaceRole): Permission[] {
  const base = ROLE_PERMISSIONS[role] ?? [];
  if (type === 'personal') {
    return base.filter((p) => p !== 'business:manage' && p !== 'inventory:write' && p !== 'community:manage');
  }
  if (type === 'community') {
    return base.filter((p) => p !== 'inventory:write' && p !== 'orders:write');
  }
  return base;
}

export function hasPermission(type: WorkspaceType, role: WorkspaceRole, permission: Permission): boolean {
  return getPermissionsForRole(type, role).includes(permission);
}

export const ROLE_MATRIX_SUMMARY = Object.entries(ROLE_PERMISSIONS).map(([role, permissions]) => ({
  role: role as WorkspaceRole,
  permissions,
}));
