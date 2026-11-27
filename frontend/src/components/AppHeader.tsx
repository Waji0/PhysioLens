import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { logout } from "@/store/authSlice";
import { authApi } from "@/api/auth";
import { Button } from "@/components/ui";

const roleLabels: Record<string, string> = {
  PATIENT: "Patient",
  PHYSIOTHERAPIST: "Physiotherapist",
  ORTHOPEDIC_DOCTOR: "Orthopedic Doctor",
  ADMIN: "Admin",
};

export default function AppHeader() {
  const user = useAppSelector((s) => s.auth.user);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await authApi.logout();   // revokes refresh session server-side
    dispatch(logout());       // clears Redux (access token + user)
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-200">
      <div className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-lg font-bold text-blue-600">PhysioPlatform</span>
          {user && (
            <span className="text-xs font-medium px-2 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
              {roleLabels[user.role]}
            </span>
          )}
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-600 hidden sm:block">{user?.full_name}</span>
          <Button variant="outline" onClick={handleLogout} className="!py-1.5">
            <LogOut className="w-4 h-4 mr-1" /> Logout
          </Button>
        </div>
      </div>
    </header>
  );
}