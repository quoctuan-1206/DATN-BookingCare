/**
 * Pure access-control policy shared by RoleRoute and unit tests.
 * Frontend guard is UX only; backend authorization remains authoritative.
 */

export function getRoleName(user) {
  const role = user?.role;
  if (typeof role === "string") return role;
  return role?.name || null;
}

export function getRouteAccess({ user, loading, roles }) {
  if (loading) return "loading";
  if (!user) return "login";

  const allowedRoles = Array.isArray(roles) ? roles : [roles];
  const roleName = getRoleName(user);

  return roleName && allowedRoles.includes(roleName) ? "allow" : "unauthorized";
}
