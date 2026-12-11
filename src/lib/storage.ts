import { buildBlueprint, type Blueprint } from "@/lib/architecture";
import { auditResume, SAMPLE_RESUMES, type ResumeAudit, type RoleId } from "@/lib/resume";

export type SavedArchitecture = {
  id: string;
  kind: "architecture";
  createdAt: string;
  blueprint: Blueprint;
};

export type SavedResume = {
  id: string;
  kind: "resume";
  createdAt: string;
  role: RoleId;
  source: string;
  audit: ResumeAudit;
};

export type SavedItem = SavedArchitecture | SavedResume;

const KEY = "devforge.workspace.v1";

function isBlueprint(value: unknown): value is Blueprint {
  if (!value || typeof value !== "object") return false;
  const row = value as Blueprint;
  return (
    typeof row.idea === "string" &&
    Array.isArray(row.stack) &&
    Array.isArray(row.flow) &&
    Array.isArray(row.tables) &&
    Array.isArray(row.endpoints)
  );
}

function isAudit(value: unknown): value is ResumeAudit {
  if (!value || typeof value !== "object") return false;
  const row = value as ResumeAudit;
  return typeof row.score === "number" && Array.isArray(row.bullets) && Array.isArray(row.breakdown);
}

function isSaved(value: unknown): value is SavedItem {
  if (!value || typeof value !== "object") return false;
  const row = value as SavedItem;
  if (row.kind === "architecture") return typeof row.id === "string" && isBlueprint(row.blueprint);
  if (row.kind === "resume") return typeof row.id === "string" && isAudit(row.audit) && typeof row.source === "string";
  return false;
}

export function makeSeed(): SavedItem[] {
  return [
    {
      id: "seed-architecture",
      kind: "architecture",
      createdAt: "2026-03-02T15:04:00.000Z",
      blueprint: buildBlueprint("Food Delivery App", "mvp"),
    },
    {
      id: "seed-resume",
      kind: "resume",
      createdAt: "2026-03-04T11:20:00.000Z",
      role: "Software Engineer",
      source: SAMPLE_RESUMES["Software Engineer"],
      audit: auditResume(SAMPLE_RESUMES["Software Engineer"], "Software Engineer"),
    },
  ];
}

export function loadHistory(): SavedItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      const seed = makeSeed();
      localStorage.setItem(KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSaved).slice(0, 40);
  } catch {
    return [];
  }
}

export function writeHistory(items: SavedItem[]) {
  localStorage.setItem(KEY, JSON.stringify(items.slice(0, 40)));
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}`;
}
