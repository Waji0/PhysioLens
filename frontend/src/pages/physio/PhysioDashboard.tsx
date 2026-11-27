// import { useState } from "react";
// import { toast } from "sonner";
// import { useAppSelector } from "@/store";
// import { Button } from "@/components/ui";
// import PatientHistoryChart from "@/components/PatientHistoryChart";
// import { usePendingRequests, useMyPatientsPhysio, useRespondRequest, usePhysioPatientHistory } from "@/api/roles";

// export default function PhysioDashboard() {
//   const user = useAppSelector((s) => s.auth.user);
//   const { data: requests } = usePendingRequests();
//   const { data: patients } = useMyPatientsPhysio();
//   const respond = useRespondRequest();
//   const [selectedId, setSelectedId] = useState<string | null>(null);
//   const { data: history } = usePhysioPatientHistory(selectedId);

//   const selectedPatient = patients?.find((p: any) => p.patient_id === selectedId);

//   const handleRespond = (id: string, accept: boolean) => {
//     respond.mutate({ id, accept }, {
//       onSuccess: () => toast.success(accept ? "Patient accepted!" : "Request rejected"),
//     });
//   };

//   return (
//     <div className="min-h-screen bg-gray-50 p-6 md:p-10 space-y-8">
//       <div>
//         <h1 className="text-3xl font-bold text-gray-900">Physiotherapist Panel</h1>
//         <p className="text-gray-500 mt-1">Welcome, {user?.full_name}</p>
//       </div>

//       <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
//         {/* Left column */}
//         <div className="space-y-8">
//           {/* Pending requests */}
//           <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
//             <h2 className="text-xl font-semibold mb-4">Patient Requests</h2>
//             {(!requests || requests.length === 0) && <p className="text-sm text-gray-500">No pending requests.</p>}
//             <div className="space-y-3">
//               {requests?.map((r: any) => (
//                 <div key={r.id} className="flex items-center justify-between p-3 bg-yellow-50 border border-yellow-100 rounded-lg">
//                   <div>
//                     <p className="font-medium text-gray-900">{r.patient_name}</p>
//                     <p className="text-xs text-gray-500">Requested coaching</p>
//                   </div>
//                   <div className="flex gap-2">
//                     <Button onClick={() => handleRespond(r.id, true)}>Accept</Button>
//                     <Button variant="outline" onClick={() => handleRespond(r.id, false)}>Reject</Button>
//                   </div>
//                 </div>
//               ))}
//             </div>
//           </div>

//           {/* My patients */}
//           <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
//             <h2 className="text-xl font-semibold mb-4">My Patients</h2>
//             {(!patients || patients.length === 0) && <p className="text-sm text-gray-500">No active patients yet.</p>}
//             <div className="space-y-2">
//               {patients?.map((p: any) => (
//                 <button
//                   key={p.patient_id}
//                   onClick={() => setSelectedId(p.patient_id)}
//                   className={`w-full text-left p-3 rounded-lg border transition-colors ${
//                     selectedId === p.patient_id ? "bg-blue-50 border-blue-300" : "bg-gray-50 border-gray-100 hover:bg-gray-100"
//                   }`}
//                 >
//                   <p className="font-medium text-gray-900">{p.full_name}</p>
//                   <p className="text-xs text-gray-500">{p.email}</p>
//                 </button>
//               ))}
//             </div>
//           </div>
//         </div>

//         {/* Right column: selected patient analytics */}
//         <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm h-fit">
//           <h2 className="text-xl font-semibold mb-4">
//             {selectedPatient ? `Progress: ${selectedPatient.full_name}` : "Patient Progress"}
//           </h2>
//           {selectedId ? (
//             <PatientHistoryChart history={history || []} />
//           ) : (
//             <p className="text-sm text-gray-500">Select a patient to view their recovery graphs.</p>
//           )}
//         </div>
//       </div>
//     </div>
//   );
// }

import { useState } from "react";
import { toast } from "sonner";
import { useAppSelector } from "@/store";
import { Button } from "@/components/ui";
import PatientHistoryChart from "@/components/PatientHistoryChart";
import { 
  usePendingRequests, useMyPatientsPhysio, useRespondRequest, 
  usePhysioPatientHistory, useExerciseLibrary, useCreatePlan 
} from "@/api/roles";

// NEW: Plan Designer Modal
function PlanDesigner({ patientId, patientName, onClose }: { patientId: string; patientName: string; onClose: () => void }) {
  const { data: library } = useExerciseLibrary();
  const createPlan = useCreatePlan();
  const [title, setTitle] = useState(`Recovery Plan — ${patientName}`);
  const [weeks, setWeeks] = useState(4);
  const [time, setTime] = useState("17:00");
  const [items, setItems] = useState([{ exercise_id: "", target_reps: 12, target_sets: 3 }]);

  const setItem = (i: number, patch: any) =>
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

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
      { onSuccess: () => { toast.success("Plan assigned!"); onClose(); } }
    );
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-4">
        <h2 className="text-xl font-bold">Design Plan — {patientName}</h2>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-1">
            <label className="text-sm text-gray-600">Duration (weeks)</label>
            <input type="number" min={1} value={weeks} onChange={(e) => setWeeks(+e.target.value)}
              className="w-full h-10 rounded-md border border-gray-300 px-3 text-sm" />
          </div>
          <div className="col-span-1">
            <label className="text-sm text-gray-600">Daily time</label>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)}
              className="w-full h-10 rounded-md border border-gray-300 px-3 text-sm" />
          </div>
          <div className="col-span-1">
            <label className="text-sm text-gray-600">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)}
              className="w-full h-10 rounded-md border border-gray-300 px-3 text-sm" />
          </div>
        </div>

        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-12 gap-2 items-end">
            <div className="col-span-6">
              <label className="text-xs text-gray-500">Exercise</label>
              <select value={it.exercise_id} onChange={(e) => setItem(i, { exercise_id: e.target.value })}
                className="w-full h-10 rounded-md border border-gray-300 px-2 text-sm">
                <option value="">Select…</option>
                {library?.map((ex: any) => (
                  <option key={ex.id} value={ex.id}>{ex.name}</option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="text-xs text-gray-500">Reps</label>
              <input type="number" min={1} value={it.target_reps} onChange={(e) => setItem(i, { target_reps: +e.target.value })}
                className="w-full h-10 rounded-md border border-gray-300 px-2 text-sm" />
            </div>
            <div className="col-span-2">
              <label className="text-xs text-gray-500">Sets</label>
              <input type="number" min={1} value={it.target_sets} onChange={(e) => setItem(i, { target_sets: +e.target.value })}
                className="w-full h-10 rounded-md border border-gray-300 px-2 text-sm" />
            </div>
            <div className="col-span-2">
              <Button variant="outline" className="w-full" onClick={() => setItems((p) => p.filter((_, idx) => idx !== i))}>✕</Button>
            </div>
          </div>
        ))}

        <Button variant="outline" onClick={() => setItems((p) => [...p, { exercise_id: "", target_reps: 12, target_sets: 3 }])}>
          + Add Exercise
        </Button>

        <div className="flex gap-3 pt-2">
          <Button className="flex-1" onClick={submit} disabled={createPlan.isPending}>Assign Plan</Button>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [designFor, setDesignFor] = useState<{ id: string; name: string } | null>(null);
  const { data: history } = usePhysioPatientHistory(selectedId);

  const selectedPatient = patients?.find((p: any) => p.patient_id === selectedId);

  const handleRespond = (id: string, accept: boolean) => {
    respond.mutate({ id, accept }, {
      onSuccess: () => toast.success(accept ? "Patient accepted!" : "Request rejected"),
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Physiotherapist Panel</h1>
        <p className="text-gray-500 mt-1">Welcome, {user?.full_name}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left column */}
        <div className="space-y-8">
          {/* Pending requests */}
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
            <h2 className="text-xl font-semibold mb-4">Patient Requests</h2>
            {(!requests || requests.length === 0) && <p className="text-sm text-gray-500">No pending requests.</p>}
            <div className="space-y-3">
              {requests?.map((r: any) => (
                <div key={r.id} className="flex items-center justify-between p-3 bg-yellow-50 border border-yellow-100 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{r.patient_name}</p>
                    <p className="text-xs text-gray-500">Requested coaching</p>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={() => handleRespond(r.id, true)}>Accept</Button>
                    <Button variant="outline" onClick={() => handleRespond(r.id, false)}>Reject</Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* My patients */}
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
            <h2 className="text-xl font-semibold mb-4">My Patients</h2>
            {(!patients || patients.length === 0) && <p className="text-sm text-gray-500">No active patients yet.</p>}
            <div className="space-y-2">
              {patients?.map((p: any) => (
                <div key={p.patient_id} className="w-full text-left p-3 rounded-lg border bg-gray-50 border-gray-100">
                  <button
                    onClick={() => setSelectedId(p.patient_id)}
                    className={`w-full text-left ${selectedId === p.patient_id ? "text-blue-600 font-semibold" : "text-gray-900"}`}
                  >
                    <p className="font-medium">{p.full_name}</p>
                    <p className="text-xs text-gray-500">{p.email}</p>
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); setDesignFor({ id: p.patient_id, name: p.full_name }); }}
                    className="text-xs text-blue-600 hover:underline mt-1"
                  >
                    + Design Plan
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right column: selected patient analytics */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm h-fit">
          <h2 className="text-xl font-semibold mb-4">
            {selectedPatient ? `Progress: ${selectedPatient.full_name}` : "Patient Progress"}
          </h2>
          {selectedId ? (
            <PatientHistoryChart history={history || []} />
          ) : (
            <p className="text-sm text-gray-500">Select a patient to view their recovery graphs.</p>
          )}
        </div>
      </div>

      {designFor && <PlanDesigner patientId={designFor.id} patientName={designFor.name} onClose={() => setDesignFor(null)} />}
    </div>
  );
}