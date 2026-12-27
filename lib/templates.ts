import type { PillarKey } from "./pillars";

export const QUEST_TEMPLATES: Array<{ id: string; title: string; pillar: PillarKey; firstStep: string; impact: number; description: string }> = [
  { id: "sleep", title: "Make sleep easier", pillar: "health", firstStep: "Set a wind-down reminder", impact: 4, description: "Build a steadier landing at the end of the day." },
  { id: "emergency", title: "Build an emergency fund", pillar: "wealth", firstStep: "Choose a small automatic transfer", impact: 5, description: "Create a little more choice for future you." },
  { id: "mobility", title: "Move a little more freely", pillar: "body", firstStep: "Do five minutes of gentle mobility", impact: 3, description: "Make movement feel more available." },
  { id: "reading", title: "Read with curiosity", pillar: "intelligence", firstStep: "Put a book somewhere visible", impact: 3, description: "Give learning a simple place in the day." },
  { id: "people", title: "Make time for someone", pillar: "relationships", firstStep: "Send a message to make a plan", impact: 4, description: "Create a small opening for connection." },
  { id: "focus", title: "Protect a focus window", pillar: "focus", firstStep: "Choose one task and close one tab", impact: 3, description: "Make starting easier by removing one distraction." },
];
