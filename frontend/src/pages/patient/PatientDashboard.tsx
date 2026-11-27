// src/pages/patient/PatientDashboard.tsx
import { format, parseISO, differenceInCalendarDays } from "date-fns";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useAppSelector } from "@/store";
import { usePatientPlans, usePatientHistory, useRequestCoach } from "@/api/patient"; // usePhysioDirectory,
import { Button } from "@/components/ui";
import { toast } from "sonner";

import WorkoutPlayer from "./WorkoutPlayer";
import { useState } from "react";
import { useCoachDirectory } from "@/api/roles";
import { useQueryClient } from "@tanstack/react-query";



const QUOTES = [
  "The only bad workout is the one that didn't happen.",
  "Your body can stand almost anything. It’s your mind that you have to convince.",
  "Movement is a medicine for creating change in a person's physical, emotional, and mental states.",
  "Take care of your body. It's the only place you have to live.",
  "Success isn't always about greatness. It's about consistency.",
];

export default function PatientDashboard() {
  const user = useAppSelector((s) => s.auth.user);
  const { data: plans, isLoading: loadingPlans } = usePatientPlans();
  const { data: history, isLoading: loadingHistory } = usePatientHistory();
  // const { data: physios } = usePhysioDirectory();
  const { data: physios } = useCoachDirectory();
  const requestCoach = useRequestCoach();
  const queryClient = useQueryClient();

  const quote = QUOTES[new Date().getDate() % QUOTES.length];

  const [activeExercise, setActiveExercise] = useState<any>(null);

  // --- Calculate Streak ---
//   const calculateStreak = () => {
//     if (!history || history.length === 0) return 0;
//     const validDates = Array.from(new Set(
//       history.filter((s: any) => !s.tracking_lost).map((s: any) => s.date)
//     )).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

//     if (validDates.length === 0) return 0;

//     let streak = 0;
//     const today = new Date(); today.setHours(0, 0, 0, 0);
//     let checkDate = new Date(today);
    
//     const latest = new Date(validDates[0]); latest.setHours(0, 0, 0, 0);
//     if (differenceInCalendarDays(today, latest) > 1) return 0; // Missed today and yesterday

//     for (const dateStr of validDates) {
//       const date = new Date(dateStr); date.setHours(0, 0, 0, 0);
//       if (date.getTime() === checkDate.getTime()) {
//         streak++;
//         checkDate.setDate(checkDate.getDate() - 1);
//       } else if (date.getTime() < checkDate.getTime()) {
//         break;
//       }
//     }
//     return streak;
//   };

    // --- Calculate Streak ---
  const calculateStreak = () => {
    if (!history || history.length === 0) return 0;
    
    // Explicitly type the history data
    type Session = { date: string; tracking_lost: boolean; daily_score: number | null; avg_joint_angle: number | null };
    const sessions = history as Session[];

    const validDates = Array.from(new Set<string>(
      sessions.filter((s) => !s.tracking_lost).map((s) => s.date)
    )).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    if (validDates.length === 0) return 0;

    let streak = 0;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let checkDate = new Date(today);
    
    const latest = new Date(validDates[0]); latest.setHours(0, 0, 0, 0);
    if (differenceInCalendarDays(today, latest) > 1) return 0; // Missed today and yesterday

    for (const dateStr of validDates) {
      const date = new Date(dateStr); date.setHours(0, 0, 0, 0);
      if (date.getTime() === checkDate.getTime()) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else if (date.getTime() < checkDate.getTime()) {
        break;
      }
    }
    return streak;
  };  

  const streak = calculateStreak();
  const latestScore = history && history.length > 0 
    // ? history.find((s: any) => s.daily_score !== null)?.daily_score || 0 
    ? (history as any[]).find((s: any) => s.daily_score !== null)?.daily_score || 0 
    : 0;

  // --- Prepare Chart Data ---
//   const chartData = history 
//     ? [...history].reverse().map((s: any) => ({
//         date: format(parseISO(s.date), "MMM dd"),
//         score: s.daily_score || 0,
//         angle: s.avg_joint_angle || 0,
//       }))
//     : [];

    // --- Prepare Chart Data ---
  type ChartSession = { date: string; daily_score: number | null; avg_joint_angle: number | null };
  const sessionsForChart = (history || []) as ChartSession[];
  
  const chartData = sessionsForChart.length > 0
    ? [...sessionsForChart].reverse().map((s) => ({
        date: format(parseISO(s.date), "MMM dd"),
        score: s.daily_score || 0,
        angle: s.avg_joint_angle || 0,
      }))
    : [];

  // const handleRequestCoach = (id: string) => {
  //   requestCoach.mutate(id, {
  //     onSuccess: () => toast.success("Request sent! Waiting for physio to accept."),
  //     onError: (err: any) => toast.error(err.response?.data?.detail || "Failed to request"),
  //   });
  // };

  

const handleRequestCoach = (id: string) => {
  requestCoach.mutate(id, {
    onSuccess: () => {
      toast.success("Request sent! Waiting for physio to accept.");
      queryClient.invalidateQueries({ queryKey: ["coachDirectory"] });
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.detail || "Failed to request"),
  });
};

  if (loadingPlans || loadingHistory) {
    return <div className="p-8 text-center text-gray-500">Loading dashboard...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-10 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Welcome, {user?.full_name}
        </h1>
        <p className="text-gray-500 mt-1">
          Let's keep the progress going today.
        </p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <p className="text-sm font-medium text-gray-500">Current Streak</p>
          <p className="text-4xl font-bold text-blue-600 mt-2">
            {streak} Days 🔥
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <p className="text-sm font-medium text-gray-500">
            Latest Daily Score
          </p>
          <p className="text-4xl font-bold text-green-600 mt-2">
            {latestScore}%
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between">
          <p className="text-sm font-medium text-gray-500">Quote of the Day</p>
          <p className="text-lg italic text-gray-700 mt-2">"{quote}"</p>
        </div>
      </div>

      {/* Progress Chart */}
      {chartData.length > 0 && (
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            Progress History
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#10b981"
                  strokeWidth={2}
                  name="Daily Score"
                />
                <Line
                  type="monotone"
                  dataKey="angle"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  name="Avg Angle (°)"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Exercise Plans or Find Coach */}
      {!plans || plans.length === 0 ? (
        <div className="bg-white p-8 rounded-xl border border-gray-200 shadow-sm text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            No Active Plans
          </h2>
          <p className="text-gray-500 mb-6">
            You need a coach to assign exercise plans. Select one below:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-3xl mx-auto">
            {/* {physios?.map((p: any) => (
              <div key={p.id} className="border p-4 rounded-lg text-left flex flex-col justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900">{p.full_name}</h3>
                  <p className="text-sm text-gray-500">{p.specialization}</p>
                  <p className="text-xs text-gray-400 mt-1">{p.experience_years} yrs exp.</p>
                </div>
                <Button 
                  className="w-full mt-4" 
                  onClick={() => handleRequestCoach(p.id)}
                  disabled={requestCoach.isPending}
                >
                  Request as Coach
                </Button>
              </div>
            ))} */}

            {physios?.map((p: any) => (
              <div
                key={p.id}
                className="border p-4 rounded-lg text-left flex flex-col justify-between"
              >
                <div>
                  <h3 className="font-semibold text-gray-900">{p.full_name}</h3>
                  <p className="text-sm text-gray-500">{p.specialization}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {p.experience_years} yrs exp.
                  </p>
                </div>

                {p.status === "ACTIVE" ? (
                  <button
                    disabled
                    className="w-full mt-4 py-2 rounded-md bg-green-100 text-green-700 border border-green-200 text-sm font-medium cursor-default"
                  >
                    ✓ Your Coach
                  </button>
                ) : p.status === "REQUESTED" ? (
                  <button
                    disabled
                    className="w-full mt-4 py-2 rounded-md bg-yellow-100 text-yellow-700 border border-yellow-200 text-sm font-medium cursor-default"
                  >
                    ⏳ Waiting for acceptance…
                  </button>
                ) : p.status === "CANCELLED" ? (
                  <button
                    disabled
                    className="w-full mt-4 py-2 rounded-md bg-gray-100 text-gray-500 border border-gray-200 text-sm font-medium cursor-default"
                  >
                    Request declined
                  </button>
                ) : (
                  <Button
                    className="w-full mt-4"
                    onClick={() => handleRequestCoach(p.id)}
                    disabled={requestCoach.isPending}
                  >
                    Request as Coach
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            Today's Exercise Plan
          </h2>
          <div className="space-y-3">
            {plans[0].items.map((item: any) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-100"
              >
                <div>
                  <h3 className="font-medium text-gray-900">
                    {item.exercise.name}
                  </h3>
                  <p className="text-sm text-gray-500">
                    {item.target_sets} sets × {item.target_reps} reps • Target:{" "}
                    {item.target_angle_snapshot?.min}° -{" "}
                    {item.target_angle_snapshot?.max}°
                  </p>
                </div>
                {/* <Button>Start Exercise</Button> */}
                <Button onClick={() => setActiveExercise(item)}>
                  Start Exercise
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeExercise && (
        <WorkoutPlayer
          planItem={activeExercise}
          onComplete={() => {
            setActiveExercise(null);
            // Optional: trigger a refetch of history/plans here if you want instant updates
          }}
        />
      )}
    </div>
  );
}