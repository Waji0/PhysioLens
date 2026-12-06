import { useMemo, useState } from "react";
import { Archive, ClipboardList, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useAppSelector } from "@/store";
import { Button } from "@/components/ui";
import PatientHistoryChart from "@/components/PatientHistoryChart";
import {
  usePendingRequests,
  useMyPatientsPhysio,
  useRespondRequest,
  usePhysioPatientHistory,
  usePhysioPatientPlans,
  useExerciseLibrary,
  useCreatePlan,
  useDeactivatePlan,
} from "@/api/roles";

interface ExerciseOption {
  id: string;
  name: string;
}

interface PhysioPatient {
  patient_id: string;
  full_name: string;
  email: string;
}

interface PendingCoachRequest {
  id: string;
  patient_name: string;
}

interface PatientPlanItem {
  id: string;
  target_reps: number;
  target_sets: number;
  exercise?: { id: string; name: string };
}

interface PatientPlan {
  id: string;
  title: string;
  created_by_id: string;
  created_by_name?: string | null;
  duration_weeks?: number | null;
  scheduled_time?: string | null;
  items: PatientPlanItem[];
}

const ALLOWED_EXERCISES = ["Leg Raise", "Squat", "Bicep Curl"];

function PlanDesigner({
  patientId,
  patientName,
  onClose,
}: {
  patientId: string;
  patientName: string;
  onClose: () => void;
}) {
  const { data: library } = useExerciseLibrary();
  const createPlan = useCreatePlan();
  const [title, setTitle] = useState(`Recovery Plan — ${patientName}`);
  const [weeks, setWeeks] = useState(4);
  const [time, setTime] = useState("17:00");
  const [items, setItems] = useState([
    { exercise_id: "", target_reps: 12, target_sets: 3 },
  ]);

  const selectableExercises = useMemo(() => {
    const allowedSet = new Set(ALLOWED_EXERCISES.map((n) => n.toLowerCase()));
    return ((library || []) as ExerciseOption[])
      .filter((ex) => allowedSet.has(String(ex.name || "").toLowerCase()))
      .sort(
        (a, b) =>
          ALLOWED_EXERCISES.indexOf(a.name) - ALLOWED_EXERCISES.indexOf(b.name)
      );
  }, [library]);

  const setItem = (
    i: number,
    patch: Partial<{ exercise_id: string; target_reps: number; target_sets: number }>
  ) =>
    setItems((prev) =>
      prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it))
    );

  const submit = () => {
    const clean = items.filter((it) => it.exercise_id);
    if (!clean.length) return toast.error("Add at least one exercise");
    createPlan.mutate(
      {
        patientId,
        body: {
          title,
          duration_weeks: weeks,
          scheduled_time: time,
          items: clean.map((it, idx) => ({ ...it, order_index: idx + 1 })),
        },
      },
      {
        onSuccess: () => {
          toast.success("Plan assigned.");
          onClose();
        },
      }
    );
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-4">
        <h2 className="text-xl font-bold">Design Plan — {patientName}</h2>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-1">
            <label className="text-sm text-gray-600">Duration (weeks)</label>
            <input
              type="number"
              min={1}
              value={weeks}
              onChange={(e) => setWeeks(+e.target.value)}
              className="w-full h-10 rounded-md border border-gray-300 px-3 text-sm"
            />
          </div>
          <div className="col-span-1">
            <label className="text-sm text-gray-600">Daily time</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full h-10 rounded-md border border-gray-300 px-3 text-sm"
            />
          </div>
          <div className="col-span-1">
            <label className="text-sm text-gray-600">Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-10 rounded-md border border-gray-300 px-3 text-sm"
            />
          </div>
        </div>

        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-12 gap-2 items-end">
            <div className="col-span-6">
              <label className="text-xs text-gray-500">Exercise</label>
              <select
                value={it.exercise_id}
                onChange={(e) => setItem(i, { exercise_id: e.target.value })}
                className="w-full h-10 rounded-md border border-gray-300 px-2 text-sm"
              >
                <option value="">Select exercise...</option>
                {selectableExercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="text-xs text-gray-500">Reps</label>
              <input
                type="number"
                min={1}
                value={it.target_reps}
                onChange={(e) => setItem(i, { target_reps: +e.target.value })}
                className="w-full h-10 rounded-md border border-gray-300 px-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="text-xs text-gray-500">Sets</label>
              <input
                type="number"
                min={1}
                value={it.target_sets}
                onChange={(e) => setItem(i, { target_sets: +e.target.value })}
                className="w-full h-10 rounded-md border border-gray-300 px-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <Button
                variant="outline"
                className="w-full"
                onClick={() =>
                  setItems((p) => p.filter((_, idx) => idx !== i))
                }
                aria-label="Remove exercise"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}

        <Button
          variant="outline"
          onClick={() =>
            setItems((p) => [
              ...p,
              { exercise_id: "", target_reps: 12, target_sets: 3 },
            ])
          }
        >
          + Add Exercise
        </Button>

        <div className="flex gap-3 pt-2">
          <Button
            className="flex-1"
            onClick={submit}
            disabled={createPlan.isPending}
          >
            Assign Plan
          </Button>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function PhysioDashboard() {
  const user = useAppSelector((s) => s.auth.user);
  const { data: requests } = usePendingRequests();
  const { data: patients } = useMyPatientsPhysio();
  const respond = useRespondRequest();
  const deactivatePlan = useDeactivatePlan();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [designFor, setDesignFor] = useState<{ id: string; name: string } | null>(null);
  const { data: history } = usePhysioPatientHistory(selectedId);
  const { data: selectedPatientPlans } = usePhysioPatientPlans(selectedId);

  const patientList = (patients || []) as PhysioPatient[];
  const requestList = (requests || []) as PendingCoachRequest[];
  const planList = (selectedPatientPlans || []) as PatientPlan[];
  const selectedPatient = patientList.find((p) => p.patient_id === selectedId);

  const handleArchivePlan = (plan: PatientPlan) => {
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

  const handleRespond = (id: string, accept: boolean) => {
    respond.mutate(
      { id, accept },
      {
        onSuccess: () =>
          toast.success(accept ? "Patient accepted." : "Request rejected."),
      }
    );
  };

  return (
    <div className="mx-auto max-w-7xl p-6 md:p-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Physiotherapist Panel
        </h1>
        <p className="text-gray-500 mt-1">Welcome, {user?.full_name}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left column */}
        <div className="space-y-8">
          {/* Pending requests */}
          <div id="physio-requests" className="scroll-mt-24 bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
            <h2 className="text-xl font-semibold mb-4">Patient Requests</h2>
            {(!requests || requests.length === 0) && (
              <p className="text-sm text-gray-500">No pending requests.</p>
            )}
            <div className="space-y-3">
              {requestList.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between p-3 bg-yellow-50 border border-yellow-100 rounded-lg"
                >
                  <div>
                    <p className="font-medium text-gray-900">{r.patient_name}</p>
                    <p className="text-xs text-gray-500">Requested coaching</p>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={() => handleRespond(r.id, true)}>
                      Accept
                    </Button>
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
          </div>

          {/* My patients */}
          <div id="physio-patients" className="scroll-mt-24 bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
            <h2 className="text-xl font-semibold mb-4">My Patients</h2>
            {(!patients || patients.length === 0) && (
              <p className="text-sm text-gray-500">No active patients yet.</p>
            )}
            <div className="space-y-2">
              {patientList.map((p) => (
                <div
                  key={p.patient_id}
                  className="w-full text-left p-3 rounded-lg border bg-gray-50 border-gray-100"
                >
                  <button
                    onClick={() => setSelectedId(p.patient_id)}
                    className={`w-full text-left ${
                      selectedId === p.patient_id
                        ? "text-blue-600 font-semibold"
                        : "text-gray-900"
                    }`}
                  >
                    <p className="font-medium">{p.full_name}</p>
                    <p className="text-xs text-gray-500">{p.email}</p>
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDesignFor({ id: p.patient_id, name: p.full_name });
                    }}
                    className="text-xs text-blue-600 hover:underline mt-1"
                  >
                    + Design Plan
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right column: selected patient plans & analytics */}
        <div className="space-y-8">
          <div id="physio-progress" className="scroll-mt-24 bg-white p-6 rounded-xl border border-gray-200 shadow-sm h-fit">
            <h2 className="text-xl font-semibold mb-4">
              {selectedPatient
                ? `Progress: ${selectedPatient.full_name}`
                : "Patient Progress"}
            </h2>
            {selectedId ? (
              <PatientHistoryChart history={history || []} />
            ) : (
              <p className="text-sm text-gray-500">
                Select a patient to view their recovery graphs.
              </p>
            )}
          </div>

          {selectedPatient && (
            <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-emerald-600" />
                    Active Exercise Plans
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Manage active plans assigned to {selectedPatient.full_name}.
                  </p>
                </div>
                <Button
                  variant="outline"
                  onClick={() =>
                    setDesignFor({
                      id: selectedPatient.patient_id,
                      name: selectedPatient.full_name,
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
                        <div className="flex items-start justify-between gap-3">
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
                            <Button
                              variant="outline"
                              onClick={() => handleArchivePlan(plan)}
                              disabled={deactivatePlan.isPending}
                              className="!py-1.5 !px-2.5 text-xs text-red-600 hover:text-red-700 hover:border-red-300 gap-1 shrink-0"
                            >
                              <Archive className="w-3.5 h-3.5" />
                              Archive
                            </Button>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {(plan.items || []).map((it) => (
                            <span
                              key={it.id}
                              className="text-xs px-2.5 py-1 rounded-md bg-white border border-gray-200 text-gray-700"
                            >
                              {it.exercise?.name || "Exercise"} ({it.target_sets}×{it.target_reps})
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {designFor && (
        <PlanDesigner
          patientId={designFor.id}
          patientName={designFor.name}
          onClose={() => setDesignFor(null)}
        />
      )}
    </div>
  );
}
