import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ClipboardList,
  HeartPulse,
  Info,
  LayoutDashboard,
  LogOut,
  Moon,
  ShieldCheck,
  Stethoscope,
  Sun,
  TrendingUp,
  UserCircle2,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { logout } from "@/store/authSlice";
import { authApi, roleHome } from "@/api/auth";
import { useTheme } from "@/context/ThemeContext";
import type { UserRole } from "@/types/auth";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  anchor?: string;
}

interface RoleTheme {
  label: string;
  subtitle: string;
  icon: LucideIcon;
  alwaysDark: boolean;
  topAccent: string;
  headerBg: string;
  brandIconBg: string;
  brandText: string;
  brandSubtext: string;
  badgeClass: string;
  activeNavClass: string;
  idleNavClass: string;
  avatarClass: string;
  profileBtnIdle: string;
  profileBtnActive: string;
  themeBtnClass: string;
  logoutClass: string;
  mobileBorderClass: string;
  navItems: NavItem[];
}

const ROLE_THEMES: Record<UserRole, RoleTheme> = {
  PATIENT: {
    label: "Patient Portal",
    subtitle: "NeuralStride 3D",
    icon: Activity,
    alwaysDark: false,
    topAccent: "bg-gradient-to-r from-blue-600 via-cyan-500 to-indigo-500",
    headerBg:
      "bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-blue-100/80 dark:border-slate-800 shadow-sm",
    brandIconBg:
      "bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-sm shadow-blue-500/20",
    brandText: "text-gray-900 dark:text-white",
    brandSubtext: "text-blue-600 dark:text-cyan-400",
    badgeClass:
      "bg-blue-50 text-blue-700 border border-blue-200/80 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/30",
    activeNavClass: "bg-blue-600 text-white shadow-sm shadow-blue-600/20",
    idleNavClass:
      "text-gray-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-white hover:bg-blue-50/80 dark:hover:bg-slate-800",
    avatarClass: "bg-gradient-to-br from-blue-600 to-cyan-500 text-white",
    profileBtnIdle:
      "border border-gray-200 dark:border-slate-700 bg-gray-50/80 dark:bg-slate-800/70 text-gray-800 dark:text-slate-100 hover:border-blue-300 dark:hover:border-blue-500/60 hover:bg-blue-50/70 dark:hover:bg-slate-800",
    profileBtnActive:
      "border border-blue-500 bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-200 ring-2 ring-blue-500/20",
    themeBtnClass:
      "border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-amber-300 hover:bg-gray-100 dark:hover:bg-slate-700",
    logoutClass:
      "border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 hover:bg-red-50 dark:hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-300 hover:border-red-200 dark:hover:border-red-500/40",
    mobileBorderClass:
      "border-blue-100 dark:border-slate-800 bg-blue-50/30 dark:bg-slate-950/60",
    navItems: [
      { to: "/patient", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/patient/physiotherapists", label: "Physiotherapists", icon: Users },
      { to: "/patient/progress", label: "Progress", icon: TrendingUp },
      { to: "/patient/about", label: "About Us", icon: Info },
    ],
  },
  PHYSIOTHERAPIST: {
    label: "Physiotherapist",
    subtitle: "Rehab Studio",
    icon: HeartPulse,
    alwaysDark: false,
    topAccent: "bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-500",
    headerBg:
      "bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-emerald-100/80 dark:border-slate-800 shadow-sm",
    brandIconBg:
      "bg-gradient-to-br from-emerald-600 to-teal-500 text-white shadow-sm shadow-emerald-500/20",
    brandText: "text-gray-900 dark:text-white",
    brandSubtext: "text-emerald-600 dark:text-emerald-400",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30",
    activeNavClass: "bg-emerald-600 text-white shadow-sm shadow-emerald-600/20",
    idleNavClass:
      "text-gray-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-white hover:bg-emerald-50/80 dark:hover:bg-slate-800",
    avatarClass: "bg-gradient-to-br from-emerald-600 to-teal-500 text-white",
    profileBtnIdle:
      "border border-gray-200 dark:border-slate-700 bg-gray-50/80 dark:bg-slate-800/70 text-gray-800 dark:text-slate-100 hover:border-emerald-300 dark:hover:border-emerald-500/60 hover:bg-emerald-50/70 dark:hover:bg-slate-800",
    profileBtnActive:
      "border border-emerald-500 bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 ring-2 ring-emerald-500/20",
    themeBtnClass:
      "border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-amber-300 hover:bg-gray-100 dark:hover:bg-slate-700",
    logoutClass:
      "border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 hover:bg-red-50 dark:hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-300 hover:border-red-200 dark:hover:border-red-500/40",
    mobileBorderClass:
      "border-emerald-100 dark:border-slate-800 bg-emerald-50/30 dark:bg-slate-950/60",
    navItems: [
      { to: "/physio", label: "Workspace", icon: LayoutDashboard, end: true },
      { to: "/physio", label: "Requests", icon: ClipboardList, anchor: "physio-requests" },
      { to: "/physio", label: "My Patients", icon: Users, anchor: "physio-patients" },
      { to: "/physio", label: "Progress", icon: TrendingUp, anchor: "physio-progress" },
    ],
  },
  ORTHOPEDIC_DOCTOR: {
    label: "Orthopedic MD",
    subtitle: "Clinical Oversight",
    icon: Stethoscope,
    alwaysDark: false,
    topAccent: "bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-500",
    headerBg:
      "bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-indigo-100/80 dark:border-slate-800 shadow-sm",
    brandIconBg:
      "bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/20",
    brandText: "text-gray-900 dark:text-white",
    brandSubtext: "text-indigo-600 dark:text-indigo-400",
    badgeClass:
      "bg-indigo-50 text-indigo-700 border border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/30",
    activeNavClass: "bg-indigo-600 text-white shadow-sm shadow-indigo-600/20",
    idleNavClass:
      "text-gray-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-white hover:bg-indigo-50/80 dark:hover:bg-slate-800",
    avatarClass: "bg-gradient-to-br from-indigo-600 to-violet-600 text-white",
    profileBtnIdle:
      "border border-gray-200 dark:border-slate-700 bg-gray-50/80 dark:bg-slate-800/70 text-gray-800 dark:text-slate-100 hover:border-indigo-300 dark:hover:border-indigo-500/60 hover:bg-indigo-50/70 dark:hover:bg-slate-800",
    profileBtnActive:
      "border border-indigo-500 bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 ring-2 ring-indigo-500/20",
    themeBtnClass:
      "border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-amber-300 hover:bg-gray-100 dark:hover:bg-slate-700",
    logoutClass:
      "border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 hover:bg-red-50 dark:hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-300 hover:border-red-200 dark:hover:border-red-500/40",
    mobileBorderClass:
      "border-indigo-100 dark:border-slate-800 bg-indigo-50/30 dark:bg-slate-950/60",
    navItems: [
      { to: "/doctor", label: "Clinical Panel", icon: Stethoscope, end: true },
      { to: "/doctor", label: "Patients Under Care", icon: Users, anchor: "doctor-patients" },
      { to: "/doctor", label: "Clinical History", icon: Activity, anchor: "doctor-history" },
    ],
  },
  ADMIN: {
    label: "System Admin",
    subtitle: "Command Console",
    icon: ShieldCheck,
    alwaysDark: true,
    topAccent: "bg-gradient-to-r from-amber-400 via-blue-500 to-indigo-500",
    headerBg: "bg-slate-900/95 backdrop-blur-md border-b border-slate-800 shadow-md",
    brandIconBg:
      "bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-sm shadow-amber-500/20",
    brandText: "text-white",
    brandSubtext: "text-amber-400",
    badgeClass: "bg-amber-500/15 text-amber-300 border border-amber-400/30",
    activeNavClass: "bg-blue-600 text-white shadow-sm shadow-blue-600/30",
    idleNavClass: "text-slate-300 hover:text-white hover:bg-slate-800",
    avatarClass: "bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950",
    profileBtnIdle:
      "border border-slate-700 bg-slate-800/80 text-slate-100 hover:border-amber-400/60 hover:bg-slate-800",
    profileBtnActive:
      "border border-amber-400 bg-amber-500/20 text-amber-200 ring-2 ring-amber-400/20",
    themeBtnClass:
      "border border-slate-700 bg-slate-800/80 text-amber-300 hover:bg-slate-700",
    logoutClass:
      "border border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-red-500/15 hover:text-red-300 hover:border-red-500/40",
    mobileBorderClass: "border-slate-800 bg-slate-950/60",
    navItems: [
      { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
      { to: "/admin/patients", label: "Patients", icon: Users },
      { to: "/admin/physios", label: "Physiotherapists", icon: HeartPulse },
      { to: "/admin/doctors", label: "Doctors", icon: Stethoscope },
    ],
  },
};

function getInitials(name?: string) {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] ?? "U").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase();
}

export default function AppHeader() {
  const user = useAppSelector((s) => s.auth.user);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { isDark, toggleTheme } = useTheme();

  const role: UserRole = user?.role ?? "PATIENT";
  const theme = ROLE_THEMES[role];
  const BrandIcon = theme.icon;

  const handleLogout = async () => {
    await authApi.logout();
    queryClient.clear();
    navigate("/login", { replace: true, state: null });
    dispatch(logout());
  };

  const handleAnchorClick = (item: NavItem) => {
    if (!item.anchor) return;
    const scrollToEl = () => {
      const el = document.getElementById(item.anchor!);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    if (location.pathname !== item.to) {
      navigate(item.to);
      setTimeout(scrollToEl, 80);
    } else {
      scrollToEl();
    }
  };

  const renderNavItem = (item: NavItem, mobile = false) => {
    const Icon = item.icon;
    const baseSize = mobile
      ? "px-3 py-1.5 text-xs whitespace-nowrap"
      : "px-3 py-2 text-sm";

    if (item.anchor) {
      return (
        <button
          key={`${item.to}#${item.anchor}`}
          type="button"
          onClick={() => handleAnchorClick(item)}
          className={`inline-flex items-center gap-1.5 rounded-lg font-medium transition-all ${baseSize} ${theme.idleNavClass}`}
        >
          <Icon className={mobile ? "w-3.5 h-3.5" : "w-4 h-4"} />
          {item.label}
        </button>
      );
    }

    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        className={({ isActive }) =>
          `inline-flex items-center gap-1.5 rounded-lg font-medium transition-all ${baseSize} ${
            isActive ? theme.activeNavClass : theme.idleNavClass
          }`
        }
      >
        <Icon className={mobile ? "w-3.5 h-3.5" : "w-4 h-4"} />
        {item.label}
      </NavLink>
    );
  };

  const displayName =
    user?.role === "ORTHOPEDIC_DOCTOR" && user?.full_name
      ? `Dr. ${user.full_name}`
      : user?.full_name;

  return (
    <header className={`sticky top-0 z-40 transition-colors duration-200 ${theme.headerBg}`}>
      {/* Role-specific top accent strip */}
      <div className={`h-1 w-full ${theme.topAccent}`} />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Left: Brand + Desktop Navigation */}
        <div className="flex items-center gap-5 min-w-0">
          <button
            type="button"
            onClick={() => navigate(user ? roleHome(user.role) : "/login")}
            className="flex items-center gap-2.5 text-left group shrink-0"
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 ${theme.brandIconBg}`}
            >
              <BrandIcon className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <div className={`text-base font-bold tracking-tight ${theme.brandText}`}>
                PhysioPlatform
              </div>
              <div className={`text-[11px] font-semibold tracking-wide uppercase ${theme.brandSubtext}`}>
                {theme.subtitle}
              </div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav
            className="hidden lg:flex items-center gap-1"
            aria-label={`${theme.label} navigation`}
          >
            {theme.navItems.map((item) => renderNavItem(item, false))}
          </nav>
        </div>

        {/* Right: Theme Toggle + Profile Button + Logout */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Light / Dark Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className={`inline-flex items-center justify-center w-9 h-9 rounded-lg transition-colors ${theme.themeBtnClass}`}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Profile Button / Clickable User Chip */}
          {user && (
            <NavLink
              to="/profile"
              title="View & edit your profile"
              className={({ isActive }) =>
                `inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  isActive ? theme.profileBtnActive : theme.profileBtnIdle
                }`
              }
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${theme.avatarClass}`}
                aria-hidden="true"
              >
                {getInitials(user.full_name)}
              </div>
              <div className="hidden sm:block leading-tight text-left max-w-[130px]">
                <p className="text-xs font-semibold truncate">{displayName}</p>
                <p className="text-[10px] opacity-75 truncate">Profile</p>
              </div>
              <span className="sm:hidden text-xs font-semibold">Profile</span>
            </NavLink>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${theme.logoutClass}`}
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Navigation Strip */}
      <nav
        className={`lg:hidden border-t px-4 py-2 flex items-center gap-1.5 overflow-x-auto ${theme.mobileBorderClass}`}
        aria-label={`${theme.label} mobile navigation`}
      >
        {theme.navItems.map((item) => renderNavItem(item, true))}
        <NavLink
          to="/profile"
          className={({ isActive }) =>
            `inline-flex items-center gap-1.5 rounded-lg font-medium transition-all px-3 py-1.5 text-xs whitespace-nowrap ${
              isActive ? theme.activeNavClass : theme.idleNavClass
            }`
          }
        >
          <UserCircle2 className="w-3.5 h-3.5" />
          Profile
        </NavLink>
      </nav>
    </header>
  );
}
