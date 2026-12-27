import type { PillarKey, Task } from "./pillars";

export type ScoreInput = { pillar: PillarKey; assessment: number; assessmentDate: Date; now: Date; completions: Array<Pick<Task, "impact" | "completedAt">>; createdOrDueCount?: number };

export function scorePillar(input: ScoreInput): number {
  const daysSince = Math.max(0, (input.now.getTime() - input.assessmentDate.getTime()) / 86_400_000);
  const baseline = input.assessment * Math.max(0, 1 - daysSince / 30);
  const points = input.completions.reduce((sum, task) => {
    if (!task.completedAt) return sum;
    const age = input.now.getTime() - new Date(task.completedAt).getTime();
    return age >= 0 && age <= 30 * 86_400_000 ? sum + task.impact : sum;
  }, 0);
  const activity = Math.min(100, (points / 60) * 100);
  const completionCount = input.completions.filter((task) => task.completedAt && new Date(task.completedAt).getTime() <= input.now.getTime() && input.now.getTime() - new Date(task.completedAt).getTime() <= 30 * 86_400_000).length;
  const adjustedActivity = input.pillar === "focus" ? (activity + (input.createdOrDueCount ? Math.min(100, (completionCount / input.createdOrDueCount) * 100) : 0)) / 2 : activity;
  return Math.min(100, Math.round(baseline + adjustedActivity));
}

export function grade(score: number): "E" | "D" | "C" | "B" | "A" {
  return score >= 80 ? "A" : score >= 60 ? "B" : score >= 40 ? "C" : score >= 20 ? "D" : "E";
}

export function level(lifetimePoints: number): number { return Math.floor(Math.sqrt(Math.max(0, lifetimePoints) / 10)) + 1; }
export function balance(scores: number[]): number {
  if (!scores.length) return 0;
  const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  const deviation = Math.sqrt(scores.reduce((sum, score) => sum + (score - mean) ** 2, 0) / scores.length);
  return Math.max(0, Math.round(100 - 2 * deviation));
}
