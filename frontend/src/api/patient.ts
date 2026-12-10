// src/api/patient.ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export const usePatientPlans = () => {
  return useQuery({
    queryKey: ["patientPlans"],
    queryFn: () => api.get("/plans/me/plans").then((res) => res.data),
  });
};

export const usePatientHistory = () => {
  return useQuery({
    queryKey: ["patientHistory"],
    queryFn: () => api.get("/sessions/history").then((res) => res.data),
  });
};

export const usePhysioDirectory = () => {
  return useQuery({
    queryKey: ["physioDirectory"],
    queryFn: () => api.get("/public/physiotherapists").then((res) => res.data),
  });
};

export const useRequestCoach = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (physioId: string) => api.post("/coach/request", { physio_id: physioId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coachDirectory"] });
      queryClient.invalidateQueries({ queryKey: ["patientPlans"] });
    },
  });
};