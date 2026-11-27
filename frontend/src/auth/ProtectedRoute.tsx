import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAppSelector } from "@/store";

export function ProtectedRoute() {
  const status = useAppSelector((s) => s.auth.status);
  const location = useLocation();

  if (status === "initializing")
    return <div className="grid h-screen place-items-center text-sm">Loading…</div>;

  if (status === "unauthenticated")
    return <Navigate to="/login" state={{ from: location }} replace />;

  return <Outlet />;
}