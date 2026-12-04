import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, TrendingUp, Users } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { logout } from "@/store/authSlice";
import { authApi, roleHome } from "@/api/auth";
import { Button } from "@/components/ui";

const roleLabels: Record<string, string> = {
  PATIENT: "Patient",
  PHYSIOTHERAPIST: "Physiotherapist",
  ORTHOPEDIC_DOCTOR: "Orthopedic Doctor",
  ADMIN: "Admin",
};

const patientNavItems = [
  { to: "/patient", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/patient/physiotherapists", label: "Physiotherapists", icon: Users, end: false },
  { to: "/patient/progress", label: "Progress", icon: TrendingUp, end: false },
];

export default function AppHeader() {
  const user = useAppSelector((s) => s.auth.user);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await authApi.logout();
    dispatch(logout());
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-200">
      <div className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(user ? roleHome(user.role) : "/login")}
              className="text-lg font-bold text-blue-600 hover:text-blue-700 transition-colors"
            >
              PhysioPlatform
            </button>
            {user && (
              <span className="text-xs font-medium px-2 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                {roleLabels[user.role]}
              </span>
            )}
          </div>

          {user?.role === "PATIENT" && (
            <nav className="hidden md:flex items-center gap-1" aria-label="Patient navigation">
              {patientNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-blue-50 text-blue-700 border border-blue-100"
                          : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-600 hidden sm:block">{user?.full_name}</span>
          <Button variant="outline" onClick={handleLogout} className="!py-1.5">
            <LogOut className="w-4 h-4 mr-1" /> Logout
          </Button>
        </div>
      </div>

      {user?.role === "PATIENT" && (
        <nav
          className="md:hidden border-t border-gray-100 px-4 py-2 flex items-center gap-1 overflow-x-auto"
          aria-label="Patient mobile navigation"
        >
          {patientNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? "bg-blue-50 text-blue-700 border border-blue-100"
                      : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
      )}
    </header>
  );
}
