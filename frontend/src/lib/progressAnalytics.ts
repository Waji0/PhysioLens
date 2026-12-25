import { endOfWeek, format, parseISO, startOfWeek } from "date-fns";

export type Timeframe = "daily" | "weekly" | "monthly";

export interface PlanItemRef {
  id?: string;
  exercise_id?: string;
  target_reps: number;
  target_sets: number;
  order_index?: number;
  exercise?: {
    id: string;
    name: string;
    target_joint?: string;
  };
}

export interface PlanRef {
  id: string;
  title: string;
  created_by_id?: string;
  created_by_name?: string | null;
  duration_weeks?: number | null;
  scheduled_time?: string | null;
  is_active?: boolean;
  items?: PlanItemRef[];
}

export interface RawSession {
  id: string;
  patient_id?: string;
  exercise_id: string;
  exercise_name?: string | null;
  plan_item_id?: string | null;
  plan_id?: string | null;
  plan_title?: string | null;
  date: string;
  reps_completed: number;
  target_reps: number;
  avg_joint_angle: number | null;
  daily_score: number | null;
  tracking_lost: boolean;
  created_at?: string;
}

export interface EnrichedSession extends RawSession {
  resolvedExerciseName: string;
  resolvedPlanId: string;
  resolvedPlanTitle: string;
}

export interface TimeBucketRow {
  key: string;
  sortTime: number;
  label: string;
  shortLabel: string;
  sessions: number;
  validSessions: number;
  repsCompleted: number;
  targetReps: number;
  completionRate: number;
  avgScore: number;
  avgAngle: number;
}

export interface GroupSummary {
  key: string;
  label: string;
  sessions: EnrichedSession[];
  totalSessions: number;
  validSessions: number;
  totalReps: number;
  totalTargetReps: number;
  completionRate: number;
  avgScore: number;
  bestScore: number;
  avgAngle: number;
}

export const UNASSIGNED_PLAN_ID = "__unassigned__";
export const UNASSIGNED_PLAN_TITLE = "General / Unassigned";

export function enrichSessions(
  history: RawSession[] | undefined,
  plans?: PlanRef[] | undefined,
  library?: Array<{ id?: string; name?: string }> | undefined
): EnrichedSession[] {
  const exerciseNameMap: Record<string, string> = {};
  const planByItemId: Record<string, { id: string; title: string }> = {};

  (library || []).forEach((ex) => {
    if (ex?.id && ex?.name) exerciseNameMap[ex.id] = ex.name;
  });

  (plans || []).forEach((plan) => {
    (plan.items || []).forEach((item) => {
      if (item?.id) {
        planByItemId[item.id] = { id: plan.id, title: plan.title };
      }
      if (item?.exercise?.id && item?.exercise?.name) {
        exerciseNameMap[item.exercise.id] = item.exercise.name;
      }
    });
  });

  return (history || []).map((s) => {
    const fallbackPlan = s.plan_item_id ? planByItemId[s.plan_item_id] : undefined;
    const resolvedPlanId = s.plan_id || fallbackPlan?.id || UNASSIGNED_PLAN_ID;
    const resolvedPlanTitle =
      s.plan_title || fallbackPlan?.title || UNASSIGNED_PLAN_TITLE;
    const resolvedExerciseName =
      s.exercise_name || exerciseNameMap[s.exercise_id] || "Exercise";

    return {
      ...s,
      resolvedExerciseName,
      resolvedPlanId,
      resolvedPlanTitle,
    };
  });
}

export function computeSummaryStats(sessions: EnrichedSession[]) {
  const totalSessions = sessions.length;
  const valid = sessions.filter((s) => !s.tracking_lost);
  const validSessions = valid.length;
  const totalReps = valid.reduce((acc, s) => acc + (Number(s.reps_completed) || 0), 0);
  const totalTargetReps = valid.reduce((acc, s) => acc + (Number(s.target_reps) || 0), 0);
  const completionRate = totalTargetReps
    ? Math.min(100, Math.round((totalReps / totalTargetReps) * 100))
    : 0;

  const scores = valid
    .map((s) => s.daily_score)
    .filter((v): v is number => v !== null && v !== undefined);
  const angles = valid
    .map((s) => s.avg_joint_angle)
    .filter((v): v is number => v !== null && v !== undefined);

  const avgScore = scores.length
    ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
    : 0;
  const bestScore = scores.length ? Math.round(Math.max(...scores) * 10) / 10 : 0;
  const avgAngle = angles.length
    ? Math.round((angles.reduce((a, b) => a + b, 0) / angles.length) * 10) / 10
    : 0;

  return {
    totalSessions,
    validSessions,
    totalReps,
    totalTargetReps,
    completionRate,
    avgScore,
    bestScore,
    avgAngle,
  };
}

export function aggregateByTimeframe(
  sessions: EnrichedSession[],
  timeframe: Timeframe
): TimeBucketRow[] {
  const grouped: Record<
    string,
    {
      key: string;
      sortTime: number;
      label: string;
      shortLabel: string;
      sessions: number;
      validSessions: number;
      repsCompleted: number;
      targetReps: number;
      scoreSum: number;
      scoreCount: number;
      angleSum: number;
      angleCount: number;
    }
  > = {};

  sessions.forEach((s) => {
    const parsed = parseISO(s.date);
    let key: string;
    let label: string;
    let shortLabel: string;
    let sortTime: number;

    if (timeframe === "daily") {
      key = s.date;
      label = format(parsed, "MMM dd, yyyy");
      shortLabel = format(parsed, "MMM dd");
      sortTime = parsed.getTime();
    } else if (timeframe === "weekly") {
      const ws = startOfWeek(parsed, { weekStartsOn: 1 });
      const we = endOfWeek(parsed, { weekStartsOn: 1 });
      key = format(ws, "yyyy-MM-dd");
      label = `${format(ws, "MMM dd")} – ${format(we, "MMM dd, yyyy")}`;
      shortLabel = `Wk ${format(ws, "MMM dd")}`;
      sortTime = ws.getTime();
    } else {
      key = format(parsed, "yyyy-MM");
      label = format(parsed, "MMMM yyyy");
      shortLabel = format(parsed, "MMM yy");
      sortTime = new Date(parsed.getFullYear(), parsed.getMonth(), 1).getTime();
    }

    if (!grouped[key]) {
      grouped[key] = {
        key,
        sortTime,
        label,
        shortLabel,
        sessions: 0,
        validSessions: 0,
        repsCompleted: 0,
        targetReps: 0,
        scoreSum: 0,
        scoreCount: 0,
        angleSum: 0,
        angleCount: 0,
      };
    }

    const g = grouped[key];
    g.sessions += 1;
    if (!s.tracking_lost) {
      g.validSessions += 1;
      g.repsCompleted += Number(s.reps_completed) || 0;
      g.targetReps += Number(s.target_reps) || 0;
      if (s.daily_score !== null && s.daily_score !== undefined) {
        g.scoreSum += s.daily_score;
        g.scoreCount += 1;
      }
      if (s.avg_joint_angle !== null && s.avg_joint_angle !== undefined) {
        g.angleSum += s.avg_joint_angle;
        g.angleCount += 1;
      }
    }
  });

  return Object.values(grouped)
    .sort((a, b) => b.sortTime - a.sortTime)
    .map((g) => ({
      key: g.key,
      sortTime: g.sortTime,
      label: g.label,
      shortLabel: g.shortLabel,
      sessions: g.sessions,
      validSessions: g.validSessions,
      repsCompleted: g.repsCompleted,
      targetReps: g.targetReps,
      completionRate: g.targetReps
        ? Math.min(100, Math.round((g.repsCompleted / g.targetReps) * 100))
        : 0,
      avgScore: g.scoreCount ? Math.round((g.scoreSum / g.scoreCount) * 10) / 10 : 0,
      avgAngle: g.angleCount ? Math.round((g.angleSum / g.angleCount) * 10) / 10 : 0,
    }));
}

export function groupByPlan(
  sessions: EnrichedSession[],
  activePlans?: PlanRef[] | undefined
): GroupSummary[] {
  const buckets: Record<string, { key: string; label: string; sessions: EnrichedSession[] }> = {};

  (activePlans || []).forEach((plan) => {
    if (plan?.id) {
      buckets[plan.id] = {
        key: plan.id,
        label: plan.title || "Untitled Plan",
        sessions: [],
      };
    }
  });

  sessions.forEach((s) => {
    const key = s.resolvedPlanId;
    if (!buckets[key]) {
      buckets[key] = {
        key,
        label: s.resolvedPlanTitle,
        sessions: [],
      };
    }
    buckets[key].sessions.push(s);
  });

  return Object.values(buckets)
    .map((b) => ({
      key: b.key,
      label: b.label,
      sessions: b.sessions,
      ...computeSummaryStats(b.sessions),
    }))
    .sort((a, b) => {
      if (a.key === UNASSIGNED_PLAN_ID) return 1;
      if (b.key === UNASSIGNED_PLAN_ID) return -1;
      return a.label.localeCompare(b.label);
    });
}

export function groupByExercise(sessions: EnrichedSession[]): GroupSummary[] {
  const buckets: Record<string, { key: string; label: string; sessions: EnrichedSession[] }> = {};

  sessions.forEach((s) => {
    const key = s.exercise_id || s.resolvedExerciseName;
    if (!buckets[key]) {
      buckets[key] = {
        key,
        label: s.resolvedExerciseName,
        sessions: [],
      };
    }
    buckets[key].sessions.push(s);
  });

  return Object.values(buckets)
    .map((b) => ({
      key: b.key,
      label: b.label,
      sessions: b.sessions,
      ...computeSummaryStats(b.sessions),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
