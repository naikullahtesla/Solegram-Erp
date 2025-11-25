'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import api from '@/lib/api';

const PERMISSION_KEYS = [
  'products',
  'inventory',
  'orders',
  'suppliers',
  'finance',
  'reports',
  'shopify',
] as const;

type PermissionKey = (typeof PERMISSION_KEYS)[number];

const roleDefaults = (role: string) => {
  const defaults: Record<PermissionKey, boolean> = {
    products: false,
    inventory: false,
    orders: false,
    suppliers: false,
    finance: false,
    reports: false,
    shopify: false,
  };

  if (role === 'MASTER') {
    PERMISSION_KEYS.forEach((key) => (defaults[key] = true));
    return defaults;
  }

  if (role === 'ADMIN') {
    defaults.products = true;
    defaults.inventory = true;
    defaults.orders = true;
    defaults.suppliers = true;
    defaults.reports = true;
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

const permissionLabels: Record<PermissionKey, string> = {
  products: 'Products',
  inventory: 'Inventory',
  orders: 'Orders',
  suppliers: 'Suppliers',
  finance: 'Finance',
  reports: 'Reports',
  shopify: 'Shopify',
};

const roleOptions = ['MASTER', 'ADMIN', 'WAREHOUSE', 'SALES', 'FINANCE'];

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  isActive: boolean;
  permissions: Record<string, boolean>;
}

export default function UsersPage() {
  const router = useRouter();
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [formState, setFormState] = useState({
    email: '',
    firstName: '',
    lastName: '',
    password: '',
    role: 'WAREHOUSE',
    permissions: roleDefaults('WAREHOUSE'),
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (!token) {
      router.push('/login');
      return;
    }

    if (storedUser) {
      const parsed = JSON.parse(storedUser);
      setCurrentUserRole(parsed.role);
      if (parsed.role !== 'MASTER') {
        router.push('/dashboard');
      }
    }
  }, [router]);

  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await api.get('/api/users');
      return response.data.users as User[];
    },
    enabled: currentUserRole === 'MASTER',
  });

  const createUserMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post('/api/users', formState);
      return response.data.user;
    },
    onSuccess: () => {
      setFormState({
        email: '',
        firstName: '',
        lastName: '',
        password: '',
        role: 'WAREHOUSE',
        permissions: roleDefaults('WAREHOUSE'),
      });
      usersQuery.refetch();
    },
  });

  const updatePermissionsMutation = useMutation({
    mutationFn: async ({ userId, permissions }: { userId: string; permissions: Record<string, boolean> }) => {
      const response = await api.patch(`/api/users/${userId}/permissions`, { permissions });
      return response.data.user;
    },
    onSuccess: () => {
      usersQuery.refetch();
    },
  });

  const updateUserStatusMutation = useMutation({
    mutationFn: async ({ userId, isActive }: { userId: string; isActive: boolean }) => {
      const response = await api.put(`/api/users/${userId}`, { isActive });
      return response.data.user;
    },
    onSuccess: () => {
      usersQuery.refetch();
    },
  });

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    createUserMutation.mutate();
  };

  const handlePermissionToggle = (user: User, key: PermissionKey, checked: boolean) => {
    const updatedPermissions = {
      ...roleDefaults(user.role),
      ...user.permissions,
      [key]: checked,
    };
    updatePermissionsMutation.mutate({ userId: user.id, permissions: updatedPermissions });
  };

  if (currentUserRole !== 'MASTER') {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">User Management</h1>
          <p className="text-gray-500 mt-2">Create new users and manage their permissions.</p>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Create User</h2>
          <form className="space-y-4" onSubmit={handleCreateUser}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">First Name</label>
                <input
                  type="text"
                  required
                  value={formState.firstName}
                  onChange={(e) => setFormState((prev) => ({ ...prev, firstName: e.target.value }))}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Last Name</label>
                <input
                  type="text"
                  required
                  value={formState.lastName}
                  onChange={(e) => setFormState((prev) => ({ ...prev, lastName: e.target.value }))}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Email</label>
                <input
                  type="email"
                  required
                  value={formState.email}
                  onChange={(e) => setFormState((prev) => ({ ...prev, email: e.target.value }))}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Password</label>
                <input
                  type="password"
                  required
                  value={formState.password}
                  onChange={(e) => setFormState((prev) => ({ ...prev, password: e.target.value }))}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Role</label>
                <select
                  value={formState.role}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      role: e.target.value,
                      permissions: roleDefaults(e.target.value),
                    }))
                  }
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
                >
                  {roleOptions.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-gray-700 mb-2">Permissions</span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {PERMISSION_KEYS.map((key) => (
                  <label key={key} className="inline-flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={formState.permissions[key]}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          permissions: {
                            ...prev.permissions,
                            [key]: e.target.checked,
                          },
                        }))
                      }
                      className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                    />
                    <span className="text-sm text-gray-700">{permissionLabels[key]}</span>
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={createUserMutation.isPending}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50"
            >
              {createUserMutation.isPending ? 'Creating...' : 'Create User'}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Existing Users</h2>
          </div>

          {usersQuery.isLoading ? (
            <div>Loading users...</div>
          ) : (
            <div className="space-y-4">
              {usersQuery.data?.map((user) => (
                <div key={user.id} className="border rounded-lg p-4">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                    <div>
                      <p className="font-semibold text-gray-900">
                        {user.firstName} {user.lastName}{' '}
                        <span className="text-sm text-gray-500">({user.email})</span>
                      </p>
                      <p className="text-sm text-gray-500">Role: {user.role}</p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span
                        className={`px-2 py-1 text-xs font-semibold rounded-full ${
                          user.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {user.isActive ? 'Active' : 'Inactive'}
                      </span>
                      {user.role !== 'MASTER' && (
                        <button
                          onClick={() =>
                            updateUserStatusMutation.mutate({ userId: user.id, isActive: !user.isActive })
                          }
                          className="text-sm text-primary-600 hover:text-primary-700"
                        >
                          {user.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                    {PERMISSION_KEYS.map((key) => (
                      <label key={key} className="inline-flex items-center space-x-2">
                        <input
                          type="checkbox"
                          disabled={user.role === 'MASTER'}
                          checked={!!user.permissions?.[key]}
                          onChange={(e) => handlePermissionToggle(user, key, e.target.checked)}
                          className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                        />
                        <span className="text-sm text-gray-700">{permissionLabels[key]}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}

              {usersQuery.data?.length === 0 && <p className="text-sm text-gray-500">No users found.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


