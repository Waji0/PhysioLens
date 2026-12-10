import { format, parseISO } from "date-fns";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

export default function PatientHistoryChart({ history }: { history: any[] }) {
  const data = [...(history || [])]
    .filter((s) => !s.tracking_lost && s.daily_score != null)
    .reverse()
    .map((s) => ({
      date: format(parseISO(s.date), "MMM dd"),
      score: s.daily_score,
      angle: s.avg_joint_angle ?? 0,
    }));

  if (data.length === 0) return <p className="text-sm text-gray-500">No sessions recorded yet.</p>;

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="date" />
          <YAxis />
          <Tooltip />
          <Legend />
          <Line type="monotone" dataKey="score" stroke="#10b981" name="Daily Score" />
          <Line type="monotone" dataKey="angle" stroke="#3b82f6" name="Avg Angle (°)" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}