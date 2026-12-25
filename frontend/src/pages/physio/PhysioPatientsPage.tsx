import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Archive, ClipboardList, Pencil, Plus, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { useAppSelector } from "@/store";
import { Button } from "@/components/ui";
import CompleteHistoryTable from "@/components/CompleteHistoryTable";
import PatientAnalyticsPanel from "@/components/physio/PatientAnalyticsPanel";
import PlanDesignerModal, {
  type EditablePlan,
} from "@/components/physio/PlanDesignerModal";
import {
  useDeactivatePlan,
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

export default function PhysioPatientsPage() {
  const user = useAppSelector((s) => s.auth.user);
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: patients, isLoading } = useMyPatientsPhysio();
  const { data: library } = useExerciseLibrary();
  const deactivatePlan = useDeactivatePlan();

  const patientList = (patients || []) as PhysioPatient[];
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    searchParams.get("patient")
  );
  const [modalState, setModalState] = useState<{
    patientId: string;
    patientName: string;
    initialPlan: EditablePlan | null;
  } | null>(null);

  useEffect(() => {
    if (!selectedId && patientList.length > 0) {
      setSelectedId(patientList[0].patient_id);
    }
  }, [patientList, selectedId]);

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return patientList;
    return patientList.filter(
      (p) =>
        p.full_name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)
    );
  }, [patientList, search]);

  const selectedPatient = patientList.find((p) => p.patient_id === selectedId) || null;
  const { data: history } = usePhysioPatientHistory(selectedId);
  const { data: selectedPatientPlans } = usePhysioPatientPlans(selectedId);
  const planList = (selectedPatientPlans || []) as EditablePlan[];

  const handleSelectPatient = (id: string) => {
    setSelectedId(id);
    setSearchParams({ patient: id }, { replace: true });
  };

  const handleArchivePlan = (plan: EditablePlan) => {
    const confirmed = window.confirm(
      `Archive "${plan.title}"? Past session history will be kept, and the plan will be removed from the patient's active list.`
    );
    if (!confirmed) return;
    deactivatePlan.mutate(plan.id, {
      onSuccess: () => toast.success(`Archived "${plan.title}".`),
      onError: (err: unknown) => {
        const msg =
          (err as { response?: { data?: { detail?: string } } })?.response?.data
            ?.detail || "Failed to archive plan";
        toast.error(msg);
      },
    });
  };

  return (
    <div className="mx-auto max-w-7xl p-6 md:p-10 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2.5">
          <Users className="w-7 h-7 text-emerald-600" />
          Patient List
        </h1>
        <p className="text-gray-500 mt-1">
          Manage assigned patients, create or edit exercise plans, and inspect individual progress & complete session history.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Patient List */}
        <div className="lg:col-span-4 xl:col-span-3 bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patients..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-gray-300 text-sm"
            />
          </div>

          {isLoading ? (
            <p className="text-sm text-gray-500">Loading patients...</p>
          ) : filteredPatients.length === 0 ? (
            <p className="text-sm text-gray-500">
              {patientList.length === 0
                ? "No active patients yet."
                : "No patients match your search."}
            </p>
          ) : (
            <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
              {filteredPatients.map((p) => {
                const isSelected = p.patient_id === selectedId;
                return (
                  <div
                    key={p.patient_id}
                    className={`p-3 rounded-lg border transition-colors ${
                      isSelected
                        ? "bg-emerald-50/70 border-emerald-400"
                        : "bg-gray-50 border-gray-100 hover:border-gray-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectPatient(p.patient_id)}
                      className="w-full text-left"
                    >
                      <p
                        className={`font-medium text-sm ${
                          isSelected ? "text-emerald-800" : "text-gray-900"
                        }`}
                      >
                        {p.full_name}
                      </p>
                      <p className="text-xs text-gray-500 truncate">{p.email}</p>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectPatient(p.patient_id);
                        setModalState({
                          patientId: p.patient_id,
                          patientName: p.full_name,
                          initialPlan: null,
                        });
                      }}
                      className="text-xs font-medium text-emerald-700 hover:underline mt-1.5 inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> New Plan
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail Panel */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-6">
          {!selectedPatient ? (
            <div className="bg-white p-10 rounded-xl border border-gray-200 shadow-sm text-center text-sm text-gray-500">
              Select a patient from the list to manage their plans and inspect their progress.
            </div>
          ) : (
            <>
              {/* Active Exercise Plans */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                      <ClipboardList className="w-5 h-5 text-emerald-600" />
                      Active Exercise Plans — {selectedPatient.full_name}
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Create, edit, or archive exercise plans assigned to this patient.
                    </p>
                  </div>
                  <Button
                    onClick={() =>
                      setModalState({
                        patientId: selectedPatient.patient_id,
                        patientName: selectedPatient.full_name,
                        initialPlan: null,
                      })
                    }
                    className="gap-1.5 shrink-0"
                  >
                    <Plus className="w-4 h-4" /> New Plan
                  </Button>
                </div>

                {planList.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    No active exercise plans assigned yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {planList.map((plan) => {
                      const isMine = user?.id === plan.created_by_id;
                      return (
                        <div
                          key={plan.id}
                          className="p-4 rounded-lg border border-gray-200 bg-gray-50 space-y-2.5"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-semibold text-gray-900">
                                  {plan.title}
                                </h3>
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                                    isMine
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : "bg-blue-50 text-blue-700 border-blue-200"
                                  }`}
                                >
                                  {isMine
                                    ? "Created by you"
                                    : `Assigned by ${plan.created_by_name || "another therapist"}`}
                                </span>
                              </div>
                              <p className="text-xs text-gray-500 mt-0.5">
                                {plan.duration_weeks
                                  ? `${plan.duration_weeks} week program`
                                  : "Ongoing program"}
                                {plan.scheduled_time
                                  ? ` • Scheduled at ${String(plan.scheduled_time).slice(0, 5)}`
                                  : ""}
                              </p>
                            </div>

                            {isMine && (
                              <div className="flex items-center gap-2 shrink-0">
                                <Button
                                  variant="outline"
                                  onClick={() =>
                                    setModalState({
                                      patientId: selectedPatient.patient_id,
                                      patientName: selectedPatient.full_name,
                                      initialPlan: plan,
                                    })
                                  }
                                  className="!py-1.5 !px-2.5 text-xs gap-1"
                                >
                                  <Pencil className="w-3.5 h-3.5" /> Edit
                                </Button>
                                <Button
                                  variant="outline"
                                  onClick={() => handleArchivePlan(plan)}
                                  disabled={deactivatePlan.isPending}
                                  className="!py-1.5 !px-2.5 text-xs text-red-600 hover:text-red-700 hover:border-red-300 gap-1"
                                >
                                  <Archive className="w-3.5 h-3.5" /> Archive
                                </Button>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {(plan.items || []).map((it, idx) => (
                              <span
                                key={it.id ?? idx}
                                className="text-xs px-2.5 py-1 rounded-md bg-white border border-gray-200 text-gray-700"
                              >
                                {it.exercise?.name || "Exercise"} ({it.target_sets}×
                                {it.target_reps})
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Granular Progress Analytics (Combined / Plan-Wise / Exercise-Wise x Daily / Weekly / Monthly) */}
              <PatientAnalyticsPanel
                patientName={selectedPatient.full_name}
                history={history}
                plans={planList}
                library={library}
              />

              {/* Complete Session History */}
              <CompleteHistoryTable
                history={history}
                plans={planList}
                library={library}
                title={`Complete History — ${selectedPatient.full_name}`}
              />
            </>
          )}
        </div>
      </div>

      {modalState && (
        <PlanDesignerModal
          patientId={modalState.patientId}
          patientName={modalState.patientName}
          existingPlans={
            modalState.patientId === selectedId ? planList : []
          }
          initialPlan={modalState.initialPlan}
          onClose={() => setModalState(null)}
        />
      )}
    </div>
  );
}
