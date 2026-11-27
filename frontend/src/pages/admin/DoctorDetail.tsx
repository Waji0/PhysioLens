import { useParams, Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useAdminDoctorDetail } from "@/api/roles";

export default function AdminDoctorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: d } = useAdminDoctorDetail(id ?? null);

  if (!d) return <div className="p-10 text-gray-500">Loading…</div>;

  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-10 space-y-8">
      <div>
        <Link to="/admin/doctors" className="text-sm text-blue-600 hover:underline inline-flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back to doctors
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 mt-2">Dr. {d.full_name}</h1>
        <p className="text-gray-500">{d.email} • {d.specialization} • {d.hospital_affiliation ?? "Independent"}</p>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {[
          { label: "Assigned Patients", value: d.stats.assigned_patients },
          { label: "Total Sessions", value: d.stats.total_sessions },
          { label: "Avg Patient Score", value: d.stats.avg_score ? `${d.stats.avg_score}%` : "—" },
        ].map((s) => (
          <div key={s.label} className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
            <p className="text-sm font-medium text-gray-500">{s.label}</p>
            <p className="text-3xl font-bold text-purple-600 mt-2">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <h2 className="text-xl font-semibold mb-4">Patients Under Care</h2>
        <div className="space-y-2">
          {d.patients.length === 0 && <p className="text-sm text-gray-500">No patients assigned yet.</p>}
          {d.patients.map((pat: any) => (
            <button key={pat.id} onClick={() => navigate(`/admin/patients/${pat.id}`)}
              className="w-full text-left p-3 rounded-lg border border-gray-100 bg-gray-50 hover:bg-blue-50 transition-colors">
              <p className="font-medium text-gray-900">{pat.full_name}</p>
              <p className="text-xs text-gray-500">{pat.email}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}