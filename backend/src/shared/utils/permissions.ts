import { Prisma } from '@prisma/client';

export const PERMISSION_KEYS = [
  'products',
  'inventory',
  'orders',
  'suppliers',
  'finance',
  'reports',
  'shopify',
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];
export type PermissionMap = Record<PermissionKey, boolean>;

const basePermissions = (): PermissionMap =>
  PERMISSION_KEYS.reduce(
    (acc, key) => {
      acc[key] = false;
      return acc;
    },
    {} as PermissionMap
  );

export const getDefaultPermissions = (role?: string | null): PermissionMap => {
  const defaults = basePermissions();

  if (role === 'MASTER') {
    PERMISSION_KEYS.forEach((key) => {
      defaults[key] = true;
    });
    return defaults;
  }

  if (role === 'ADMIN') {
    ['products', 'inventory', 'orders', 'suppliers', 'reports'].forEach((key) => {
      defaults[key as PermissionKey] = true;
    });
    defaults.finance = true;
    return defaults;
  }

  if (role === 'FINANCE') {
    defaults.finance = true;
    defaults.reports = true;
    return defaults;
  }

  if (role === 'SALES') {
    defaults.orders = true;
    defaults.reports = true;
    return defaults;
  }

  if (role === 'WAREHOUSE') {
    defaults.inventory = true;
    defaults.products = true;
    return defaults;
  }

  return defaults;
};

type JsonObject = Record<string, unknown>;

const isJsonObject = (value: Prisma.JsonValue | null | undefined): value is JsonObject => {
  return !!value && typeof value === 'object' && !Array.isArray(value);
};

export const normalizePermissions = (
  value: Prisma.JsonValue | null | undefined,
  role?: string | null
): PermissionMap => {
  const normalized = getDefaultPermissions(role);
  if (!isJsonObject(value)) {
    return normalized;
  }

  PERMISSION_KEYS.forEach((key) => {
    if (typeof value[key] === 'boolean') {
      normalized[key] = value[key] as boolean;
    }
  });

  return normalized;
};

export const preparePermissionsPayload = (
  value: Record<string, unknown> | undefined,
  role?: string | null
): PermissionMap => {
  if (!value) {
    return getDefaultPermissions(role);
  }

  const normalized = getDefaultPermissions(role);
  PERMISSION_KEYS.forEach((key) => {
    if (typeof value[key] === 'boolean') {
      normalized[key] = value[key] as boolean;
    }
  });

  return normalized;
};


