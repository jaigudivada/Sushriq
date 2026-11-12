import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth, UserRole } from '../../context/AuthContext';
import ForbiddenPage from '../../pages/ForbiddenPage';

interface RequireAuthProps {
  children: React.ReactElement;
  allowedRoles?: UserRole[];
}

export const RequireAuth: React.FC<RequireAuthProps> = ({ children, allowedRoles }) => {
  const { user, status } = useAuth();
  const location = useLocation();

  // 1. While session verification is in-flight, ALWAYS render clean loader and NEVER redirect
  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center font-sans">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        <p className="mt-3 text-13 text-muted">Verifying session...</p>
      </div>
    );
  }

  // 2. Unauthenticated -> Redirect to login with return location
  if (status === 'anonymous' || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 3. Forced Password Change Check (First-time staff login with temporary password)
  if (user.mustChangePassword && location.pathname !== '/profile') {
    return <Navigate to="/profile" replace />;
  }

  // 4. Role Authorization: Show clean 403 page instead of redirect loop or blank screen
  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = user.role;
    const hasRole = allowedRoles.includes(userRole) || (userRole === 'main_admin' && allowedRoles.includes('admin'));

    if (!hasRole) {
      return <ForbiddenPage />;
    }
  }

  return children;
};
