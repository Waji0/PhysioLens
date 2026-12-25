import { ClipboardList, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui";
import { usePendingRequests, useRespondRequest } from "@/api/roles";

interface PendingCoachRequest {
  id: string;
  patient_id?: string;
  patient_name: string;
  requested_at?: string;
}

export default function PhysioRequestsPage() {
  const { data: requests, isLoading } = usePendingRequests();
  const respond = useRespondRequest();

  const requestList = (requests || []) as PendingCoachRequest[];

  const handleRespond = (id: string, accept: boolean) => {
    respond.mutate(
      { id, accept },
      {
        onSuccess: () =>
          toast.success(
            accept
              ? "Patient request accepted. You can now design plans for them."
              : "Patient request rejected."
          ),
        onError: () => toast.error("Failed to update request."),
      }
    );
  };

  return (
    <div className="mx-auto max-w-5xl p-6 md:p-10 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2.5">
          <ClipboardList className="w-7 h-7 text-emerald-600" />
          Patient Requests
        </h1>
        <p className="text-gray-500 mt-1">
          Review incoming coaching requests from patients and accept or decline them.
        </p>
      </div>

      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
        {isLoading ? (
          <p className="text-sm text-gray-500">Loading requests...</p>
        ) : requestList.length === 0 ? (
          <div className="py-12 text-center text-gray-500 space-y-2">
            <ClipboardList className="w-8 h-8 text-gray-300 mx-auto" />
            <p className="font-medium text-gray-700">No Pending Requests</p>
            <p className="text-sm">
              When a patient requests you as their physiotherapist, their request will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {requestList.map((r) => (
              <div
                key={r.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-amber-50/70 border border-amber-200/80 rounded-xl"
              >
                <div>
                  <p className="font-semibold text-gray-900">{r.patient_name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Requested you as their rehabilitation coach
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => handleRespond(r.id, true)}
                    disabled={respond.isPending}
                    className="gap-1.5"
                  >
                    <UserCheck className="w-4 h-4" /> Accept
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleRespond(r.id, false)}
                    disabled={respond.isPending}
                    className="gap-1.5"
                  >
                    <UserX className="w-4 h-4" /> Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
