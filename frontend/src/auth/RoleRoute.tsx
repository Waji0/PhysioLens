import { Navigate, Outlet } from "react-router-dom";
import { useAppSelector } from "@/store";
import type { UserRole } from "@/types/auth";

export function RoleRoute({ roles }: { roles: UserRole[] }) {
  const { user, status } = useAppSelector((s) => s.auth);

  if (status !== "authenticated" || !user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to="/403" replace />;

  return <Outlet />;
}
