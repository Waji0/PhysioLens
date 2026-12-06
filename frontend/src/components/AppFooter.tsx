import { Link } from "react-router-dom";
import {
  Activity,
  Cpu,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { useAppSelector } from "@/store";
import type { UserRole } from "@/types/auth";

interface FooterLink {
  label: string;
  to: string;
}

const ROLE_FOOTER_META: Record<
  UserRole,
  {
    portalName: string;
    alwaysDark: boolean;
    accentBadge: string;
    icon: typeof Activity;
    links: FooterLink[];
  }
> = {
  PATIENT: {
    portalName: "Patient Rehabilitation Portal",
    alwaysDark: false,
    accentBadge:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/30",
    icon: Activity,
    links: [
      { label: "Dashboard", to: "/patient" },
      { label: "Physiotherapists", to: "/patient/physiotherapists" },
      { label: "Detailed Progress", to: "/patient/progress" },
      { label: "About Us", to: "/patient/about" },
      { label: "My Profile", to: "/profile" },
    ],
  },
  PHYSIOTHERAPIST: {
    portalName: "Physiotherapist Rehab Studio",
    alwaysDark: false,
    accentBadge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30",
    icon: HeartPulse,
    links: [
      { label: "Clinical Workspace", to: "/physio" },
      { label: "My Profile", to: "/profile" },
    ],
  },
  ORTHOPEDIC_DOCTOR: {
    portalName: "Orthopedic Clinical Portal",
    alwaysDark: false,
    accentBadge:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/30",
    icon: Stethoscope,
    links: [
      { label: "Clinical Panel", to: "/doctor" },
      { label: "My Profile", to: "/profile" },
    ],
  },
  ADMIN: {
    portalName: "Admin Command Console",
    alwaysDark: true,
    accentBadge: "bg-amber-500/15 text-amber-300 border-amber-400/30",
    icon: ShieldCheck,
    links: [
      { label: "Overview", to: "/admin" },
      { label: "Patients", to: "/admin/patients" },
      { label: "Physiotherapists", to: "/admin/physios" },
      { label: "Orthopedic Doctors", to: "/admin/doctors" },
      { label: "My Profile", to: "/profile" },
    ],
  },
};

export default function AppFooter() {
  const user = useAppSelector((s) => s.auth.user);
  const role: UserRole = user?.role ?? "PATIENT";
  const meta = ROLE_FOOTER_META[role];
  const RoleIcon = meta.icon;
  const year = new Date().getFullYear();

  return (
    <footer
      className={
        meta.alwaysDark
          ? "mt-auto bg-slate-900 border-t border-slate-800 text-slate-300"
          : "mt-auto bg-white dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800 text-gray-600 dark:text-slate-300 transition-colors duration-200"
      }
    >
      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Brand & Mission */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  meta.alwaysDark
                    ? "bg-amber-400 text-slate-950"
                    : "bg-blue-600 text-white"
                }`}
              >
                <RoleIcon className="w-4 h-4" />
              </div>
              <div>
                <p
                  className={`text-sm font-bold leading-tight ${
                    meta.alwaysDark
                      ? "text-white"
                      : "text-gray-900 dark:text-white"
                  }`}
                >
                  PhysioPlatform
                </p>
                <p
                  className={`text-[11px] font-semibold uppercase tracking-wider ${
                    meta.alwaysDark
                      ? "text-amber-400"
                      : "text-blue-600 dark:text-cyan-400"
                  }`}
                >
                  NeuralStride 3D
                </p>
              </div>
            </div>
            <p
              className={`text-xs leading-relaxed ${
                meta.alwaysDark
                  ? "text-slate-400"
                  : "text-gray-500 dark:text-slate-400"
              }`}
            >
              AI-assisted home physiotherapy and rehabilitation platform combining
              live MediaPipe pose tracking, CNN-LSTM form scoring, and 3D guided
              correction replays.
            </p>
          </div>

          {/* Quick Navigation */}
          <div className="space-y-3">
            <h3
              className={`text-xs font-semibold uppercase tracking-wider ${
                meta.alwaysDark
                  ? "text-slate-200"
                  : "text-gray-900 dark:text-slate-200"
              }`}
            >
              Quick Navigation
            </h3>
            <ul className="space-y-2">
              {meta.links.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className={`text-sm transition-colors ${
                      meta.alwaysDark
                        ? "text-slate-400 hover:text-white"
                        : "text-gray-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-white"
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Technology & Clinical Notice */}
          <div className="space-y-3">
            <h3
              className={`text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                meta.alwaysDark
                  ? "text-slate-200"
                  : "text-gray-900 dark:text-slate-200"
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              Powered by NeuralStride AI
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {["MediaPipe Pose", "CNN-LSTM Scoring", "3D Y-Bot Coach"].map((tag) => (
                <span
                  key={tag}
                  className={`text-[11px] font-medium px-2.5 py-1 rounded-full border ${
                    meta.alwaysDark
                      ? "bg-slate-800 text-slate-300 border-slate-700"
                      : "bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700"
                  }`}
                >
                  {tag}
                </span>
              ))}
            </div>
            <p
              className={`text-[11px] leading-relaxed ${
                meta.alwaysDark
                  ? "text-slate-400"
                  : "text-gray-400 dark:text-slate-400"
              }`}
            >
              AI movement guidance supports your prescribed rehabilitation plan and
              does not replace direct medical diagnosis.
            </p>
          </div>
        </div>

        {/* Bottom Legal / Status Row */}
        <div
          className={`mt-8 pt-5 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs ${
            meta.alwaysDark
              ? "border-slate-800 text-slate-400"
              : "border-gray-100 dark:border-slate-800 text-gray-500 dark:text-slate-400"
          }`}
        >
          <p>© {year} PhysioPlatform • NeuralStride 3D. All rights reserved.</p>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${meta.accentBadge}`}
          >
            {meta.portalName}
          </span>
        </div>
      </div>
    </footer>
  );
}
