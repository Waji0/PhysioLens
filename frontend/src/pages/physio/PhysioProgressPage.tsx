import { useEffect, useState } from "react";
import { TrendingUp, Users } from "lucide-react";
import CompleteHistoryTable from "@/components/CompleteHistoryTable";
import PatientAnalyticsPanel from "@/components/physio/PatientAnalyticsPanel";
import {
  useExerciseLibrary,
  useMyPatientsPhysio,
  usePhysioPatientHistory,
  usePhysioPatientPlans,
} from "@/api/roles";

interface PhysioPatient {
  patient_id: string;
  full_name: string;
  email: string;
}

export default function PhysioProgressPage() {
  const { data: patients, isLoading } = useMyPatientsPhysio();
  const { data: library } = useExerciseLibrary();
  const patientList = (patients || []) as PhysioPatient[];

  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedId && patientList.length > 0) {
      setSelectedId(patientList[0].patient_id);
    }
  }, [patientList, selectedId]);

  const selectedPatient =
    patientList.find((p) => p.patient_id === selectedId) || null;
  const { data: history } = usePhysioPatientHistory(selectedId);
  const { data: plans } = usePhysioPatientPlans(selectedId);

  return (
    <div className="mx-auto max-w-7xl p-6 md:p-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2.5">
            <TrendingUp className="w-7 h-7 text-emerald-600" />
            Patient Progress
          </h1>
          <p className="text-gray-500 mt-1">
            Analyze daily, weekly, and monthly recovery trends across all plans, individual plans, and individual exercises.
          </p>
        </div>

        {patientList.length > 0 && (
          <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-gray-200 shadow-sm self-start">
            <Users className="w-4 h-4 text-emerald-600 shrink-0" />
            <label htmlFor="physio-progress-patient" className="text-xs font-semibold text-gray-600">
              Patient:
            </label>
            <select
              id="physio-progress-patient"
              value={selectedId || ""}
              onChange={(e) => setSelectedId(e.target.value)}
              className="text-sm font-medium text-gray-900 bg-transparent focus:outline-none pr-2"
            >
              {patientList.map((p) => (
                <option key={p.patient_id} value={p.patient_id}>
                  {p.full_name} ({p.email})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="bg-white p-10 rounded-xl border border-gray-200 text-center text-sm text-gray-500">
          Loading patients...
        </div>
      ) : !selectedPatient ? (
        <div className="bg-white p-10 rounded-xl border border-gray-200 text-center text-sm text-gray-500">
          No active patients yet. Accept patient requests to view their recovery progress.
        </div>
      ) : (
        <div className="space-y-6">
          <PatientAnalyticsPanel
            patientName={selectedPatient.full_name}
            history={history}
            plans={plans}
            library={library}
          />
          <CompleteHistoryTable
            history={history}
            plans={plans}
            library={library}
            title={`Complete History — ${selectedPatient.full_name}`}
          />
        </div>
      )}
    </div>
  );
}
