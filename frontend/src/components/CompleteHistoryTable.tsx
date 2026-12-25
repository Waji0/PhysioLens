import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { Activity, ChevronLeft, ChevronRight, FileBarChart2, Filter } from "lucide-react";
import SessionAnalysisModal from "@/components/SessionAnalysisModal";
import {
  enrichSessions,
  type PlanRef,
  type RawSession,
} from "@/lib/progressAnalytics";

interface CompleteHistoryTableProps {
  history: RawSession[] | undefined;
  plans?: PlanRef[] | undefined;
  library?: Array<{ id?: string; name?: string }> | undefined;
  title?: string;
  subtitle?: string;
  pageSize?: number;
}

export default function CompleteHistoryTable({
  history,
  plans,
  library,
  title = "Complete Session History",
  subtitle = "Full chronological record of recorded exercise sessions and AI form reports.",
  pageSize = 10,
}: CompleteHistoryTableProps) {
  const [planFilter, setPlanFilter] = useState<string>("ALL");
  const [exerciseFilter, setExerciseFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "VALID" | "TRACKING_LOST">("ALL");
  const [page, setPage] = useState<number>(1);
  const [showAll, setShowAll] = useState<boolean>(false);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const enriched = useMemo(
    () => enrichSessions(history, plans, library),
    [history, plans, library]
  );

  const planOptions = useMemo(() => {
    const map = new Map<string, string>();
    enriched.forEach((s) => map.set(s.resolvedPlanId, s.resolvedPlanTitle));
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [enriched]);

  const exerciseOptions = useMemo(() => {
    const set = new Set<string>();
    enriched.forEach((s) => set.add(s.resolvedExerciseName));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [enriched]);

  const filtered = useMemo(() => {
    return enriched.filter((s) => {
      if (planFilter !== "ALL" && s.resolvedPlanId !== planFilter) return false;
      if (exerciseFilter !== "ALL" && s.resolvedExerciseName !== exerciseFilter) return false;
      if (statusFilter === "VALID" && s.tracking_lost) return false;
      if (statusFilter === "TRACKING_LOST" && !s.tracking_lost) return false;
      return true;
    });
  }, [enriched, planFilter, exerciseFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRows = showAll
    ? filtered
    : filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const resetPagination = () => setPage(1);

  return (
    <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
            <FileBarChart2 className="w-5 h-5 text-indigo-600" />
            {title}
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700">
              {filtered.length} {filtered.length === 1 ? "session" : "sessions"}
            </span>
          </h2>
          {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
        </div>

        {enriched.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 mr-1">
              <Filter className="w-3.5 h-3.5" /> Filters:
            </span>
            <select
              value={planFilter}
              onChange={(e) => {
                setPlanFilter(e.target.value);
                resetPagination();
              }}
              aria-label="Filter history by plan"
              className="h-9 rounded-lg border border-gray-300 bg-white px-2.5 text-xs text-gray-700"
            >
              <option value="ALL">All Plans</option>
              {planOptions.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={exerciseFilter}
              onChange={(e) => {
                setExerciseFilter(e.target.value);
                resetPagination();
              }}
              aria-label="Filter history by exercise"
              className="h-9 rounded-lg border border-gray-300 bg-white px-2.5 text-xs text-gray-700"
            >
              <option value="ALL">All Exercises</option>
              {exerciseOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "ALL" | "VALID" | "TRACKING_LOST");
                resetPagination();
              }}
              aria-label="Filter history by status"
              className="h-9 rounded-lg border border-gray-300 bg-white px-2.5 text-xs text-gray-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="VALID">Valid Only</option>
              <option value="TRACKING_LOST">Tracking Lost</option>
            </select>
          </div>
        )}
      </div>

      {enriched.length === 0 ? (
        <div className="py-10 text-center text-sm text-gray-500 flex flex-col items-center gap-2">
          <Activity className="w-7 h-7 text-gray-300" />
          <p>No exercise sessions recorded yet.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-8 text-center text-sm text-gray-500">
          No sessions match the selected filters.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase tracking-wide text-gray-500 border-b border-gray-200 bg-gray-50/70">
                <tr>
                  <th className="py-3 px-3 font-semibold">Date & Time</th>
                  <th className="py-3 px-3 font-semibold">Plan</th>
                  <th className="py-3 px-3 font-semibold">Exercise</th>
                  <th className="py-3 px-3 font-semibold">Reps</th>
                  <th className="py-3 px-3 font-semibold">Avg Angle</th>
                  <th className="py-3 px-3 font-semibold">Score</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-3 font-semibold text-right">AI Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleRows.map((s) => {
                  const dateLabel = format(parseISO(s.date), "MMM dd, yyyy");
                  const timeLabel = s.created_at
                    ? format(parseISO(s.created_at), "hh:mm a")
                    : "";
                  const score = s.daily_score;
                  const scoreClass =
                    score == null
                      ? "text-gray-400"
                      : score >= 80
                        ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                        : score >= 60
                          ? "text-amber-700 bg-amber-50 border-amber-200"
                          : "text-red-700 bg-red-50 border-red-200";

                  return (
                    <tr key={s.id} className="hover:bg-gray-50/70 transition-colors">
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-medium text-gray-900">{dateLabel}</div>
                        {timeLabel && (
                          <div className="text-[11px] text-gray-400">{timeLabel}</div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {s.resolvedPlanTitle}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium text-gray-800">
                        {s.resolvedExerciseName}
                      </td>
                      <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                        <span className="font-semibold text-gray-900">
                          {s.reps_completed}
                        </span>{" "}
                        / {s.target_reps}
                      </td>
                      <td className="py-3 px-3 text-gray-600 whitespace-nowrap">
                        {s.avg_joint_angle != null ? `${s.avg_joint_angle}°` : "—"}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {score != null ? (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${scoreClass}`}
                          >
                            {Math.round(score * 10) / 10}%
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {s.tracking_lost ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-200">
                            Tracking Lost
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">
                            Valid
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedSessionId(s.id)}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
                        >
                          View Report
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filtered.length > pageSize && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-gray-100 text-xs text-gray-600">
              <div>
                {showAll
                  ? `Showing all ${filtered.length} sessions`
                  : `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(
                      safePage * pageSize,
                      filtered.length
                    )} of ${filtered.length} sessions`}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="px-2.5 py-1 rounded-md border border-gray-200 hover:bg-gray-50 font-medium text-gray-700"
                >
                  {showAll ? "Paginate" : "Show All"}
                </button>
                {!showAll && (
                  <>
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-gray-200 hover:bg-gray-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> Prev
                    </button>
                    <span className="font-medium">
                      Page {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-gray-200 hover:bg-gray-50 disabled:opacity-40"
                    >
                      Next <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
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
