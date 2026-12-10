import { useQuery } from "@tanstack/react-query";
import { Activity, CheckCircle2, Cpu, Loader2, X, XCircle } from "lucide-react";
import { api } from "@/api/client";
import { Button } from "@/components/ui";

interface SessionAnalysisModalProps {
  sessionId: string | null;
  onClose: () => void;
}

export default function SessionAnalysisModal({
  sessionId,
  onClose,
}: SessionAnalysisModalProps) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["sessionAnalysis", sessionId],
    queryFn: () => api.get(`/sessions/${sessionId}/analysis`).then((r) => r.data),
    enabled: !!sessionId,
  });

  if (!sessionId) return null;

  const analysis = data?.analysis;
  const repDetails: any[] = analysis?.rep_details || [];
  const mlSummary = analysis?.classifier?.session_summary;
  const mlReps: any[] = analysis?.classifier?.rep_results || [];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-gray-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                AI Session Report {data?.exercise_name ? `— ${data.exercise_name}` : ""}
              </h2>
              {data?.date && (
                <p className="text-xs text-gray-500">
                  Date: {data.date} · Reps: {data.reps_completed}/{data.target_reps}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
            aria-label="Close report"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {isLoading && (
            <div className="py-12 flex flex-col items-center gap-2 text-gray-500 text-sm">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
              Loading stored AI analysis...
            </div>
          )}

          {isError && (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              Could not load session analysis (you may not have permission or the session was not found).
            </div>
          )}

          {data && !isLoading && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div className="text-[11px] text-gray-500 uppercase font-semibold">Daily Score</div>
                  <div className="text-xl font-bold text-emerald-600 mt-0.5">
                    {data.daily_score != null ? `${Math.round(data.daily_score)}%` : "—"}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div className="text-[11px] text-gray-500 uppercase font-semibold">Reps</div>
                  <div className="text-xl font-bold text-gray-900 mt-0.5">
                    {data.reps_completed}/{data.target_reps}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div className="text-[11px] text-gray-500 uppercase font-semibold">Avg Angle</div>
                  <div className="text-xl font-bold text-blue-600 mt-0.5">
                    {data.avg_joint_angle != null ? `${data.avg_joint_angle}°` : "—"}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div className="text-[11px] text-gray-500 uppercase font-semibold">Duration</div>
                  <div className="text-xl font-bold text-gray-900 mt-0.5">
                    {analysis?.duration_seconds != null ? `${analysis.duration_seconds}s` : "—"}
                  </div>
                </div>
              </div>

              {!analysis ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
                  No detailed NeuralStride per-rep report was recorded for this session.
                </div>
              ) : (
                <>
                  {mlSummary && (
                    <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase text-indigo-700">
                        <Activity className="w-4 h-4" /> CNN-LSTM Quality Summary
                      </div>
                      <div className="text-sm text-gray-800 flex flex-wrap gap-x-6 gap-y-1">
                        <span>
                          Avg Quality: <b>{Math.round(mlSummary.avg_rep_quality_percent ?? 0)}%</b>
                        </span>
                        <span>
                          Clean Reps: <b>{mlSummary.clean_reps ?? 0}/{mlSummary.total_reps ?? mlReps.length}</b>
                        </span>
                      </div>
                    </div>
                  )}

                  {analysis.form_issues && (
                    <div className="text-sm text-gray-700">
                      <span className="font-semibold text-gray-900">Form Issues Summary: </span>
                      {analysis.form_issues}
                    </div>
                  )}

                  {repDetails.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                        Per-Rep Breakdown ({repDetails.length} reps)
                      </h3>
                      <div className="overflow-x-auto border border-gray-200 rounded-xl">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-gray-50 text-gray-500 border-b">
                            <tr>
                              <th className="py-2 px-3">Rep</th>
                              <th className="py-2 px-3">Side</th>
                              <th className="py-2 px-3">Angle</th>
                              <th className="py-2 px-3">Status</th>
                              <th className="py-2 px-3">Issues</th>
                              {mlReps.length > 0 && <th className="py-2 px-3">ML Quality</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {repDetails.map((r: any, idx: number) => {
                              const ml = mlReps.find((m) => m.rep_id === r.rep) || mlReps[idx];
                              return (
                                <tr key={idx}>
                                  <td className="py-2 px-3 font-medium">#{r.rep}</td>
                                  <td className="py-2 px-3">{r.side || "—"}</td>
                                  <td className="py-2 px-3">{r.avg_knee_angle ?? "—"}°</td>
                                  <td className="py-2 px-3">
                                    {r.clean ? (
                                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                        <CheckCircle2 className="w-3.5 h-3.5" /> Clean
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-red-600 font-medium">
                                        <XCircle className="w-3.5 h-3.5" /> Fault
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2 px-3 text-gray-600">
                                    {r.issues?.length ? r.issues.join(", ") : "None"}
                                  </td>
                                  {mlReps.length > 0 && (
                                    <td className="py-2 px-3 font-semibold text-indigo-700">
                                      {ml?.rep_quality_percent != null
                                        ? `${Math.round(ml.rep_quality_percent)}%`
                                        : "—"}
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>

        <div className="px-6 py-3 border-t border-gray-100 flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
