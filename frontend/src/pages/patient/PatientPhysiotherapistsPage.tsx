import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, Search, UserCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { useRequestCoach } from "@/api/patient";
import { useCoachDirectory } from "@/api/roles";
import { Button, Input } from "@/components/ui";

interface DirectoryPhysio {
  id: string;
  full_name: string;
  specialization: string;
  experience_years: number;
  is_accepting_patients: boolean;
  status: "REQUESTED" | "ACTIVE" | "CANCELLED" | "EXPIRED" | null;
}

export default function PatientPhysiotherapistsPage() {
  const { data: physios, isLoading } = useCoachDirectory();
  const requestCoach = useRequestCoach();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [pendingPhysioId, setPendingPhysioId] = useState<string | null>(null);

  const list = useMemo(
    () => (physios || []) as DirectoryPhysio[],
    [physios]
  );

  const activeCoaches = useMemo(
    () => list.filter((p) => p.status === "ACTIVE"),
    [list]
  );

  const pendingRequests = useMemo(
    () => list.filter((p) => p.status === "REQUESTED"),
    [list]
  );

  const filteredPhysios = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.full_name.toLowerCase().includes(q) ||
        p.specialization.toLowerCase().includes(q)
    );
  }, [list, search]);

  const handleSendRequest = (physio: DirectoryPhysio) => {
    setPendingPhysioId(physio.id);
    requestCoach.mutate(physio.id, {
      onSuccess: () => {
        toast.success(`Request sent to ${physio.full_name}. Pending acceptance.`);
        queryClient.invalidateQueries({ queryKey: ["coachDirectory"] });
      },
      onError: (err: unknown) => {
        const msg =
          (err as { response?: { data?: { detail?: string } } })?.response?.data
            ?.detail || "Failed to send request";
        toast.error(msg);
      },
      onSettled: () => {
        setPendingPhysioId(null);
      },
    });
  };

  if (isLoading) {
    return (
      <div className="p-8 text-center text-gray-500">
        Loading physiotherapists...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl p-6 md:p-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Physiotherapists</h1>
        <p className="text-gray-500 mt-1">
          View your assigned physiotherapist, track pending requests, and connect
          with specialists.
        </p>
      </div>

      {/* Currently Assigned Physiotherapists + Pending Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-emerald-600" />
              Assigned Physiotherapists
            </h2>
            {activeCoaches.length > 0 && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {activeCoaches.length} Active
              </span>
            )}
          </div>

          {activeCoaches.length > 0 ? (
            <div className="space-y-3">
              {activeCoaches.map((coach) => (
                <div
                  key={coach.id}
                  className="p-4 rounded-lg bg-emerald-50/60 border border-emerald-200 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-base font-semibold text-gray-900">
                      {coach.full_name}
                    </p>
                    <p className="text-sm text-gray-600">{coach.specialization}</p>
                    <p className="text-xs text-gray-500">
                      {coach.experience_years} years of experience
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-white px-2.5 py-1 rounded-md border border-emerald-200 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Active Coach
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-gray-50 border border-gray-200 text-sm text-gray-600">
              You do not have an assigned physiotherapist yet. Send a request to
              any available physiotherapist below.
            </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-600" />
              Pending Requests
            </h2>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-700">
              {pendingRequests.length}
            </span>
          </div>

          {pendingRequests.length === 0 ? (
            <div className="p-4 rounded-lg bg-gray-50 border border-gray-200 text-sm text-gray-600">
              No pending coaching requests at the moment.
            </div>
          ) : (
            <div className="space-y-3">
              {pendingRequests.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-lg bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-semibold text-gray-900">{p.full_name}</p>
                    <p className="text-xs text-gray-600">
                      {p.specialization} • {p.experience_years} yrs exp.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                    <Clock className="w-3.5 h-3.5" /> Pending Acceptance
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* All Physiotherapists Directory */}
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              All Physiotherapists
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Browse approved physiotherapists and send a coaching request.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or specialization..."
              className="pl-9"
            />
          </div>
        </div>

        {filteredPhysios.length === 0 ? (
          <p className="text-sm text-gray-500 py-4">
            No physiotherapists match your search.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPhysios.map((p) => {
              const isAssigned = p.status === "ACTIVE";
              const isPending = p.status === "REQUESTED";
              const isDeclined = p.status === "CANCELLED";
              const isSendingThis = requestCoach.isPending && pendingPhysioId === p.id;

              return (
                <div
                  key={p.id}
                  className={`p-5 rounded-xl border flex flex-col justify-between transition-colors ${
                    isAssigned
                      ? "bg-emerald-50/40 border-emerald-200"
                      : isPending
                        ? "bg-amber-50/40 border-amber-200"
                        : "bg-gray-50/60 border-gray-200"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-gray-900">{p.full_name}</h3>
                      {isAssigned && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0">
                          Assigned
                        </span>
                      )}
                      {isPending && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                          Pending
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600">{p.specialization}</p>
                    <p className="text-xs text-gray-500">
                      {p.experience_years} yrs experience •{" "}
                      {p.is_accepting_patients
                        ? "Accepting patients"
                        : "Not accepting patients"}
                    </p>
                    {isDeclined && (
                      <p className="text-xs text-red-600 pt-1">
                        Previous request declined
                      </p>
                    )}
                  </div>

                  <div className="mt-5">
                    {isAssigned ? (
                      <div className="w-full py-2 px-3 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200 text-sm font-medium text-center inline-flex items-center justify-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" /> Your Physiotherapist
                      </div>
                    ) : isPending ? (
                      <div className="w-full py-2 px-3 rounded-md bg-amber-100 text-amber-800 border border-amber-200 text-sm font-medium text-center inline-flex items-center justify-center gap-1.5">
                        <Clock className="w-4 h-4" /> Pending Acceptance
                      </div>
                    ) : (
                      <Button
                        className="w-full"
                        onClick={() => handleSendRequest(p)}
                        disabled={requestCoach.isPending || !p.is_accepting_patients}
                      >
                        {isSendingThis
                          ? "Sending Request..."
                          : !p.is_accepting_patients
                            ? "Unavailable"
                            : isDeclined
                              ? "Request Again"
                              : "Send Request"}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
