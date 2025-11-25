import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { Prisma, PrismaClient, UserRole } from '@prisma/client';
import { AuthRequest } from '../../shared/middleware/authenticate';
import {
  normalizePermissions,
  preparePermissionsPayload,
  PermissionMap,
  PERMISSION_KEYS,
} from '../../shared/utils/permissions';
import { createAuditLog } from '../../shared/utils/auditLog';

const prisma = new PrismaClient();

const formatUser = (user: any) => ({
  id: user.id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
  lastLoginAt: user.lastLoginAt,
  permissions: normalizePermissions(user.permissions, user.role),
});

export const listUsers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        createdAt: true,
        lastLoginAt: true,
        permissions: true,
      },
    });

    res.json({ users: users.map(formatUser) });
  } catch (error) {
    console.error('List users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { email, password, firstName, lastName, role = 'WAREHOUSE', permissions, isActive = true } =
      req.body;

    if (!email || !password || !firstName || !lastName) {
      res.status(400).json({ error: 'Email, password, first name and last name are required' });
      return;
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: 'A user with this email already exists' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const sanitizedRole = (role as UserRole) || 'WAREHOUSE';
    const permissionPayload = preparePermissionsPayload(permissions, sanitizedRole);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        role: sanitizedRole,
        isActive,
        permissions: permissionPayload,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'CREATE',
      entityType: 'User',
      entityId: user.id,
      changes: { email: user.email, role: user.role },
    });

    res.status(201).json({ user: formatUser(user) });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateUserDetails = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { firstName, lastName, role, isActive } = req.body;

    if (!firstName && !lastName && !role && typeof isActive === 'undefined') {
      res.status(400).json({ error: 'No updates were provided' });
      return;
    }

    if (id === req.user?.id && role && role !== 'MASTER') {
      res.status(400).json({ error: 'Master user cannot downgrade their own role' });
      return;
    }

    const data: Prisma.UserUpdateInput = {};
    if (firstName) data.firstName = firstName;
    if (lastName) data.lastName = lastName;
    if (role) data.role = role;
    if (typeof isActive !== 'undefined') data.isActive = isActive;

    const user = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        createdAt: true,
        lastLoginAt: true,
        permissions: true,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE',
      entityType: 'User',
      entityId: user.id,
      changes: data,
    });

    res.json({ user: formatUser(user) });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateUserPermissions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { permissions } = req.body;

    if (!permissions) {
      res.status(400).json({ error: 'Permissions payload is required' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const permissionPayload = preparePermissionsPayload(permissions, user.role);

    const updated = await prisma.user.update({
      where: { id },
      data: { permissions: permissionPayload },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        createdAt: true,
        lastLoginAt: true,
        permissions: true,
      },
    });

    await createAuditLog({
      userId: req.user!.id,
      action: 'UPDATE_PERMISSIONS',
      entityType: 'User',
      entityId: updated.id,
      changes: permissionPayload,
    });

    res.json({ user: formatUser(updated) });
  } catch (error) {
    console.error('Update permissions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};


