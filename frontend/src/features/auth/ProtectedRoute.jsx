import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Button from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';
import { getDefaultDashboardPath, hasAnyRole } from '../../utils/permissions';

export const ProtectedRoute = ({ allowedRoles = null }) => {
  const location = useLocation();
  const { isAuthenticated, isInitialized, role } = useAuth();

  if (!isInitialized) {
    return <LoadingSpinner fullScreen label="Restoring PeopleHub session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !hasAnyRole(role, allowedRoles)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="ph-card w-full max-w-md p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger-light text-danger">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-ink">Access Restricted</h2>
          <p className="mt-1.5 text-sm text-muted">
            Your current role does not have permission to view this page.
          </p>
          <Link to={getDefaultDashboardPath(role)} className="mt-5 inline-block">
            <Button>Go to My Dashboard</Button>
          </Link>
        </div>
      </div>
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
