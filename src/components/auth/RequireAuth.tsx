import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth, UserRole } from '../../context/AuthContext';
import ForbiddenPage from '../../pages/ForbiddenPage';

interface RequireAuthProps {
  children: React.ReactElement;
  allowedRoles?: UserRole[];
  allowAnonymous?: boolean;
}

export const RequireAuth: React.FC<RequireAuthProps> = ({
  children,
  allowedRoles,
  allowAnonymous = false,
}) => {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center font-sans">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        <p className="mt-3 text-13 text-muted">Verifying session...</p>
      </div>
    );
  }

  if (status === 'anonymous' || !user) {
    if (allowAnonymous) {
      return children;
    }
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user.mustChangePassword && location.pathname !== '/profile') {
    return <Navigate to="/profile" replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = user.role;
    const hasRole =
      allowedRoles.includes(userRole) ||
      (userRole === 'main_admin' && allowedRoles.includes('admin'));

    if (!hasRole) {
      return <ForbiddenPage />;
    }
  }

  return children;
};
