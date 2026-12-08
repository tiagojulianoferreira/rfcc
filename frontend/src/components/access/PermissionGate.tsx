import React from 'react';
import { RFCCUser } from '../../types';
import { canAccess, Permission } from '../../utils/permissions';
import { AccessDenied } from './AccessDenied';

interface PermissionGateProps {
  currentUser: RFCCUser | null;
  permission: Permission;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export const PermissionGate: React.FC<PermissionGateProps> = ({
  currentUser,
  permission,
  children,
  fallback
}) => {
  const allowed = canAccess(currentUser?.role, permission);

  if (allowed) return <>{children}</>;
  if (fallback !== undefined) return <>{fallback}</>;

  return <AccessDenied />;
};
