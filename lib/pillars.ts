export const PILLARS = [
  { key: "health", name: "Health", short: "Health", color: "#5FB3A1", areas: ["Sleep quality", "Blood pressure", "VO2 max", "Blood markers", "Resting heart rate"] },
  { key: "body", name: "Body", short: "Body", color: "#D98E5F", areas: ["Body composition", "Muscle mass", "Relative strength", "Mobility", "Endurance"] },
  { key: "intelligence", name: "Intelligence", short: "Mind", color: "#7C9EE8", areas: ["Learning velocity", "Memory retention", "Critical thinking", "Problem solving", "Knowledge acquisition"] },
  { key: "focus", name: "Focus & Discipline", short: "Focus", color: "#E3B341", areas: ["Deep work hours", "Task completion", "Habit consistency", "Procrastination", "Screen-time control"] },
  { key: "relationships", name: "Relationships", short: "People", color: "#D9778F", areas: ["Relationship satisfaction", "Quality friendships", "Social support", "Communication", "Time with loved ones"] },
  { key: "wealth", name: "Wealth & Independence", short: "Wealth", color: "#8FB864", areas: ["Net worth", "Income", "Savings rate", "Financial runway", "Career progression"] },
] as const;

export type PillarKey = (typeof PILLARS)[number]["key"];
export type Energy = "low" | "medium" | "high";
export type Task = { id: string; title: string; pillar: PillarKey; firstStep?: string; energy: Energy; impact: number; createdAt: string; completedAt?: string; dueDate?: string; archived?: boolean; repeatRule?: { cadence: "daily" | "weekly"; days?: number[] }; completionDates?: string[]; goalId?: string };
export const PILLAR_BY_KEY = Object.fromEntries(PILLARS.map((pillar) => [pillar.key, pillar])) as Record<PillarKey, (typeof PILLARS)[number]>;
