import { useState } from "react";
import { useAppSelector } from "@/store";
import PatientHistoryChart from "@/components/PatientHistoryChart";
import CompleteHistoryTable from "@/components/CompleteHistoryTable";
import {
  useDoctorPatientHistory,
  useExerciseLibrary,
  useMyPatientsDoctor,
} from "@/api/roles";

interface DoctorPatient {
  patient_id: string;
  full_name: string;
  email: string;
}

export default function DoctorDashboard() {
  const user = useAppSelector((s) => s.auth.user);
  const { data: patients } = useMyPatientsDoctor();
  const { data: library } = useExerciseLibrary();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data: history } = useDoctorPatientHistory(selectedId);

  const patientList = (patients || []) as DoctorPatient[];
  const selectedPatient = patientList.find((p) => p.patient_id === selectedId);

  return (
    <div className="mx-auto max-w-7xl p-6 md:p-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Orthopedic Doctor Panel</h1>
        <p className="text-gray-500 mt-1">Welcome, Dr. {user?.full_name}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div
          id="doctor-patients"
          className="lg:col-span-4 scroll-mt-24 bg-white p-6 rounded-xl border border-gray-200 shadow-sm"
        >
          <h2 className="text-xl font-semibold mb-4">Patients Under My Care</h2>
          {patientList.length === 0 && (
            <p className="text-sm text-gray-500">
              No patients assigned yet. The admin assigns patients to you.
            </p>
          )}
          <div className="space-y-2">
            {patientList.map((p) => (
              <button
                key={p.patient_id}
                type="button"
                onClick={() => setSelectedId(p.patient_id)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  selectedId === p.patient_id
                    ? "bg-indigo-50 border-indigo-300"
                    : "bg-gray-50 border-gray-100 hover:bg-gray-100"
                }`}
              >
                <p className="font-medium text-gray-900">{p.full_name}</p>
                <p className="text-xs text-gray-500">{p.email}</p>
              </button>
            ))}
          </div>
        </div>

        <div id="doctor-history" className="lg:col-span-8 scroll-mt-24 space-y-6">
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
            <h2 className="text-xl font-semibold mb-4">
              {selectedPatient
                ? `Clinical Progress: ${selectedPatient.full_name}`
                : "Clinical Progress"}
            </h2>
            {selectedId ? (
              <PatientHistoryChart history={history || []} />
            ) : (
              <p className="text-sm text-gray-500">
                Select a patient to review their rehabilitation progress and complete session history.
              </p>
            )}
          </div>

          {selectedPatient && (
            <CompleteHistoryTable
              history={history}
              library={library}
              title={`Complete Session History — ${selectedPatient.full_name}`}
              subtitle="Full chronological record of the patient's exercise sessions, plan assignments, and AI form reports."
            />
          )}
        </div>
      </div>
    </div>
  );
}
