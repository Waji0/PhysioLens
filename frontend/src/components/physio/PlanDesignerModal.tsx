import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui";
import { useCreatePlan, useExerciseLibrary, useUpdatePlan } from "@/api/roles";

export interface EditablePlanItem {
  id?: string;
  exercise_id?: string;
  target_reps: number;
  target_sets: number;
  order_index?: number;
  exercise?: { id: string; name: string };
}

export interface EditablePlan {
  id: string;
  title: string;
  created_by_id: string;
  created_by_name?: string | null;
  duration_weeks?: number | null;
  scheduled_time?: string | null;
  items: EditablePlanItem[];
}

interface ExerciseOption {
  id: string;
  name: string;
}

interface PlanDesignerModalProps {
  patientId: string;
  patientName: string;
  existingPlans?: EditablePlan[];
  initialPlan?: EditablePlan | null;
  onClose: () => void;
}

const ALLOWED_EXERCISES = ["Leg Raise", "Squat", "Bicep Curl"];

export default function PlanDesignerModal({
  patientId,
  patientName,
  existingPlans = [],
  initialPlan = null,
  onClose,
}: PlanDesignerModalProps) {
  const isEdit = !!initialPlan;
  const { data: library } = useExerciseLibrary();
  const createPlan = useCreatePlan();
  const updatePlan = useUpdatePlan();

  const [title, setTitle] = useState(
    initialPlan ? initialPlan.title : `Recovery Plan — ${patientName}`
  );
  const [weeks, setWeeks] = useState(initialPlan?.duration_weeks ?? 4);
  const [time, setTime] = useState(
    initialPlan?.scheduled_time ? String(initialPlan.scheduled_time).slice(0, 5) : "17:00"
  );
  const [items, setItems] = useState<
    Array<{ id?: string; exercise_id: string; target_reps: number; target_sets: number }>
  >(() => {
    if (initialPlan && initialPlan.items?.length) {
      return initialPlan.items.map((it) => ({
        id: it.id,
        exercise_id: it.exercise_id || it.exercise?.id || "",
        target_reps: it.target_reps,
        target_sets: it.target_sets,
      }));
    }
    return [{ exercise_id: "", target_reps: 12, target_sets: 3 }];
  });

  const selectableExercises = useMemo(() => {
    const allowedSet = new Set(ALLOWED_EXERCISES.map((n) => n.toLowerCase()));
    return ((library || []) as ExerciseOption[])
      .filter((ex) => allowedSet.has(String(ex.name || "").toLowerCase()))
      .sort(
        (a, b) => ALLOWED_EXERCISES.indexOf(a.name) - ALLOWED_EXERCISES.indexOf(b.name)
      );
  }, [library]);

  const setItem = (
    i: number,
    patch: Partial<{ exercise_id: string; target_reps: number; target_sets: number }>
  ) =>
    setItems((prev) =>
      prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it))
    );

  const extractErrorMessage = (err: unknown, fallback: string) => {
    const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data
      ?.detail;
    return typeof detail === "string" && detail.trim() ? detail : fallback;
  };

  const submit = () => {
    const cleanedTitle = title.trim();
    if (!cleanedTitle) {
      toast.error("Plan title cannot be empty.");
      return;
    }

    const duplicate = existingPlans.some(
      (p) =>
        p.id !== initialPlan?.id &&
        p.title.trim().toLowerCase() === cleanedTitle.toLowerCase()
    );
    if (duplicate) {
      toast.error(
        `A plan named "${cleanedTitle}" already exists for ${patientName}. Please choose a unique plan name.`
      );
      return;
    }

    const clean = items.filter((it) => it.exercise_id);
    if (!clean.length) {
      toast.error("Add at least one exercise.");
      return;
    }

    if (isEdit && initialPlan) {
      updatePlan.mutate(
        {
          planId: initialPlan.id,
          patientId,
          body: {
            title: cleanedTitle,
            duration_weeks: weeks,
            scheduled_time: time || null,
            items: clean.map((it, idx) => ({
              id: it.id ?? null,
              exercise_id: it.exercise_id,
              target_reps: it.target_reps,
              target_sets: it.target_sets,
              order_index: idx + 1,
            })),
          },
        },
        {
          onSuccess: () => {
            toast.success(`Updated "${cleanedTitle}".`);
            onClose();
          },
          onError: (err) => {
            toast.error(extractErrorMessage(err, "Failed to update plan."));
          },
        }
      );
      return;
    }

    createPlan.mutate(
      {
        patientId,
        body: {
          title: cleanedTitle,
          duration_weeks: weeks,
          scheduled_time: time || null,
          items: clean.map((it, idx) => ({
            exercise_id: it.exercise_id,
            target_reps: it.target_reps,
            target_sets: it.target_sets,
            order_index: idx + 1,
          })),
        },
      },
      {
        onSuccess: () => {
          toast.success(`Plan "${cleanedTitle}" assigned.`);
          onClose();
        },
        onError: (err) => {
          toast.error(extractErrorMessage(err, "Failed to create plan."));
        },
      }
    );
  };

  const isSubmitting = createPlan.isPending || updatePlan.isPending;

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {isEdit ? `Edit Plan — ${patientName}` : `Design Plan — ${patientName}`}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Each active plan for {patientName} must have a unique name.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-sm text-gray-600">Duration (weeks)</label>
            <input
              type="number"
              min={1}
              value={weeks}
              onChange={(e) => setWeeks(Math.max(1, +e.target.value || 1))}
              className="w-full h-10 rounded-md border border-gray-300 px-3 text-sm mt-1"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600">Daily time</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full h-10 rounded-md border border-gray-300 px-3 text-sm mt-1"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600">Plan Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Morning Knee Rehab"
              className="w-full h-10 rounded-md border border-gray-300 px-3 text-sm mt-1"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          {items.map((it, i) => (
            <div key={it.id ?? `new-${i}`} className="grid grid-cols-12 gap-2 items-end">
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
                  onChange={(e) =>
                    setItem(i, { target_reps: Math.max(1, +e.target.value || 1) })
                  }
                  className="w-full h-10 rounded-md border border-gray-300 px-2 text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="text-xs text-gray-500">Sets</label>
                <input
                  type="number"
                  min={1}
                  value={it.target_sets}
                  onChange={(e) =>
                    setItem(i, { target_sets: Math.max(1, +e.target.value || 1) })
                  }
                  className="w-full h-10 rounded-md border border-gray-300 px-2 text-sm"
                />
              </div>
              <div className="col-span-2">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setItems((p) => p.filter((_, idx) => idx !== i))}
                  aria-label="Remove exercise"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>

        <Button
          variant="outline"
          onClick={() =>
            setItems((p) => [...p, { exercise_id: "", target_reps: 12, target_sets: 3 }])
          }
        >
          + Add Exercise
        </Button>

        <div className="flex gap-3 pt-2">
          <Button className="flex-1" onClick={submit} disabled={isSubmitting}>
            {isEdit ? "Save Changes" : "Assign Plan"}
          </Button>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
