import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Box,
  CheckCircle2,
  Cpu,
  HeartPulse,
  LayoutDashboard,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TrendingUp,
  Users,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui";

const PILLARS = [
  {
    title: "Real-Time Pose Tracking",
    description:
      "Browser-based MediaPipe Pose estimation tracks 33 anatomical landmarks live on your webcam, giving instant posture guidance and audio coaching without external wearables.",
    icon: Video,
    accent: "bg-blue-50 text-blue-600 border-blue-100",
  },
  {
    title: "Dual-Engine NeuralStride AI",
    description:
      "Every repetition is evaluated by both a deterministic biomechanics rule engine and a CNN-LSTM deep learning classifier that computes continuous rep quality and fault probabilities.",
    icon: Cpu,
    accent: "bg-purple-50 text-purple-600 border-purple-100",
  },
  {
    title: "3D Y-Bot Coach & Replay",
    description:
      "Follow a synchronized 3D virtual coach during your session, then inspect slow-motion 3D correction replays that highlight exact joints where form deviated.",
    icon: Box,
    accent: "bg-cyan-50 text-cyan-600 border-cyan-100",
  },
  {
    title: "Connected Clinical Care",
    description:
      "Licensed physiotherapists prescribe structured exercise plans with target angles and reps, while orthopedic doctors review longitudinal recovery progress.",
    icon: Stethoscope,
    accent: "bg-emerald-50 text-emerald-600 border-emerald-100",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Connect With a Physiotherapist",
    detail:
      "Browse verified physiotherapists, send a coaching request, and receive a personalized rehabilitation plan tailored to your joint recovery goals.",
  },
  {
    step: "02",
    title: "Exercise With Live AI & 3D Guidance",
    detail:
      "Perform each prescribed exercise alongside the 3D Y-Bot coach while receiving live angle telemetry, rep counting, and real-time voice corrections.",
  },
  {
    step: "03",
    title: "Review Analytics & Share With Your Care Team",
    detail:
      "Track daily scores, streaks, and per-rep quality breakdowns—all automatically visible to your assigned physiotherapist and orthopedic doctor.",
  },
];

const COMMITMENTS = [
  "Clinician-approved exercise prescriptions with immutable target angle snapshots",
  "Clear distinction between deterministic form alerts and ML fault likelihood scores",
  "Real-time webcam landmark processing directly in your browser",
  "Role-based access control so only your active care team reviews your clinical history",
];

export default function PatientAboutUsPage() {
  return (
    <div className="mx-auto max-w-7xl p-6 md:p-10 space-y-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-700 via-blue-600 to-cyan-600 text-white p-8 md:p-12 shadow-lg">
        <div className="max-w-3xl space-y-4 relative z-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/15 text-blue-50 border border-white/20 backdrop-blur-sm">
            <Sparkles className="w-3.5 h-3.5" />
            About PhysioPlatform • NeuralStride 3D
          </span>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight leading-tight">
            Bringing Clinically Guided, AI-Powered Rehabilitation to Your Home
          </h1>
          <p className="text-blue-100 text-base md:text-lg leading-relaxed">
            PhysioPlatform bridges the gap between clinic visits and daily home
            recovery. By combining computer vision, deep learning biomechanics,
            and interactive 3D coaching, we help patients perform every
            repetition safely and accurately.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              asChild
              className="!bg-white !text-blue-700 hover:!bg-blue-50 shadow-sm"
            >
              <Link to="/patient" className="gap-1.5">
                <LayoutDashboard className="w-4 h-4" />
                Back to Dashboard
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="!bg-white/10 !text-white !border-white/30 hover:!bg-white/20"
            >
              <Link to="/patient/physiotherapists" className="gap-1.5">
                <Users className="w-4 h-4" />
                Find a Physiotherapist
              </Link>
            </Button>
          </div>
        </div>

        {/* Subtle decorative emblem */}
        <div
          className="hidden lg:flex absolute right-10 top-1/2 -translate-y-1/2 w-52 h-52 rounded-full bg-white/10 border border-white/15 items-center justify-center"
          aria-hidden="true"
        >
          <Activity className="w-24 h-24 text-white/40" />
        </div>
      </section>

      {/* Core Technology Pillars */}
      <section className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            What Powers NeuralStride 3D
          </h2>
          <p className="text-gray-500 mt-1">
            Built to deliver accurate, transparent movement feedback throughout
            every stage of your recovery.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow space-y-3"
              >
                <div
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center ${pillar.accent}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">
                  {pillar.title}
                </h3>
                <p className="text-sm text-gray-600 leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-white p-6 md:p-8 rounded-2xl border border-gray-200 shadow-sm space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            How Your Recovery Journey Works
          </h2>
          <p className="text-gray-500 mt-1">
            Three structured steps designed around real clinical physiotherapy
            workflows.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="p-5 rounded-xl bg-gray-50 border border-gray-100 space-y-2.5"
            >
              <span className="inline-block text-xs font-bold tracking-wider px-2.5 py-1 rounded-full bg-blue-600 text-white">
                STEP {item.step}
              </span>
              <h3 className="text-base font-semibold text-gray-900">
                {item.title}
              </h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Clinical Trust & Safety */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 md:p-8 rounded-2xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
            <ShieldCheck className="w-5 h-5" />
            Clinical Safety & Privacy Commitment
          </div>
          <h2 className="text-xl font-bold text-gray-900">
            Designed Around Patient Safety and Care-Team Oversight
          </h2>
          <ul className="space-y-2.5">
            {COMMITMENTS.map((point) => (
              <li
                key={point}
                className="flex items-start gap-2.5 text-sm text-gray-600"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-400 pt-2 border-t border-gray-100">
            Medical Notice: PhysioPlatform and NeuralStride 3D assist you in
            following your prescribed home exercise routine and do not replace
            in-person medical evaluation or emergency clinical care.
          </p>
        </div>

        <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-6 md:p-8 rounded-2xl shadow-sm flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center">
              <HeartPulse className="w-5 h-5 text-cyan-300" />
            </div>
            <h3 className="text-xl font-bold">Ready to Continue Today?</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Check your assigned daily exercises, review your accuracy trends,
              or connect with your physiotherapist.
            </p>
          </div>
          <div className="space-y-2.5">
            <Link
              to="/patient/progress"
              className="w-full inline-flex items-center justify-between px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                View My Progress
              </span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/patient"
              className="w-full inline-flex items-center justify-between px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-sm font-medium transition-colors"
            >
              <span>Go to Today&apos;s Plan</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
