// src/pages/patient/PatientDashboard.tsx
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { format, parseISO, differenceInCalendarDays, isSameDay } from "date-fns";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { CheckCircle2, ClipboardList, Clock, Flame, TrendingUp, Users } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAppSelector } from "@/store";
import { usePatientPlans, usePatientHistory, useRequestCoach } from "@/api/patient";
import { useCoachDirectory, useExerciseLibrary } from "@/api/roles";
import { Button } from "@/components/ui";
import CompleteHistoryTable from "@/components/CompleteHistoryTable";
import { enrichSessions, groupByPlan, type PlanRef } from "@/lib/progressAnalytics";
import { preloadPoseLandmarker } from "@/lib/poseLandmarkerSingleton";

const WorkoutPlayer = lazy(() => import("./WorkoutPlayer"));

const QUOTES = [
  "The only bad workout is the one that didn't happen.",
  "Your body can stand almost anything. It’s your mind that you have to convince.",
  "Movement is a medicine for creating change in a person's physical, emotional, and mental states.",
  "Take care of your body. It's the only place you have to live.",
  "Success isn't always about greatness. It's about consistency.",
];

interface PlanItemData {
  id: string;
  exercise_id: string;
  target_reps: number;
  target_sets: number;
  order_index?: number;
  target_angle_snapshot?: { min?: number; max?: number } | null;
  exercise: {
    id: string;
    name: string;
    target_joint?: string;
  };
}

interface ExercisePlanData {
  id: string;
  title?: string;
  created_by_id?: string;
  created_by_name?: string | null;
  duration_weeks?: number | null;
  scheduled_time?: string | null;
  items: PlanItemData[];
}

interface DirectoryPhysio {
  id: string;
  full_name: string;
  specialization: string;
  experience_years: number;
  status: string | null;
}

export default function PatientDashboard() {
  const user = useAppSelector((s) => s.auth.user);
  const { data: plans, isLoading: loadingPlans } = usePatientPlans();
  const { data: history, isLoading: loadingHistory } = usePatientHistory();
  const { data: physios } = useCoachDirectory();
  const { data: library } = useExerciseLibrary();
  const requestCoach = useRequestCoach();
  const queryClient = useQueryClient();

  const enrichedSessions = useMemo(
    () => enrichSessions(history, plans as PlanRef[] | undefined, library),
    [history, plans, library]
  );

  const planOverallGroups = useMemo(
    () => groupByPlan(enrichedSessions, plans as PlanRef[] | undefined),
    [enrichedSessions, plans]
  );

  const quote = QUOTES[new Date().getDate() % QUOTES.length];
  const [activeExercise, setActiveExercise] = useState<PlanItemData | null>(null);

  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(() => preloadPoseLandmarker(), { timeout: 4000 });
      return () => {
        if (typeof win.cancelIdleCallback === "function") {
          win.cancelIdleCallback(id);
        }
      };
    }
    const timer = window.setTimeout(() => preloadPoseLandmarker(), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  const calculateStreak = () => {
    if (!history || history.length === 0) return 0;

    type Session = {
      date: string;
      tracking_lost: boolean;
      daily_score: number | null;
      avg_joint_angle: number | null;
    };
    const sessions = history as Session[];

    const validDates = Array.from(
      new Set<string>(sessions.filter((s) => !s.tracking_lost).map((s) => s.date))
    ).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    if (validDates.length === 0) return 0;

    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checkDate = new Date(today);

    const latest = new Date(validDates[0]);
    latest.setHours(0, 0, 0, 0);
    if (differenceInCalendarDays(today, latest) > 1) return 0;

    for (const dateStr of validDates) {
      const date = new Date(dateStr);
      date.setHours(0, 0, 0, 0);
      if (date.getTime() === checkDate.getTime()) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else if (date.getTime() < checkDate.getTime()) {
        break;
      }
    }
    return streak;
  };

  type ChartSession = {
    id?: string;
    exercise_id?: string;
    plan_item_id?: string | null;
    date: string;
    created_at?: string;
    reps_completed?: number;
    target_reps?: number;
    tracking_lost?: boolean;
    daily_score: number | null;
    avg_joint_angle: number | null;
  };
  const sessionsForChart = (history || []) as ChartSession[];

  const streak = calculateStreak();
  const latestScore =
    sessionsForChart.find((s) => s.daily_score !== null)?.daily_score || 0;

  const getItemProgress = (item: PlanItemData) => {
    const targetSets = Math.max(1, Number(item.target_sets) || 1);
    const targetRepsPerSet = Math.max(1, Number(item.target_reps) || 1);
    const totalTargetReps = targetSets * targetRepsPerSet;

    const now = new Date();
    const todayLocal = format(now, "yyyy-MM-dd");
    const todayUtc = now.toISOString().slice(0, 10);

    const completedReps = sessionsForChart
      .filter((s) => {
        if (s.tracking_lost) return false;
        const matchesItem =
          s.plan_item_id === item.id ||
          (!s.plan_item_id && s.exercise_id === item.exercise_id);
        if (!matchesItem) return false;
        if (s.created_at) {
          return isSameDay(parseISO(s.created_at), now);
        }
        return s.date === todayLocal || s.date === todayUtc;
      })
      .reduce((sum, s) => sum + (Number(s.reps_completed) || 0), 0);

    const clampedCompleted = Math.min(completedReps, totalTargetReps);
    const remainingReps = Math.max(0, totalTargetReps - completedReps);
    const percentage = Math.min(
      100,
      Math.round((completedReps / totalTargetReps) * 100)
    );

    return {
      completedReps,
      clampedCompleted,
      totalTargetReps,
      remainingReps,
      percentage,
      isCompleted: remainingReps === 0,
    };
  };

  const chartData =
    sessionsForChart.length > 0
      ? [...sessionsForChart].reverse().map((s) => ({
          date: format(parseISO(s.date), "MMM dd"),
          score: s.daily_score || 0,
          angle: s.avg_joint_angle || 0,
        }))
      : [];

  const handleRequestCoach = (id: string) => {
    requestCoach.mutate(id, {
      onSuccess: () => {
        toast.success("Request sent. Waiting for physiotherapist acceptance.");
        queryClient.invalidateQueries({ queryKey: ["coachDirectory"] });
      },
      onError: (err: unknown) => {
        const detail = (err as { response?: { data?: { detail?: string } } })
          ?.response?.data?.detail;
        toast.error(detail || "Failed to send request");
      },
    });
  };

  if (loadingPlans || loadingHistory) {
    return <div className="p-8 text-center text-gray-500">Loading dashboard...</div>;
  }

  return (
    <div className="mx-auto max-w-7xl p-6 md:p-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Welcome, {user?.full_name}
          </h1>
          <p className="text-gray-500 mt-1">
            Let's keep the progress going today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/patient/physiotherapists" className="gap-1.5">
              <Users className="w-4 h-4" /> Physiotherapists
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/patient/progress" className="gap-1.5">
              <TrendingUp className="w-4 h-4" /> Detailed Progress
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <p className="text-sm font-medium text-gray-500 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-500" />
            Current Streak
          </p>
          <p className="text-4xl font-bold text-blue-600 mt-2">
            {streak} Days
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <p className="text-sm font-medium text-gray-500">
            Latest Daily Score
          </p>
          <p className="text-4xl font-bold text-green-600 mt-2">
            {latestScore}%
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between">
          <p className="text-sm font-medium text-gray-500">Daily Motivation</p>
          <p className="text-base italic text-gray-700 mt-2">"{quote}"</p>
        </div>
      </div>

      {/* Progress Chart */}
      {chartData.length > 0 && (
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              Progress History
            </h2>
            <Link
              to="/patient/progress"
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              View full analytics
            </Link>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#10b981"
                  strokeWidth={2}
                  name="Daily Score"
                />
                <Line
                  type="monotone"
                  dataKey="angle"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  name="Avg Angle (°)"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Overall Plan-Wise Progress Summary */}
      {planOverallGroups.length > 0 && (
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-blue-600" />
                Overall Plan-Wise Progress
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Cumulative performance across each of your rehabilitation plans.
              </p>
            </div>
            <Link
              to="/patient/progress"
              className="text-sm font-medium text-blue-600 hover:underline shrink-0"
            >
              Detailed analytics
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {planOverallGroups.map((pg) => (
              <div
                key={pg.key}
                className="p-4 rounded-xl border border-gray-200 bg-gray-50/70 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-gray-900 truncate">{pg.label}</h3>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600 shrink-0">
                    {pg.totalSessions} sessions
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-gray-500">Avg Score</p>
                    <p className="text-base font-bold text-emerald-600">{pg.avgScore}%</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Total Reps</p>
                    <p className="text-base font-bold text-gray-900">{pg.totalReps}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Completion</p>
                    <p className="text-base font-bold text-blue-600">{pg.completionRate}%</p>
                  </div>
                </div>
                <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500"
                    style={{ width: `${pg.completionRate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Exercise Plans or Find Coach */}
      {!plans || plans.length === 0 ? (
        <div className="bg-white p-8 rounded-xl border border-gray-200 shadow-sm text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            No Active Plans
          </h2>
          <p className="text-gray-500 mb-6">
            You need a physiotherapist to assign exercise plans. Select one below or open the{" "}
            <Link
              to="/patient/physiotherapists"
              className="text-blue-600 hover:underline font-medium"
            >
              Physiotherapists directory
            </Link>
            .
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl mx-auto">
            {(physios as DirectoryPhysio[] | undefined)?.map((p) => (
              <div
                key={p.id}
                className="border p-4 rounded-lg text-left flex flex-col justify-between"
              >
                <div>
                  <h3 className="font-semibold text-gray-900">{p.full_name}</h3>
                  <p className="text-sm text-gray-500">{p.specialization}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {p.experience_years} yrs exp.
                  </p>
                </div>

                {p.status === "ACTIVE" ? (
                  <button
                    disabled
                    className="w-full mt-4 py-2 rounded-md bg-green-100 text-green-700 border border-green-200 text-sm font-medium cursor-default inline-flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Your Coach
                  </button>
                ) : p.status === "REQUESTED" ? (
                  <button
                    disabled
                    className="w-full mt-4 py-2 rounded-md bg-yellow-100 text-yellow-800 border border-yellow-200 text-sm font-medium cursor-default inline-flex items-center justify-center gap-1.5"
                  >
                    <Clock className="w-4 h-4" /> Pending Acceptance
                  </button>
                ) : p.status === "CANCELLED" ? (
                  <button
                    disabled
                    className="w-full mt-4 py-2 rounded-md bg-gray-100 text-gray-500 border border-gray-200 text-sm font-medium cursor-default"
                  >
                    Request declined
                  </button>
                ) : (
                  <Button
                    className="w-full mt-4"
                    onClick={() => handleRequestCoach(p.id)}
                    disabled={requestCoach.isPending}
                  >
                    Request as Coach
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {(plans as ExercisePlanData[]).map((plan, planIdx) => {
            const planItems = plan.items || [];
            const itemProgressList = planItems.map((it) => getItemProgress(it));
            const completedItemsCount = itemProgressList.filter((p) => p.isCompleted).length;
            const planTargetRepsToday = itemProgressList.reduce(
              (sum, p) => sum + p.totalTargetReps,
              0
            );
            const planCompletedRepsToday = itemProgressList.reduce(
              (sum, p) => sum + p.clampedCompleted,
              0
            );
            const planDailyPercentage = planTargetRepsToday
              ? Math.min(100, Math.round((planCompletedRepsToday / planTargetRepsToday) * 100))
              : 0;

            return (
              <div
                key={plan.id ?? planIdx}
                className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-semibold text-gray-900">
                        {plans.length === 1
                          ? "Today's Exercise Plan"
                          : plan.title || "Today's Exercise Plan"}
                      </h2>
                      {plan.created_by_name && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                          Assigned by {plan.created_by_name}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {plan.title && plans.length === 1 ? `${plan.title}` : ""}
                      {plan.duration_weeks
                        ? `${plan.title && plans.length === 1 ? " • " : ""}${plan.duration_weeks} week program`
                        : ""}
                      {plan.scheduled_time
                        ? ` • Scheduled at ${String(plan.scheduled_time).slice(0, 5)}`
                        : ""}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1 rounded-full text-xs font-semibold border ${
                      planItems.length > 0 && completedItemsCount === planItems.length
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-blue-50 text-blue-700 border-blue-100"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {completedItemsCount} / {planItems.length} exercises done today ({planDailyPercentage}%)
                  </span>
                </div>

                {/* Daily Plan Progress Bar */}
                {planItems.length > 0 && (
                  <div className="mb-4 space-y-1">
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span className="font-medium">Today's Plan Progress</span>
                      <span className="font-semibold text-gray-700">
                        {planCompletedRepsToday} / {planTargetRepsToday} target reps ({planDailyPercentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          planDailyPercentage === 100
                            ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                            : "bg-gradient-to-r from-blue-600 to-cyan-500"
                        }`}
                        style={{ width: `${planDailyPercentage}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {planItems.map((item) => {
                    const progress = getItemProgress(item);
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-lg border transition-colors ${
                          progress.isCompleted
                            ? "bg-emerald-50/40 border-emerald-200"
                            : "bg-gray-50 border-gray-100"
                        }`}
                      >
                        {/* Left: Exercise & Target Info */}
                        <div className="md:min-w-[230px] shrink-0">
                          <h3 className="font-medium text-gray-900">
                            {item.exercise.name}
                          </h3>
                          <p className="text-sm text-gray-500">
                            {item.target_sets} sets × {item.target_reps} reps •
                            Target: {item.target_angle_snapshot?.min}° -{" "}
                            {item.target_angle_snapshot?.max}°
                          </p>
                        </div>

                        {/* Middle: Completed / Remaining Progress Bar */}
                        <div className="flex-1 w-full md:max-w-md md:mx-4 space-y-1.5">
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span
                              className={`font-semibold inline-flex items-center gap-1 ${
                                progress.isCompleted
                                  ? "text-emerald-700"
                                  : progress.completedReps > 0
                                    ? "text-blue-700"
                                    : "text-gray-600"
                              }`}
                            >
                              {progress.isCompleted && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              )}
                              {progress.percentage}% Completed
                            </span>
                            <span className="text-gray-500 font-medium">
                              {progress.completedReps} / {progress.totalTargetReps} reps
                              {" • "}
                              <span
                                className={
                                  progress.isCompleted
                                    ? "text-emerald-600 font-semibold"
                                    : "text-gray-600"
                                }
                              >
                                {progress.isCompleted
                                  ? "Goal reached"
                                  : `${progress.remainingReps} remaining`}
                              </span>
                            </span>
                          </div>

                          <div
                            className="h-2.5 w-full rounded-full bg-gray-200 overflow-hidden"
                            role="progressbar"
                            aria-valuenow={progress.percentage}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`${item.exercise.name} daily completion progress`}
                          >
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                progress.isCompleted
                                  ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                                  : "bg-gradient-to-r from-blue-600 to-cyan-500"
                              }`}
                              style={{ width: `${progress.percentage}%` }}
                            />
                          </div>
                        </div>

                        {/* Right: Start Exercise Button */}
                        <div className="shrink-0">
                          <Button
                            onClick={() => setActiveExercise(item)}
                            className="w-full md:w-auto"
                          >
                            Start Exercise
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Complete Session History */}
      <CompleteHistoryTable
        history={history}
        plans={plans as PlanRef[] | undefined}
        library={library}
        title="My Complete Session History"
        subtitle="Review every recorded workout session, plan, reps, score, and detailed AI form report."
      />

      {activeExercise && (
        <Suspense
          fallback={
            <div className="fixed inset-0 !mt-0 bg-gray-950 z-[100] flex items-center justify-center text-white text-sm">
              Loading AI Workout Player...
            </div>
          }
        >
          <WorkoutPlayer
            planItem={activeExercise}
            onComplete={() => {
              setActiveExercise(null);
              queryClient.invalidateQueries({ queryKey: ["patientHistory"] });
              queryClient.invalidateQueries({ queryKey: ["patientPlans"] });
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
