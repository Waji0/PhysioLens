import { useState } from "react";
import { toast } from "sonner";
import { useAppSelector } from "@/store";
import { Button } from "@/components/ui";
import {
  useAdminStats, usePendingProfessionals, useAuditLogs,
  useAdminPatients, useAdminDoctors, useApprovePro, useRejectPro, useAssignDoctor,
} from "@/api/roles";
import { format, parseISO } from "date-fns";

import { useNavigate } from "react-router-dom";

import { useCareTeams, useAssignPhysio, useAdminSessions, useAdminPhysios } from "@/api/roles";
import SessionAnalysisModal from "@/components/SessionAnalysisModal";


export default function AdminDashboard() {
  const user = useAppSelector((s) => s.auth.user);
  const { data: stats } = useAdminStats();
  const { data: pending } = usePendingProfessionals();
  const { data: logs } = useAuditLogs();
  const { data: patients } = useAdminPatients();
  const { data: doctors } = useAdminDoctors();
  const approve = useApprovePro();
  const reject = useRejectPro();
  const assignDoctor = useAssignDoctor();

  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const { data: careTeams } = useCareTeams();
  const { data: sessions } = useAdminSessions();
  const { data: physios } = useAdminPhysios();
  const assignPhysio = useAssignPhysio();

  const navigate = useNavigate();

  const formatErr = (err: any, fallback: string) => {
    const detail = err?.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) return detail.map((d: any) => d.msg || String(d)).join("; ");
    return fallback;
  };

  const handleReject = (id: string, name: string) => {
    const reason = window.prompt(`Rejection reason for ${name}:`);
    if (!reason) return;
    reject.mutate(
      { id, reason },
      {
        onSuccess: () => toast.success("Professional rejected"),
        onError: (err) => toast.error(formatErr(err, "Failed to reject professional")),
      },
    );
  };

  const handleAssign = () => {
    if (!patientId || !doctorId) {
      toast.error("Select both patient and doctor");
      return;
    }
    assignDoctor.mutate(
      { patientId, doctorId },
      {
        onSuccess: () => toast.success("Doctor assigned"),
        onError: (err) => toast.error(formatErr(err, "Failed to assign doctor")),
      },
    );
  };

  return (
    <div className="mx-auto max-w-7xl p-6 md:p-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Admin Panel</h1>
        <p className="text-gray-500 mt-1">
          Signed in as{" "}
          <span className="font-medium text-gray-700">{user?.full_name}</span> —
          Platform management & security overview
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {/* {[
          { label: "Patients", value: stats?.total_patients ?? 0, color: "text-blue-600" },
          { label: "Physiotherapists", value: stats?.total_physios ?? 0, color: "text-green-600" },
          { label: "Orthopedic Doctors", value: stats?.total_doctors ?? 0, color: "text-purple-600" },
          { label: "Pending Approvals", value: stats?.pending_approvals ?? 0, color: "text-yellow-600" },
        ].map((s) => (
          <div key={s.label} className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
            <p className="text-sm font-medium text-gray-500">{s.label}</p>
            <p className={`text-4xl font-bold mt-2 ${s.color}`}>{s.value}</p>
          </div>
        ))} */}
        {[
          {
            label: "Patients",
            value: stats?.total_patients ?? 0,
            color: "text-blue-600",
            to: "/admin/patients",
          },
          {
            label: "Physiotherapists",
            value: stats?.total_physios ?? 0,
            color: "text-green-600",
            to: "/admin/physios",
          },
          {
            label: "Orthopedic Doctors",
            value: stats?.total_doctors ?? 0,
            color: "text-purple-600",
            to: "/admin/doctors",
          },
          {
            label: "Pending Approvals",
            value: stats?.pending_approvals ?? 0,
            color: "text-yellow-600",
            to: null,
          },
        ].map((s) => (
          <div
            key={s.label}
            onClick={() => s.to && navigate(s.to)}
            className={`bg-white p-6 rounded-xl border border-gray-200 shadow-sm ${s.to ? "cursor-pointer hover:border-blue-300 hover:shadow-md transition-all" : ""}`}
          >
            <p className="text-sm font-medium text-gray-500">{s.label}</p>
            <p className={`text-4xl font-bold mt-2 ${s.color}`}>{s.value}</p>
            {s.to && (
              <p className="text-xs text-blue-500 mt-2">Click to view all →</p>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Pending approvals */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h2 className="text-xl font-semibold mb-4">
            Pending Professional Approvals
          </h2>
          {(!pending || pending.length === 0) && (
            <p className="text-sm text-gray-500">Nothing to review.</p>
          )}
          <div className="space-y-3">
            {pending?.map((p: any) => (
              <div
                key={p.id}
                className="p-4 bg-yellow-50 border border-yellow-100 rounded-lg"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium text-gray-900">{p.full_name}</p>
                    <p className="text-xs text-gray-500">
                      {p.role} • {p.specialization}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      License: {p.license_number}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={() =>
                        approve.mutate(p.id, {
                          onSuccess: () =>
                            toast.success(`${p.full_name} approved`),
                        })
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => handleReject(p.id, p.full_name)}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Doctor assignment */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm h-fit">
          <h2 className="text-xl font-semibold mb-4">
            Assign Doctor to Patient
          </h2>
          <div className="space-y-3">
            <select
              className="w-full h-10 rounded-md border border-gray-300 px-3 text-sm"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
            >
              <option value="">Select patient…</option>
              {patients?.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.email})
                </option>
              ))}
            </select>
            <select
              className="w-full h-10 rounded-md border border-gray-300 px-3 text-sm"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
            >
              <option value="">Select doctor…</option>
              {doctors?.map((d: any) => (
                <option key={d.id} value={d.id}>
                  {d.full_name}
                </option>
              ))}
            </select>
            <Button className="w-full" onClick={handleAssign}>
              Assign Doctor
            </Button>
          </div>
        </div>
      </div>

      {/* Audit logs */}
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <h2 className="text-xl font-semibold mb-4">Security & Audit Logs</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-gray-500 border-b">
              <tr>
                <th className="py-2 pr-4">Time</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Resource</th>
              </tr>
            </thead>
            <tbody>
              {logs?.map((l: any) => (
                <tr key={l.id} className="border-b border-gray-50">
                  <td className="py-2 pr-4 text-gray-500">
                    {format(parseISO(l.created_at), "MMM dd, HH:mm")}
                  </td>
                  <td className="py-2 pr-4 font-medium text-gray-900">
                    {l.action}
                  </td>
                  <td className="py-2 pr-4 text-gray-500">
                    {l.resource_type} • {l.resource_id?.slice(0, 8)}…
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Care Teams */}
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <h2 className="text-xl font-semibold mb-4">
          Care Teams (who is under whom)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-gray-500 border-b">
              <tr>
                <th className="py-2 pr-4">Patient</th>
                <th className="py-2 pr-4">Physiotherapist</th>
                <th className="py-2 pr-4">Orthopedic Doctor</th>
              </tr>
            </thead>
            <tbody>
              {careTeams?.map((ct: any) => (
                <tr key={ct.patient_id} className="border-b border-gray-50">
                  <td className="py-2 pr-4 font-medium text-gray-900">
                    {ct.patient_name}
                    <span className="block text-xs text-gray-400">
                      {ct.patient_email}
                    </span>
                  </td>
                  <td className="py-2 pr-4">
                    <select
                      value={ct.physio_id ?? ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        assignPhysio.mutate(
                          {
                            patientId: ct.patient_id,
                            physioId: val,
                          },
                          {
                            onSuccess: () => toast.success("Physio updated"),
                            onError: (err) => toast.error(formatErr(err, "Failed to update physio")),
                          },
                        );
                      }}
                      className="h-9 rounded-md border border-gray-300 px-2 text-sm"
                    >
                      <option value="">— none —</option>
                      {physios?.map((p: any) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 pr-4">
                    <select
                      value={ct.doctor_id ?? ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        assignDoctor.mutate(
                          {
                            patientId: ct.patient_id,
                            doctorId: val,
                          },
                          {
                            onSuccess: () => toast.success("Doctor updated"),
                            onError: (err) => toast.error(formatErr(err, "Failed to update doctor")),
                          },
                        );
                      }}
                      className="h-9 rounded-md border border-gray-300 px-2 text-sm"
                    >
                      <option value="">— none —</option>
                      {doctors?.map((d: any) => (
                        <option key={d.id} value={d.id}>
                          {d.full_name}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Session Monitor */}
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <h2 className="text-xl font-semibold mb-4">
          Platform Session Monitor (latest 100)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-gray-500 border-b">
              <tr>
                <th className="py-2 pr-4">Patient</th>
                <th className="py-2 pr-4">Exercise</th>
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 pr-4">Reps</th>
                <th className="py-2 pr-4">Score</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Report</th>
              </tr>
            </thead>
            <tbody>
              {sessions?.map((s: any) => (
                <tr key={s.id} className="border-b border-gray-50">
                  <td className="py-2 pr-4 text-gray-900">{s.patient_name}</td>
                  <td className="py-2 pr-4 text-gray-600">{s.exercise_name}</td>
                  <td className="py-2 pr-4 text-gray-500">{s.date}</td>
                  <td className="py-2 pr-4">
                    {s.reps_completed}/{s.target_reps}
                  </td>
                  <td className="py-2 pr-4 font-medium">
                    {s.daily_score ?? "—"}
                  </td>
                  <td className="py-2 pr-4">
                    {s.tracking_lost ? (
                      <span className="text-red-600 text-xs font-medium">
                        Tracking lost
                      </span>
                    ) : (
                      <span className="text-green-600 text-xs font-medium">
                        Valid
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-4">
                    <Button
                      variant="outline"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setSelectedSessionId(s.id)}
                    >
                      AI Report
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <SessionAnalysisModal
        sessionId={selectedSessionId}
        onClose={() => setSelectedSessionId(null)}
      />
    </div>
  );
}