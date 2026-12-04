import { useParams, Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useAdminPatientDetail, useAdminPatientHistory } from "@/api/roles";
import PatientHistoryChart from "@/components/PatientHistoryChart";

export default function AdminPatientDetail() {
  const { id } = useParams();
  const { data: p } = useAdminPatientDetail(id ?? null);
  const { data: history } = useAdminPatientHistory(id ?? null);

  if (!p) return <div className="p-10 text-gray-500">Loading…</div>;

  const valid = (history || []).filter((s: any) => !s.tracking_lost);
  const avg = valid.length
    ? Math.round(valid.reduce((a: number, s: any) => a + (s.daily_score || 0), 0) / valid.length)
    : 0;

  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-10 space-y-8">
      <div>
        <Link to="/admin/patients" className="text-sm text-blue-600 hover:underline inline-flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back to patients
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 mt-2">{p.full_name}</h1>
        <p className="text-gray-500">{p.email}{p.mobile ? ` • ${p.mobile}` : ""}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {[
          { label: "Current Streak", value: `${p.current_streak} Days` },
          { label: "Longest Streak", value: `${p.longest_streak}` },
          { label: "Avg Score", value: `${avg}%` },
          { label: "Valid Sessions", value: valid.length },
        ].map((s) => (
          <div key={s.label} className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
            <p className="text-sm font-medium text-gray-500">{s.label}</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
          <h2 className="text-xl font-semibold">Care Team & Medical Info</h2>
          <div className="text-sm space-y-2">
            <p><span className="text-gray-500">Physiotherapist:</span> <b>{p.assigned_physio ?? "None"}</b></p>
            <p><span className="text-gray-500">Orthopedic Doctor:</span> <b>{p.assigned_doctor ?? "None"}</b></p>
            <p><span className="text-gray-500">DOB:</span> {p.dob ?? "—"} • <span className="text-gray-500">Gender:</span> {p.gender ?? "—"}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500 mb-2">Medical History</p>
            <div className="flex flex-wrap gap-2">
              {(p.medical_history || []).length === 0 && <span className="text-sm text-gray-400">None recorded</span>}
              {p.medical_history?.map((m: string, i: number) => (
                <span key={i} className="px-3 py-1 bg-red-50 text-red-700 border border-red-100 rounded-full text-xs font-medium">{m}</span>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h2 className="text-xl font-semibold mb-4">Progress History</h2>
          <PatientHistoryChart history={history || []} />
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <h2 className="text-xl font-semibold mb-4">Session Log</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-gray-500 border-b">
              <tr>
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 pr-4">Reps</th>
                <th className="py-2 pr-4">Avg Angle</th>
                <th className="py-2 pr-4">Score</th>
                <th className="py-2 pr-4">Status</th>
              </tr>
            </thead>
            <tbody>
              {(history || []).slice(0, 30).map((s: any) => (
                <tr key={s.id} className="border-b border-gray-50">
                  <td className="py-2 pr-4 text-gray-500">{format(parseISO(s.date), "MMM dd, yyyy")}</td>
                  <td className="py-2 pr-4">{s.reps_completed}/{s.target_reps}</td>
                  <td className="py-2 pr-4">{s.avg_joint_angle ? `${s.avg_joint_angle}°` : "—"}</td>
                  <td className="py-2 pr-4 font-medium">{s.daily_score ?? "—"}</td>
                  <td className="py-2 pr-4">
                    {s.tracking_lost
                      ? <span className="text-red-600 text-xs font-medium">Tracking lost</span>
                      : <span className="text-green-600 text-xs font-medium">Valid</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}