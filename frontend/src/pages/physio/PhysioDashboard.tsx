import { Link } from "react-router-dom";
import { ArrowRight, ClipboardList, TrendingUp, Users } from "lucide-react";
import { toast } from "sonner";
import { useAppSelector } from "@/store";
import { Button } from "@/components/ui";
import {
  useMyPatientsPhysio,
  usePendingRequests,
  useRespondRequest,
} from "@/api/roles";

interface PhysioPatient {
  patient_id: string;
  full_name: string;
  email: string;
}

interface PendingCoachRequest {
  id: string;
  patient_name: string;
}

export default function PhysioDashboard() {
  const user = useAppSelector((s) => s.auth.user);
  const { data: requests } = usePendingRequests();
  const { data: patients } = useMyPatientsPhysio();
  const respond = useRespondRequest();

  const requestList = (requests || []) as PendingCoachRequest[];
  const patientList = (patients || []) as PhysioPatient[];

  const handleRespond = (id: string, accept: boolean) => {
    respond.mutate(
      { id, accept },
      {
        onSuccess: () =>
          toast.success(accept ? "Patient accepted." : "Request rejected."),
        onError: () => toast.error("Could not process request."),
      }
    );
  };

  return (
    <div className="mx-auto max-w-7xl p-6 md:p-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Physiotherapist Workspace
        </h1>
        <p className="text-gray-500 mt-1">Welcome, {user?.full_name}</p>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link
          to="/physio/requests"
          className="group bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:border-emerald-300 hover:shadow-md transition-all flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Patient Requests</p>
              <p className="text-4xl font-bold text-amber-600 mt-2">
                {requestList.length}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <ClipboardList className="w-5 h-5" />
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 group-hover:translate-x-0.5 transition-transform">
            Manage requests <ArrowRight className="w-4 h-4" />
          </span>
        </Link>

        <Link
          to="/physio/patients"
          className="group bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:border-emerald-300 hover:shadow-md transition-all flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Active Patients</p>
              <p className="text-4xl font-bold text-emerald-600 mt-2">
                {patientList.length}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 group-hover:translate-x-0.5 transition-transform">
            Open patient list & plans <ArrowRight className="w-4 h-4" />
          </span>
        </Link>

        <Link
          to="/physio/progress"
          className="group bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:border-emerald-300 hover:shadow-md transition-all flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Patient Progress</p>
              <p className="text-lg font-semibold text-gray-900 mt-2">
                Plan, Exercise & Timeframe Analytics
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 group-hover:translate-x-0.5 transition-transform">
            View progress analytics <ArrowRight className="w-4 h-4" />
          </span>
        </Link>
      </div>

      {/* Compact Previews */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              Pending Requests
            </h2>
            <Link
              to="/physio/requests"
              className="text-sm font-medium text-emerald-700 hover:underline"
            >
              View all
            </Link>
          </div>

          {requestList.length === 0 ? (
            <p className="text-sm text-gray-500">No pending patient requests.</p>
          ) : (
            <div className="space-y-3">
              {requestList.slice(0, 4).map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between p-3 bg-yellow-50 border border-yellow-100 rounded-lg"
                >
                  <div>
                    <p className="font-medium text-gray-900">{r.patient_name}</p>
                    <p className="text-xs text-gray-500">Requested coaching</p>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={() => handleRespond(r.id, true)}>Accept</Button>
                    <Button
                      variant="outline"
                      onClick={() => handleRespond(r.id, false)}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              My Active Patients
            </h2>
            <Link
              to="/physio/patients"
              className="text-sm font-medium text-emerald-700 hover:underline"
            >
              Open Patient List
            </Link>
          </div>

          {patientList.length === 0 ? (
            <p className="text-sm text-gray-500">No active patients yet.</p>
          ) : (
            <div className="space-y-2.5">
              {patientList.slice(0, 5).map((p) => (
                <Link
                  key={p.patient_id}
                  to={`/physio/patients?patient=${p.patient_id}`}
                  className="flex items-center justify-between p-3 rounded-lg border border-gray-100 bg-gray-50 hover:border-emerald-300 hover:bg-emerald-50/40 transition-colors"
                >
                  <div>
                    <p className="font-medium text-gray-900">{p.full_name}</p>
                    <p className="text-xs text-gray-500">{p.email}</p>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700">
                    View details →
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
