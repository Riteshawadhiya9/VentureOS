import type { AUTH_ROLES } from "@/lib/auth/routing";

export type DashboardRole = (typeof AUTH_ROLES)[number];
export type ReadState = "ready" | "error" | "denied" | "unavailable";
export type Metric = { label: string; detail: string; value: number | null; state: ReadState };
export type DashboardRow = { id: string; cells: string[]; status?: string };
export type Panel = {
  id: string;
  title: string;
  description: string;
  empty: string;
  columns: string[];
  rows: DashboardRow[];
  state: ReadState;
};
export type DashboardData = { metrics: Metric[]; panels: Panel[]; profileOverview?: { title: string; detail: string; completion?: number | null } };
