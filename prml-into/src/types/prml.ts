export type PrmlPhase =
  | "roadmap"
  | "partial"
  | "implemented";

export interface PrmlLesson {
  title: string;
  description: string;
  labLink?: string;
  mode: "learn" | "derive" | "explore" | "practice";
}

export interface PrmlChapter {
  id: number;
  title: string;
  summary: string;
  description?: string;
  themes?: string[];
  topics?: string[];
  mathematicalFocus?: string;
  applications?: string;
  objectives: string[];
  prerequisites: string[];
  lessons: PrmlLesson[];
  keyEquations: string[];
  phase: PrmlPhase;
}
