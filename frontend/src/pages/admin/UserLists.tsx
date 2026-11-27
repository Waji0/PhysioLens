import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { useAdminPatients, useAdminPhysios, useAdminDoctors } from "@/api/roles";

function ListShell({
  title,
  headers,
  children,
  backTo = "/admin",
  backLabel = "Back to dashboard",
}: {
  title: string;
  headers: string[];
  children: React.ReactNode;
  backTo?: string;
  backLabel?: string;
}) {
  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <Link
            to={backTo}
            className="text-sm text-blue-600 hover:underline inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-4 h-4" /> {backLabel}
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 mt-2">{title}</h1>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 text-gray-500 border-b">
              <tr>
                {headers.map((h: string) => (
                  <th key={h} className="py-3 px-4 font-medium">
                    {h}
                  </th>
                ))}
                <th className="py-3 px-4" />
              </tr>
            </thead>
            <tbody>{children}</tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Row({ onClick, cells }: { onClick: () => void; cells: (string | number | null)[] }) {
  return (
    <tr onClick={onClick} className="border-b border-gray-50 hover:bg-blue-50 cursor-pointer transition-colors">
      {cells.map((c, i) => <td key={i} className="py-3 px-4 text-gray-700">{c ?? "—"}</td>)}
      <td className="py-3 px-4"><ChevronRight className="w-4 h-4 text-gray-400" /></td>
    </tr>
  );
}

export function AdminPatientsList() {
  const { data } = useAdminPatients();
  const navigate = useNavigate();
  return (
    <ListShell title="All Patients" headers={["Name", "Email"]}>
      {data?.map((p: any) => (
        <Row key={p.id} onClick={() => navigate(`/admin/patients/${p.id}`)} cells={[p.full_name, p.email]} />
      ))}
    </ListShell>
  );
}

export function AdminPhysiosList() {
  const { data } = useAdminPhysios();
  const navigate = useNavigate();
  return (
    <ListShell title="All Physiotherapists" headers={["Name", "Email", "Specialization", "Experience", "Status"]}>
      {data?.map((p: any) => (
        <Row key={p.id} onClick={() => navigate(`/admin/physios/${p.id}`)}
          cells={[p.full_name, p.email, p.specialization, `${p.experience_years} yrs`, p.approval_status]} />
      ))}
    </ListShell>
  );
}

export function AdminDoctorsList() {
  const { data } = useAdminDoctors();
  const navigate = useNavigate();
  return (
    <ListShell title="All Orthopedic Doctors" headers={["Name", "Email", "Specialization", "Hospital", "Status"]}>
      {data?.map((d: any) => (
        <Row key={d.id} onClick={() => navigate(`/admin/doctors/${d.id}`)}
          cells={[d.full_name, d.email, d.specialization, d.hospital_affiliation, d.approval_status]} />
      ))}
    </ListShell>
  );
}