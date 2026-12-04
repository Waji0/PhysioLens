// src/pages/patient/PatientDashboard.tsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { format, parseISO, differenceInCalendarDays } from "date-fns";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { CheckCircle2, Clock, Flame, TrendingUp, Users } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAppSelector } from "@/store";
import { usePatientPlans, usePatientHistory, useRequestCoach } from "@/api/patient";
import { useCoachDirectory } from "@/api/roles";
import { Button } from "@/components/ui";
import WorkoutPlayer from "./WorkoutPlayer";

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
  const { data: physios } = useCoachDirectory();
  const requestCoach = useRequestCoach();
  const queryClient = useQueryClient();

  const quote = QUOTES[new Date().getDate() % QUOTES.length];
  const [activeExercise, setActiveExercise] = useState<any>(null);

  const calculateStreak = () => {
    if (!history || history.length === 0) return 0;

    type Session = {
      date: string;
      tracking_lost: boolean;
      daily_score: number | null;
      avg_joint_angle: number | null;
    };
    const sessions = history as Session[];

    const validDates = Array.from(
      new Set<string>(sessions.filter((s) => !s.tracking_lost).map((s) => s.date))
    ).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    if (validDates.length === 0) return 0;

    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checkDate = new Date(today);

    const latest = new Date(validDates[0]);
    latest.setHours(0, 0, 0, 0);
    if (differenceInCalendarDays(today, latest) > 1) return 0;

    for (const dateStr of validDates) {
      const date = new Date(dateStr);
      date.setHours(0, 0, 0, 0);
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
  const latestScore =
    history && history.length > 0
      ? (history as any[]).find((s: any) => s.daily_score !== null)?.daily_score || 0
      : 0;

  type ChartSession = {
    date: string;
    daily_score: number | null;
    avg_joint_angle: number | null;
  };
  const sessionsForChart = (history || []) as ChartSession[];

  const chartData =
    sessionsForChart.length > 0
      ? [...sessionsForChart].reverse().map((s) => ({
          date: format(parseISO(s.date), "MMM dd"),
          score: s.daily_score || 0,
          angle: s.avg_joint_angle || 0,
        }))
      : [];

  const handleRequestCoach = (id: string) => {
    requestCoach.mutate(id, {
      onSuccess: () => {
        toast.success("Request sent. Waiting for physiotherapist acceptance.");
        queryClient.invalidateQueries({ queryKey: ["coachDirectory"] });
      },
      onError: (err: any) =>
        toast.error(err.response?.data?.detail || "Failed to send request"),
    });
  };

  if (loadingPlans || loadingHistory) {
    return <div className="p-8 text-center text-gray-500">Loading dashboard...</div>;
  }

  return (
    <div className="mx-auto max-w-7xl p-6 md:p-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Welcome, {user?.full_name}
          </h1>
          <p className="text-gray-500 mt-1">
            Let's keep the progress going today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/patient/physiotherapists" className="gap-1.5">
              <Users className="w-4 h-4" /> Physiotherapists
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/patient/progress" className="gap-1.5">
              <TrendingUp className="w-4 h-4" /> Detailed Progress
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <p className="text-sm font-medium text-gray-500 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-500" />
            Current Streak
          </p>
          <p className="text-4xl font-bold text-blue-600 mt-2">
            {streak} Days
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
          <p className="text-sm font-medium text-gray-500">Daily Motivation</p>
          <p className="text-base italic text-gray-700 mt-2">"{quote}"</p>
        </div>
      </div>

      {/* Progress Chart */}
      {chartData.length > 0 && (
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              Progress History
            </h2>
            <Link
              to="/patient/progress"
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              View full analytics
            </Link>
          </div>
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
            You need a physiotherapist to assign exercise plans. Select one below or open the{" "}
            <Link
              to="/patient/physiotherapists"
              className="text-blue-600 hover:underline font-medium"
            >
              Physiotherapists directory
            </Link>
            .
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl mx-auto">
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
                    className="w-full mt-4 py-2 rounded-md bg-green-100 text-green-700 border border-green-200 text-sm font-medium cursor-default inline-flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Your Coach
                  </button>
                ) : p.status === "REQUESTED" ? (
                  <button
                    disabled
                    className="w-full mt-4 py-2 rounded-md bg-yellow-100 text-yellow-800 border border-yellow-200 text-sm font-medium cursor-default inline-flex items-center justify-center gap-1.5"
                  >
                    <Clock className="w-4 h-4" /> Pending Acceptance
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
            queryClient.invalidateQueries({ queryKey: ["patientHistory"] });
            queryClient.invalidateQueries({ queryKey: ["patientPlans"] });
          }}
        />
      )}
    </div>
  );
}
