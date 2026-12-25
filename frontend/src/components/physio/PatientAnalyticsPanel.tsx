import { useMemo, useState } from "react";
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
import { Activity, Calendar, ClipboardList, Dumbbell, Layers } from "lucide-react";
import {
  aggregateByTimeframe,
  computeSummaryStats,
  enrichSessions,
  groupByExercise,
  groupByPlan,
  type PlanRef,
  type RawSession,
  type Timeframe,
} from "@/lib/progressAnalytics";

type AnalyticsMode = "combined" | "plan" | "exercise";

interface PatientAnalyticsPanelProps {
  patientName?: string;
  history: RawSession[] | undefined;
  plans?: PlanRef[] | undefined;
  library?: Array<{ id?: string; name?: string }> | undefined;
}

const TIMEFRAMES: Array<{ id: Timeframe; label: string }> = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
];

export default function PatientAnalyticsPanel({
  patientName,
  history,
  plans,
  library,
}: PatientAnalyticsPanelProps) {
  const [mode, setMode] = useState<AnalyticsMode>("combined");
  const [timeframe, setTimeframe] = useState<Timeframe>("daily");
  const [selectedPlanKey, setSelectedPlanKey] = useState<string>("");
  const [selectedExerciseKey, setSelectedExerciseKey] = useState<string>("");

  const enriched = useMemo(
    () => enrichSessions(history, plans, library),
    [history, plans, library]
  );

  const planGroups = useMemo(() => groupByPlan(enriched, plans), [enriched, plans]);
  const exerciseGroups = useMemo(() => groupByExercise(enriched), [enriched]);

  const activePlanGroup = useMemo(
    () => planGroups.find((g) => g.key === selectedPlanKey) || planGroups[0] || null,
    [planGroups, selectedPlanKey]
  );

  const activeExerciseGroup = useMemo(
    () =>
      exerciseGroups.find((g) => g.key === selectedExerciseKey) ||
      exerciseGroups[0] ||
      null,
    [exerciseGroups, selectedExerciseKey]
  );

  const scopedSessions = useMemo(() => {
    if (mode === "plan") return activePlanGroup?.sessions || [];
    if (mode === "exercise") return activeExerciseGroup?.sessions || [];
    return enriched;
  }, [mode, activePlanGroup, activeExerciseGroup, enriched]);

  const stats = useMemo(() => computeSummaryStats(scopedSessions), [scopedSessions]);

  const buckets = useMemo(
    () => aggregateByTimeframe(scopedSessions, timeframe),
    [scopedSessions, timeframe]
  );

  const chartData = useMemo(() => [...buckets].reverse(), [buckets]);

  const scopeHeading =
    mode === "plan"
      ? activePlanGroup
        ? `Plan: ${activePlanGroup.label}`
        : "Plan-Wise Progress"
      : mode === "exercise"
        ? activeExerciseGroup
          ? `Exercise: ${activeExerciseGroup.label}`
          : "Exercise-Wise Progress"
        : "All Plans & Exercises (Combined)";

  return (
    <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-6">
      {/* Header + Mode Switcher + Timeframe Switcher */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">
            {patientName ? `Progress Analytics — ${patientName}` : "Progress Analytics"}
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Inspect combined, plan-wise, or exercise-wise progress broken down by day, week, or month.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Tabs */}
          <div className="inline-flex bg-gray-100 p-1 rounded-lg border border-gray-200">
            {[
              { id: "combined" as const, label: "All Progress", icon: Layers },
              { id: "plan" as const, label: "Plan-Wise", icon: ClipboardList },
              { id: "exercise" as const, label: "Exercise-Wise", icon: Dumbbell },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    active
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Timeframe Pills */}
          <div className="inline-flex bg-gray-100 p-1 rounded-lg border border-gray-200">
            {TIMEFRAMES.map((tf) => {
              const active = timeframe === tf.id;
              return (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                    active
                      ? "bg-white text-emerald-700 shadow-sm border border-emerald-200"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  <Calendar className="w-3 h-3" />
                  {tf.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Plan selector cards (in Plan-Wise mode) */}
      {mode === "plan" && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Select Plan ({planGroups.length})
          </p>
          {planGroups.length === 0 ? (
            <p className="text-sm text-gray-500">No plans or sessions found for this patient.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {planGroups.map((g) => {
                const selected = activePlanGroup?.key === g.key;
                return (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => setSelectedPlanKey(g.key)}
                    className={`text-left p-4 rounded-xl border transition-all ${
                      selected
                        ? "bg-emerald-50/70 border-emerald-400 shadow-sm"
                        : "bg-gray-50/70 border-gray-200 hover:border-emerald-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-gray-900 truncate">
                        {g.label}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600 shrink-0">
                        {g.totalSessions} sessions
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
                      <div>
                        <p className="text-gray-500">Avg Score</p>
                        <p className="font-bold text-emerald-600">{g.avgScore}%</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Total Reps</p>
                        <p className="font-bold text-gray-900">{g.totalReps}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Completion</p>
                        <p className="font-bold text-blue-600">{g.completionRate}%</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Exercise selector cards (in Exercise-Wise mode) */}
      {mode === "exercise" && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Select Exercise ({exerciseGroups.length})
          </p>
          {exerciseGroups.length === 0 ? (
            <p className="text-sm text-gray-500">No exercise sessions recorded yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {exerciseGroups.map((g) => {
                const selected = activeExerciseGroup?.key === g.key;
                return (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => setSelectedExerciseKey(g.key)}
                    className={`text-left p-4 rounded-xl border transition-all ${
                      selected
                        ? "bg-emerald-50/70 border-emerald-400 shadow-sm"
                        : "bg-gray-50/70 border-gray-200 hover:border-emerald-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-gray-900 truncate">
                        {g.label}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600 shrink-0">
                        {g.totalSessions} sessions
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
                      <div>
                        <p className="text-gray-500">Avg Score</p>
                        <p className="font-bold text-emerald-600">{g.avgScore}%</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Total Reps</p>
                        <p className="font-bold text-gray-900">{g.totalReps}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Avg Angle</p>
                        <p className="font-bold text-blue-600">{g.avgAngle}°</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* KPI Row for Current Scope */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            Average Score
          </p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{stats.avgScore}%</p>
        </div>
        <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            Valid Sessions
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {stats.validSessions}
            <span className="text-xs font-normal text-gray-400"> / {stats.totalSessions}</span>
          </p>
        </div>
        <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            Total Reps
          </p>
          <p className="text-2xl font-bold text-indigo-600 mt-1">{stats.totalReps}</p>
        </div>
        <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            Rep Completion
          </p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{stats.completionRate}%</p>
        </div>
      </div>

      {/* Charts + Period Breakdown Table */}
      {buckets.length === 0 ? (
        <div className="py-10 text-center text-sm text-gray-500 flex flex-col items-center gap-2 border border-dashed border-gray-200 rounded-xl">
          <Activity className="w-7 h-7 text-gray-300" />
          <p>No sessions recorded for {scopeHeading.toLowerCase()} yet.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/40">
              <h3 className="text-sm font-semibold text-gray-800 mb-3">
                {scopeHeading} — {timeframe.charAt(0).toUpperCase() + timeframe.slice(1)} Score & Angle Trend
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="shortLabel" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="avgScore"
                      stroke="#10b981"
                      strokeWidth={2}
                      name="Avg Score (%)"
                    />
                    <Line
                      type="monotone"
                      dataKey="avgAngle"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      name="Avg Angle (°)"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/40">
              <h3 className="text-sm font-semibold text-gray-800 mb-3">
                {scopeHeading} — {timeframe.charAt(0).toUpperCase() + timeframe.slice(1)} Rep Volume & Completion
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="shortLabel" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="repsCompleted" fill="#6366f1" name="Reps Completed" />
                    <Bar dataKey="completionRate" fill="#10b981" name="Completion (%)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Breakdown Table */}
          <div className="overflow-x-auto border border-gray-200 rounded-xl">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase tracking-wide text-gray-500 border-b border-gray-200 bg-gray-50">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">
                    {timeframe === "daily"
                      ? "Date"
                      : timeframe === "weekly"
                        ? "Week"
                        : "Month"}
                  </th>
                  <th className="py-2.5 px-4 font-semibold">Sessions</th>
                  <th className="py-2.5 px-4 font-semibold">Reps</th>
                  <th className="py-2.5 px-4 font-semibold">Completion</th>
                  <th className="py-2.5 px-4 font-semibold">Avg Angle</th>
                  <th className="py-2.5 px-4 font-semibold">Avg Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {buckets.map((row) => (
                  <tr key={row.key} className="hover:bg-gray-50/70">
                    <td className="py-2.5 px-4 font-medium text-gray-900">{row.label}</td>
                    <td className="py-2.5 px-4 text-gray-600">
                      {row.validSessions} valid / {row.sessions} total
                    </td>
                    <td className="py-2.5 px-4 text-gray-700">
                      {row.repsCompleted} / {row.targetReps}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-blue-700">
                      {row.completionRate}%
                    </td>
                    <td className="py-2.5 px-4 text-gray-600">
                      {row.avgAngle ? `${row.avgAngle}°` : "—"}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-emerald-700">
                      {row.avgScore}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
