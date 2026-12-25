import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

// ---- Physio ----
export const usePendingRequests = () =>
  useQuery({ queryKey: ["coachRequests"], queryFn: () => api.get("/coach/requests").then((r) => r.data) });

export const useMyPatientsPhysio = () =>
  useQuery({ queryKey: ["myPatients"], queryFn: () => api.get("/coach/my-patients").then((r) => r.data) });

export const useRespondRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      api.post(`/coach/requests/${id}/${accept ? "accept" : "reject"}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["coachRequests"] });
      qc.invalidateQueries({ queryKey: ["myPatients"] });
    },
  });
};

export const usePhysioPatientHistory = (patientId: string | null) =>
  useQuery({
    queryKey: ["physioHistory", patientId],
    queryFn: () => api.get(`/sessions/physio/patients/${patientId}/history`).then((r) => r.data),
    enabled: !!patientId,
  });

// ---- Doctor ----
export const useMyPatientsDoctor = () =>
  useQuery({ queryKey: ["doctorPatients"], queryFn: () => api.get("/doctor/my-patients").then((r) => r.data) });

export const useDoctorPatientHistory = (patientId: string | null) =>
  useQuery({
    queryKey: ["doctorHistory", patientId],
    queryFn: () => api.get(`/doctor/patients/${patientId}/history`).then((r) => r.data),
    enabled: !!patientId,
  });

// ---- Admin ----
export const useAdminStats = () =>
  useQuery({ queryKey: ["adminStats"], queryFn: () => api.get("/admin/stats").then((r) => r.data) });

export const usePendingProfessionals = () =>
  useQuery({ queryKey: ["pendingPros"], queryFn: () => api.get("/admin/pending-professionals").then((r) => r.data) });

export const useAuditLogs = () =>
  useQuery({ queryKey: ["auditLogs"], queryFn: () => api.get("/admin/audit-logs").then((r) => r.data) });

export const useAdminPatients = () =>
  useQuery({ queryKey: ["adminPatients"], queryFn: () => api.get("/admin/patients").then((r) => r.data) });

export const useAdminDoctors = () =>
  useQuery({ queryKey: ["adminDoctors"], queryFn: () => api.get("/admin/doctors").then((r) => r.data) });

export const useApprovePro = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/admin/professionals/${id}/approve`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pendingPros"] });
      qc.invalidateQueries({ queryKey: ["adminStats"] });
      qc.invalidateQueries({ queryKey: ["adminPhysios"] });
      qc.invalidateQueries({ queryKey: ["adminDoctors"] });
      qc.invalidateQueries({ queryKey: ["auditLogs"] });
    },
  });
};

export const useRejectPro = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/admin/professionals/${id}/reject`, { rejection_reason: reason }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pendingPros"] });
      qc.invalidateQueries({ queryKey: ["adminStats"] });
      qc.invalidateQueries({ queryKey: ["auditLogs"] });
    },
  });
};

export const useAssignDoctor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ patientId, doctorId }: { patientId: string; doctorId: string }) =>
      api.post(`/admin/patients/${patientId}/assign-doctor`, { doctor_id: doctorId }),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["adminPatients"] });
      qc.invalidateQueries({ queryKey: ["careTeams"] });
      qc.invalidateQueries({ queryKey: ["adminPatientDetail", variables.patientId] });
      qc.invalidateQueries({ queryKey: ["auditLogs"] });
    },
  });
};

export const useAdminPhysios = () =>
  useQuery({ queryKey: ["adminPhysios"], queryFn: () => api.get("/admin/physios").then((r) => r.data) });

export const useAdminPatientDetail = (id: string | null) =>
  useQuery({ queryKey: ["adminPatientDetail", id], queryFn: () => api.get(`/admin/patients/${id}/detail`).then((r) => r.data), enabled: !!id });

export const useAdminPatientHistory = (id: string | null) =>
  useQuery({ queryKey: ["adminPatientHistory", id], queryFn: () => api.get(`/admin/patients/${id}/history`).then((r) => r.data), enabled: !!id });

export const useAdminPhysioDetail = (id: string | null) =>
  useQuery({ queryKey: ["adminPhysioDetail", id], queryFn: () => api.get(`/admin/physios/${id}/detail`).then((r) => r.data), enabled: !!id });

export const useAdminDoctorDetail = (id: string | null) =>
  useQuery({ queryKey: ["adminDoctorDetail", id], queryFn: () => api.get(`/admin/doctors/${id}/detail`).then((r) => r.data), enabled: !!id });


// ... existing hooks ...

// NEW: Coach directory with status
export const useCoachDirectory = () =>
  useQuery({ queryKey: ["coachDirectory"], queryFn: () => api.get("/coach/directory").then((r) => r.data) });

// NEW: Exercise library
export const useExerciseLibrary = () =>
  useQuery({ queryKey: ["exerciseLibrary"], queryFn: () => api.get("/plans/exercise-library").then((r) => r.data) });

// NEW: Patient plans for Physio
export const usePhysioPatientPlans = (patientId: string | null) =>
  useQuery({
    queryKey: ["physioPatientPlans", patientId],
    queryFn: () => api.get(`/plans/patients/${patientId}/plans`).then((r) => r.data),
    enabled: !!patientId,
  });

// NEW: Create plan
export const useCreatePlan = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ patientId, body }: { patientId: string; body: unknown }) =>
      api.post(`/plans/patients/${patientId}/plans`, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["patientPlans"] });
      qc.invalidateQueries({ queryKey: ["physioPatientPlans", variables.patientId] });
    },
  });
};

// NEW: Update existing plan
export const useUpdatePlan = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ planId, body }: { planId: string; patientId?: string; body: unknown }) =>
      api.put(`/plans/${planId}`, body).then((r) => r.data),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["patientPlans"] });
      qc.invalidateQueries({ queryKey: ["physioPatientPlans"] });
      if (variables.patientId) {
        qc.invalidateQueries({ queryKey: ["physioPatientPlans", variables.patientId] });
        qc.invalidateQueries({ queryKey: ["physioHistory", variables.patientId] });
      }
    },
  });
};

// NEW: Archive / deactivate plan
export const useDeactivatePlan = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (planId: string) => api.delete(`/plans/${planId}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["physioPatientPlans"] });
      qc.invalidateQueries({ queryKey: ["patientPlans"] });
    },
  });
};

// NEW: Admin care teams
export const useCareTeams = () =>
  useQuery({ queryKey: ["careTeams"], queryFn: () => api.get("/admin/care-teams").then((r) => r.data) });

// NEW: Admin assign physio
export const useAssignPhysio = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ patientId, physioId }: { patientId: string; physioId: string }) =>
      api.post(`/admin/patients/${patientId}/assign-physio`, { physio_id: physioId }),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["careTeams"] });
      qc.invalidateQueries({ queryKey: ["adminPatients"] });
      qc.invalidateQueries({ queryKey: ["adminPatientDetail", variables.patientId] });
      qc.invalidateQueries({ queryKey: ["auditLogs"] });
    },
  });
};

// NEW: Admin sessions monitor
export const useAdminSessions = () =>
  useQuery({ queryKey: ["adminSessions"], queryFn: () => api.get("/admin/sessions").then((r) => r.data) });