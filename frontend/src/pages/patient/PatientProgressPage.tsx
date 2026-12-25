import { useMemo, useState } from "react";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Calendar, ClipboardList, Dumbbell, TrendingUp } from "lucide-react";
import { usePatientHistory, usePatientPlans } from "@/api/patient";
import { useExerciseLibrary } from "@/api/roles";
import SessionAnalysisModal from "@/components/SessionAnalysisModal";
import {
  aggregateByTimeframe,
  enrichSessions,
  groupByPlan,
  type PlanRef,
  type RawSession,
} from "@/lib/progressAnalytics";

interface SessionItem {
  id: string;
  exercise_id: string;
  exercise_name?: string | null;
  date: string;
  reps_completed: number;
  target_reps: number;
  avg_joint_angle: number | null;
  daily_score: number | null;
  tracking_lost: boolean;
  created_at: string;
}

type ProgressTab = "overall" | "daily" | "exercise";

export default function PatientProgressPage() {
  const { data: history, isLoading: loadingHistory } = usePatientHistory();
  const { data: plans } = usePatientPlans();
  const { data: library } = useExerciseLibrary();
  const [activeTab, setActiveTab] = useState<ProgressTab>("overall");
  const [selectedExerciseKey, setSelectedExerciseKey] = useState<string>("");
  const [dailyPlanFilter, setDailyPlanFilter] = useState<string>("ALL");
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const enrichedSessions = useMemo(
    () => enrichSessions(history as RawSession[] | undefined, plans as PlanRef[] | undefined, library),
    [history, plans, library]
  );

  const planGroups = useMemo(
    () => groupByPlan(enrichedSessions, plans as PlanRef[] | undefined),
    [enrichedSessions, plans]
  );

  const planComparisonChartData = useMemo(
    () =>
      planGroups.map((pg) => ({
        plan: pg.label,
        avgScore: pg.avgScore,
        completionRate: pg.completionRate,
        totalReps: pg.totalReps,
      })),
    [planGroups]
  );

  const dailyPlanScopedSummary = useMemo(() => {
    const scoped =
      dailyPlanFilter === "ALL"
        ? enrichedSessions
        : enrichedSessions.filter((s) => s.resolvedPlanId === dailyPlanFilter);
    return aggregateByTimeframe(scoped, "daily");
  }, [enrichedSessions, dailyPlanFilter]);

  const dailyPlanScopedChartData = useMemo(
    () => [...dailyPlanScopedSummary].reverse(),
    [dailyPlanScopedSummary]
  );

  const dailyByPlanRows = useMemo(() => {
    const rows: Array<{
      key: string;
      date: string;
      dateLabel: string;
      planTitle: string;
      sessions: number;
      validSessions: number;
      repsCompleted: number;
      targetReps: number;
      avgScore: number;
      avgAngle: number;
    }> = [];

    const grouped: Record<
      string,
      {
        date: string;
        planTitle: string;
        sessions: number;
        validSessions: number;
        repsCompleted: number;
        targetReps: number;
        scoreSum: number;
        scoreCount: number;
        angleSum: number;
        angleCount: number;
      }
    > = {};

    const scoped =
      dailyPlanFilter === "ALL"
        ? enrichedSessions
        : enrichedSessions.filter((s) => s.resolvedPlanId === dailyPlanFilter);

    scoped.forEach((s) => {
      const k = `${s.date}__${s.resolvedPlanId}`;
      if (!grouped[k]) {
        grouped[k] = {
          date: s.date,
          planTitle: s.resolvedPlanTitle,
          sessions: 0,
          validSessions: 0,
          repsCompleted: 0,
          targetReps: 0,
          scoreSum: 0,
          scoreCount: 0,
          angleSum: 0,
          angleCount: 0,
        };
      }
      const g = grouped[k];
      g.sessions += 1;
      if (!s.tracking_lost) {
        g.validSessions += 1;
        g.repsCompleted += s.reps_completed || 0;
        g.targetReps += s.target_reps || 0;
        if (s.daily_score !== null) {
          g.scoreSum += s.daily_score;
          g.scoreCount += 1;
        }
        if (s.avg_joint_angle !== null) {
          g.angleSum += s.avg_joint_angle;
          g.angleCount += 1;
        }
      }
    });

    Object.entries(grouped).forEach(([key, g]) => {
      rows.push({
        key,
        date: g.date,
        dateLabel: format(parseISO(g.date), "MMM dd, yyyy"),
        planTitle: g.planTitle,
        sessions: g.sessions,
        validSessions: g.validSessions,
        repsCompleted: g.repsCompleted,
        targetReps: g.targetReps,
        avgScore: g.scoreCount ? Math.round((g.scoreSum / g.scoreCount) * 10) / 10 : 0,
        avgAngle: g.angleCount ? Math.round((g.angleSum / g.angleCount) * 10) / 10 : 0,
      });
    });

    return rows.sort((a, b) => {
      const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
      return diff !== 0 ? diff : a.planTitle.localeCompare(b.planTitle);
    });
  }, [enrichedSessions, dailyPlanFilter]);

  const exerciseNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    ((library || []) as Array<{ id?: string; name?: string }>).forEach((ex) => {
      if (ex?.id && ex?.name) map[ex.id] = ex.name;
    });
    (
      (plans || []) as Array<{
        items?: Array<{ exercise?: { id?: string; name?: string } }>;
      }>
    ).forEach((plan) => {
      (plan.items || []).forEach((item) => {
        if (item?.exercise?.id && item?.exercise?.name) {
          map[item.exercise.id] = item.exercise.name;
        }
      });
    });
    return map;
  }, [library, plans]);

  const sessions = useMemo(() => {
    const raw = (history || []) as SessionItem[];
    return raw.map((s) => ({
      ...s,
      resolvedName: s.exercise_name || exerciseNameMap[s.exercise_id] || "Exercise",
    }));
  }, [history, exerciseNameMap]);

  const validSessions = useMemo(
    () => sessions.filter((s) => !s.tracking_lost),
    [sessions]
  );

  // Overall stats
  const overallStats = useMemo(() => {
    const totalSessions = sessions.length;
    const validCount = validSessions.length;
    const totalReps = validSessions.reduce((acc, s) => acc + (s.reps_completed || 0), 0);
    const totalTargetReps = validSessions.reduce((acc, s) => acc + (s.target_reps || 0), 0);
    const scored = validSessions.filter((s) => s.daily_score !== null);
    const avgScore = scored.length
      ? Math.round(
          (scored.reduce((acc, s) => acc + (s.daily_score || 0), 0) / scored.length) * 10
        ) / 10
      : 0;
    const completionRate = totalTargetReps
      ? Math.min(100, Math.round((totalReps / totalTargetReps) * 100))
      : 0;

    const validDates = Array.from(new Set(validSessions.map((s) => s.date))).sort(
      (a, b) => new Date(b).getTime() - new Date(a).getTime()
    );
    let streak = 0;
    if (validDates.length > 0) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const checkDate = new Date(today);
      const latest = new Date(validDates[0]);
      latest.setHours(0, 0, 0, 0);
      if (differenceInCalendarDays(today, latest) <= 1) {
        for (const dStr of validDates) {
          const d = new Date(dStr);
          d.setHours(0, 0, 0, 0);
          if (d.getTime() === checkDate.getTime()) {
            streak++;
            checkDate.setDate(checkDate.getDate() - 1);
          } else if (d.getTime() < checkDate.getTime()) {
            break;
          }
        }
      }
    }

    return {
      totalSessions,
      validCount,
      totalReps,
      avgScore,
      completionRate,
      streak,
    };
  }, [sessions, validSessions]);

  const overallChartData = useMemo(() => {
    return [...validSessions]
      .reverse()
      .map((s) => ({
        date: format(parseISO(s.date), "MMM dd"),
        score: s.daily_score ?? 0,
        angle: s.avg_joint_angle ?? 0,
        exercise: s.resolvedName,
      }));
  }, [validSessions]);

  // Daily progress aggregation
  const dailySummary = useMemo(() => {
    const grouped: Record<
      string,
      {
        date: string;
        sessions: number;
        validSessions: number;
        repsCompleted: number;
        targetReps: number;
        scoreSum: number;
        scoreCount: number;
        angleSum: number;
        angleCount: number;
      }
    > = {};

    sessions.forEach((s) => {
      if (!grouped[s.date]) {
        grouped[s.date] = {
          date: s.date,
          sessions: 0,
          validSessions: 0,
          repsCompleted: 0,
          targetReps: 0,
          scoreSum: 0,
          scoreCount: 0,
          angleSum: 0,
          angleCount: 0,
        };
      }
      const g = grouped[s.date];
      g.sessions += 1;
      g.targetReps += s.target_reps || 0;
      if (!s.tracking_lost) {
        g.validSessions += 1;
        g.repsCompleted += s.reps_completed || 0;
        if (s.daily_score !== null) {
          g.scoreSum += s.daily_score;
          g.scoreCount += 1;
        }
        if (s.avg_joint_angle !== null) {
          g.angleSum += s.avg_joint_angle;
          g.angleCount += 1;
        }
      }
    });

    return Object.values(grouped)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .map((g) => ({
        ...g,
        label: format(parseISO(g.date), "MMM dd, yyyy"),
        shortLabel: format(parseISO(g.date), "MMM dd"),
        avgScore: g.scoreCount ? Math.round((g.scoreSum / g.scoreCount) * 10) / 10 : 0,
        avgAngle: g.angleCount ? Math.round((g.angleSum / g.angleCount) * 10) / 10 : 0,
      }));
  }, [sessions]);

  // Individual exercise progress grouping
  const exerciseGroups = useMemo(() => {
    const groups: Record<
      string,
      {
        key: string;
        name: string;
        sessions: (SessionItem & { resolvedName: string })[];
        totalReps: number;
        totalTargetReps: number;
        avgScore: number;
        bestScore: number;
        avgAngle: number;
      }
    > = {};

    sessions.forEach((s) => {
      const key = s.exercise_id || s.resolvedName;
      if (!groups[key]) {
        groups[key] = {
          key,
          name: s.resolvedName,
          sessions: [],
          totalReps: 0,
          totalTargetReps: 0,
          avgScore: 0,
          bestScore: 0,
          avgAngle: 0,
        };
      }
      groups[key].sessions.push(s);
    });

    return Object.values(groups)
      .map((g) => {
        const valid = g.sessions.filter((s) => !s.tracking_lost);
        const totalReps = valid.reduce((acc, s) => acc + (s.reps_completed || 0), 0);
        const totalTargetReps = valid.reduce((acc, s) => acc + (s.target_reps || 0), 0);
        const scores = valid
          .map((s) => s.daily_score)
          .filter((v): v is number => v !== null);
        const angles = valid
          .map((s) => s.avg_joint_angle)
          .filter((v): v is number => v !== null);
        return {
          ...g,
          totalReps,
          totalTargetReps,
          avgScore: scores.length
            ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
            : 0,
          bestScore: scores.length ? Math.round(Math.max(...scores) * 10) / 10 : 0,
          avgAngle: angles.length
            ? Math.round((angles.reduce((a, b) => a + b, 0) / angles.length) * 10) / 10
            : 0,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [sessions]);

  const activeExerciseGroup = useMemo(
    () => exerciseGroups.find((g) => g.key === selectedExerciseKey) || exerciseGroups[0] || null,
    [exerciseGroups, selectedExerciseKey]
  );

  const exerciseChartData = useMemo(() => {
    if (!activeExerciseGroup) return [];
    return [...activeExerciseGroup.sessions]
      .filter((s) => !s.tracking_lost)
      .reverse()
      .map((s) => ({
        date: format(parseISO(s.date), "MMM dd"),
        score: s.daily_score ?? 0,
        angle: s.avg_joint_angle ?? 0,
        reps: s.reps_completed,
      }));
  }, [activeExerciseGroup]);

  if (loadingHistory) {
    return (
      <div className="p-8 text-center text-gray-500">Loading progress analytics...</div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl p-6 md:p-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Progress & Analytics</h1>
          <p className="text-gray-500 mt-1">
            Review overall recovery metrics, daily activity, and individual exercise trends.
          </p>
        </div>

        {/* Sub-navigation tabs */}
        <div className="inline-flex bg-white p-1 rounded-lg border border-gray-200 shadow-sm self-start">
          {[
            { id: "overall" as const, label: "Overall Progress", icon: TrendingUp },
            { id: "daily" as const, label: "Daily Progress", icon: Calendar },
            { id: "exercise" as const, label: "Individual Exercises", icon: Dumbbell },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-md text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {sessions.length === 0 ? (
        <div className="bg-white p-10 rounded-xl border border-gray-200 shadow-sm text-center space-y-2">
          <Activity className="w-8 h-8 text-gray-400 mx-auto" />
          <h2 className="text-lg font-semibold text-gray-900">No Workout Sessions Yet</h2>
          <p className="text-sm text-gray-500">
            Complete an exercise session from your dashboard to see your recovery analytics here.
          </p>
        </div>
      ) : (
        <>
          {/* TAB 1: OVERALL PROGRESS */}
          {activeTab === "overall" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                    Average Score
                  </p>
                  <p className="text-3xl font-bold text-emerald-600 mt-2">
                    {overallStats.avgScore}%
                  </p>
                </div>
                <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                    Current Streak
                  </p>
                  <p className="text-3xl font-bold text-blue-600 mt-2">
                    {overallStats.streak} Days
                  </p>
                </div>
                <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                    Valid Sessions
                  </p>
                  <p className="text-3xl font-bold text-gray-900 mt-2">
                    {overallStats.validCount}
                    <span className="text-sm font-normal text-gray-400">
                      {" "}
                      / {overallStats.totalSessions}
                    </span>
                  </p>
                </div>
                <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                    Total Reps
                  </p>
                  <p className="text-3xl font-bold text-indigo-600 mt-2">
                    {overallStats.totalReps}
                  </p>
                </div>
                <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                    Rep Completion
                  </p>
                  <p className="text-3xl font-bold text-purple-600 mt-2">
                    {overallStats.completionRate}%
                  </p>
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">
                  Overall Score & Joint Angle Trend
                </h2>
                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={overallChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#10b981"
                        strokeWidth={2}
                        name="Session Score (%)"
                      />
                      <Line
                        type="monotone"
                        dataKey="angle"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        name="Avg Joint Angle (°)"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Plan-Wise Overall Progress */}
              {planGroups.length > 0 && (
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-5">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                      <ClipboardList className="w-5 h-5 text-blue-600" />
                      Plan-Wise Overall Progress
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Compare overall score, total reps, and completion rate across each assigned plan.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {planGroups.map((pg) => (
                      <div
                        key={pg.key}
                        className="p-4 rounded-xl border border-gray-200 bg-gray-50/70 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-semibold text-gray-900 truncate">{pg.label}</h3>
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600 shrink-0">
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

                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={planComparisonChartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="plan" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="avgScore" fill="#10b981" name="Avg Score (%)" />
                        <Bar dataKey="completionRate" fill="#3b82f6" name="Rep Completion (%)" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DAILY PROGRESS */}
          {activeTab === "daily" && (
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900">
                      Daily Score & Rep Volume
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Filter daily metrics by a specific plan or view all plans combined.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="patient-daily-plan-filter"
                      className="text-xs font-medium text-gray-600"
                    >
                      Plan:
                    </label>
                    <select
                      id="patient-daily-plan-filter"
                      value={dailyPlanFilter}
                      onChange={(e) => setDailyPlanFilter(e.target.value)}
                      className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700"
                    >
                      <option value="ALL">All Plans Combined</option>
                      {planGroups.map((pg) => (
                        <option key={pg.key} value={pg.key}>
                          {pg.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {dailyPlanScopedChartData.length === 0 ? (
                  <p className="text-sm text-gray-500 py-8 text-center">
                    No daily sessions recorded for the selected plan yet.
                  </p>
                ) : (
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dailyPlanScopedChartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="shortLabel" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="avgScore" fill="#10b981" name="Avg Daily Score (%)" />
                        <Bar dataKey="repsCompleted" fill="#3b82f6" name="Reps Completed" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">
                  Plan-Wise Daily Breakdown
                </h2>
                {dailyByPlanRows.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    No daily records for the selected plan.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="text-gray-500 border-b">
                        <tr>
                          <th className="py-2.5 pr-4 font-medium">Date</th>
                          <th className="py-2.5 pr-4 font-medium">Plan</th>
                          <th className="py-2.5 pr-4 font-medium">Sessions</th>
                          <th className="py-2.5 pr-4 font-medium">Reps Completed</th>
                          <th className="py-2.5 pr-4 font-medium">Avg Angle</th>
                          <th className="py-2.5 pr-4 font-medium">Avg Daily Score</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dailyByPlanRows.map((row) => (
                          <tr
                            key={row.key}
                            className="border-b border-gray-100 last:border-0"
                          >
                            <td className="py-3 pr-4 font-medium text-gray-900">
                              {row.dateLabel}
                            </td>
                            <td className="py-3 pr-4">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                                {row.planTitle}
                              </span>
                            </td>
                            <td className="py-3 pr-4 text-gray-600">
                              {row.validSessions} valid / {row.sessions} total
                            </td>
                            <td className="py-3 pr-4 text-gray-700">
                              {row.repsCompleted} / {row.targetReps}
                            </td>
                            <td className="py-3 pr-4 text-gray-600">
                              {row.avgAngle ? `${row.avgAngle}°` : "—"}
                            </td>
                            <td className="py-3 pr-4">
                              <span className="font-semibold text-emerald-700">
                                {row.avgScore}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">
                  Combined Daily Breakdown
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-gray-500 border-b">
                      <tr>
                        <th className="py-2.5 pr-4 font-medium">Date</th>
                        <th className="py-2.5 pr-4 font-medium">Sessions</th>
                        <th className="py-2.5 pr-4 font-medium">Reps Completed</th>
                        <th className="py-2.5 pr-4 font-medium">Avg Angle</th>
                        <th className="py-2.5 pr-4 font-medium">Avg Daily Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dailySummary.map((day) => (
                        <tr key={day.date} className="border-b border-gray-100 last:border-0">
                          <td className="py-3 pr-4 font-medium text-gray-900">{day.label}</td>
                          <td className="py-3 pr-4 text-gray-600">
                            {day.validSessions} valid / {day.sessions} total
                          </td>
                          <td className="py-3 pr-4 text-gray-700">
                            {day.repsCompleted} / {day.targetReps}
                          </td>
                          <td className="py-3 pr-4 text-gray-600">
                            {day.avgAngle ? `${day.avgAngle}°` : "—"}
                          </td>
                          <td className="py-3 pr-4">
                            <span className="font-semibold text-emerald-700">
                              {day.avgScore}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: INDIVIDUAL EXERCISE PROGRESS */}
          {activeTab === "exercise" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {exerciseGroups.map((ex) => {
                  const selected = activeExerciseGroup?.key === ex.key;
                  return (
                    <button
                      key={ex.key}
                      type="button"
                      onClick={() => setSelectedExerciseKey(ex.key)}
                      className={`text-left p-5 rounded-xl border transition-all ${
                        selected
                          ? "bg-blue-50/70 border-blue-400 shadow-sm"
                          : "bg-white border-gray-200 hover:border-blue-200"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-gray-900">{ex.name}</h3>
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                          {ex.sessions.length} sessions
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 mt-4 text-xs">
                        <div>
                          <p className="text-gray-500">Avg Score</p>
                          <p className="text-base font-bold text-emerald-600">
                            {ex.avgScore}%
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-500">Total Reps</p>
                          <p className="text-base font-bold text-gray-900">{ex.totalReps}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Avg Angle</p>
                          <p className="text-base font-bold text-blue-600">{ex.avgAngle}°</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeExerciseGroup && (
                <>
                  <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-lg font-semibold text-gray-900">
                        {activeExerciseGroup.name} — Performance Trend
                      </h2>
                      <span className="text-sm text-gray-500">
                        Best Score:{" "}
                        <b className="text-emerald-600">{activeExerciseGroup.bestScore}%</b>
                      </span>
                    </div>
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={exerciseChartData}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis />
                          <Tooltip />
                          <Legend />
                          <Line
                            type="monotone"
                            dataKey="score"
                            stroke="#10b981"
                            strokeWidth={2}
                            name="Score (%)"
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

                  <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                    <h2 className="text-lg font-semibold text-gray-900 mb-4">
                      {activeExerciseGroup.name} — Session History
                    </h2>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="text-gray-500 border-b">
                          <tr>
                            <th className="py-2.5 pr-4 font-medium">Date</th>
                            <th className="py-2.5 pr-4 font-medium">Reps</th>
                            <th className="py-2.5 pr-4 font-medium">Avg Angle</th>
                            <th className="py-2.5 pr-4 font-medium">Score</th>
                            <th className="py-2.5 pr-4 font-medium">Status</th>
                            <th className="py-2.5 pr-4 font-medium">AI Report</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeExerciseGroup.sessions.map((s) => (
                            <tr key={s.id} className="border-b border-gray-100 last:border-0">
                              <td className="py-3 pr-4 text-gray-900 font-medium">
                                {format(parseISO(s.date), "MMM dd, yyyy")}
                              </td>
                              <td className="py-3 pr-4 text-gray-700">
                                {s.reps_completed} / {s.target_reps}
                              </td>
                              <td className="py-3 pr-4 text-gray-600">
                                {s.avg_joint_angle !== null ? `${s.avg_joint_angle}°` : "—"}
                              </td>
                              <td className="py-3 pr-4 font-semibold text-emerald-700">
                                {s.daily_score !== null ? `${s.daily_score}%` : "—"}
                              </td>
                              <td className="py-3 pr-4">
                                {s.tracking_lost ? (
                                  <span className="text-xs font-medium text-red-600">
                                    Tracking lost
                                  </span>
                                ) : (
                                  <span className="text-xs font-medium text-green-600">
                                    Valid
                                  </span>
                                )}
                              </td>
                              <td className="py-3 pr-4">
                                <button
                                  type="button"
                                  onClick={() => setSelectedSessionId(s.id)}
                                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
                                >
                                  View Report
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}

      <SessionAnalysisModal
        sessionId={selectedSessionId}
        onClose={() => setSelectedSessionId(null)}
      />
    </div>
  );
}
