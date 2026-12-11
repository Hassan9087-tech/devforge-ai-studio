import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Blueprint } from "@/lib/architecture";
import type { InterviewLogEntry } from "@/lib/report";
import type { ResumeAudit, RoleId } from "@/lib/resume";
import { loadHistory, newId, writeHistory, type SavedItem } from "@/lib/storage";

export type ModuleId = "architecture" | "resume" | "interview" | "workspace";

export type ResumeSession = { role: RoleId; source: string; audit: ResumeAudit };

type StudioValue = {
  module: ModuleId;
  setModule: (module: ModuleId) => void;
  hydrated: boolean;
  history: SavedItem[];
  saveArchitecture: (blueprint: Blueprint) => void;
  saveResume: (session: ResumeSession) => void;
  removeItem: (id: string) => void;
  clearHistory: () => void;
  architecture: Blueprint | null;
  setArchitecture: (blueprint: Blueprint | null) => void;
  resume: ResumeSession | null;
  setResume: (session: ResumeSession | null) => void;
  interview: { domain: string; entries: InterviewLogEntry[] } | null;
  setInterview: (log: { domain: string; entries: InterviewLogEntry[] } | null) => void;
};

const StudioContext = createContext<StudioValue | null>(null);

export function StudioProvider({ children }: { children: ReactNode }) {
  const [module, setModule] = useState<ModuleId>("architecture");
  const [hydrated, setHydrated] = useState(false);
  const [history, setHistory] = useState<SavedItem[]>([]);
  const [architecture, setArchitecture] = useState<Blueprint | null>(null);
  const [resume, setResume] = useState<ResumeSession | null>(null);
  const [interview, setInterview] = useState<StudioValue["interview"]>(null);

  useEffect(() => {
    setHistory(loadHistory());
    setHydrated(true);
  }, []);

  const value = useMemo<StudioValue>(() => {
    function commit(next: SavedItem[]) {
      setHistory(next);
      writeHistory(next);
    }
    return {
      module,
      setModule,
      hydrated,
      history,
      saveArchitecture: (blueprint) => {
        const item: SavedItem = {
          id: newId(),
          kind: "architecture",
          createdAt: new Date().toISOString(),
          blueprint,
        };
        commit([item, ...history]);
      },
      saveResume: (session) => {
        const item: SavedItem = {
          id: newId(),
          kind: "resume",
          createdAt: new Date().toISOString(),
          role: session.role,
          source: session.source,
          audit: session.audit,
        };
        commit([item, ...history]);
      },
      removeItem: (id) => commit(history.filter((item) => item.id !== id)),
      clearHistory: () => commit([]),
      architecture,
      setArchitecture,
      resume,
      setResume,
      interview,
      setInterview,
    };
  }, [architecture, history, hydrated, interview, module, resume]);

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio(): StudioValue {
  const value = useContext(StudioContext);
  if (!value) throw new Error("Studio is unavailable.");
  return value;
}
