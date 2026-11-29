import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/auth-context";
import { getRouteAccess } from "../../utils/access-control";

function RoleRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const access = getRouteAccess({ user, loading, roles });

  if (access === "loading") return null;

  if (access === "login") {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  if (access === "unauthorized") {
    return <Navigate to="/unauthorized" replace />;
  }

  return children ?? <Outlet />;
}

export default RoleRoute;
