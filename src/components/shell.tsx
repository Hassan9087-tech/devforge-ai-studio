import { useEffect, useState } from "react";
import { Download, FileText, History, Layers, Menu, MessageSquare, X } from "lucide-react";
import { downloadText } from "@/lib/files";
import { buildReport } from "@/lib/report";
import { StudioProvider, useStudio, type ModuleId } from "@/lib/studio";
import { ArchitectureModule } from "@/components/modules/architecture-module";
import { InterviewModule } from "@/components/modules/interview-module";
import { ResumeModule } from "@/components/modules/resume-module";
import { WorkspaceModule } from "@/components/modules/workspace-module";
import { Button } from "@/components/ui/button";

const NAV: { id: ModuleId; label: string; icon: typeof Layers }[] = [
  { id: "architecture", label: "Architecture", icon: Layers },
  { id: "resume", label: "Resume audit", icon: FileText },
  { id: "interview", label: "Interview", icon: MessageSquare },
  { id: "workspace", label: "Workspace", icon: History },
];

const TITLES: Record<ModuleId, string> = {
  architecture: "System Architecture & DB Designer",
  resume: "ATS Resume & Bullet Optimizer",
  interview: "Mock Tech Interview Simulator",
  workspace: "Saved Workspace",
};

function Mark() {
  return (
    <svg viewBox="0 0 32 32" className="size-8 shrink-0 text-fg" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <path
        d="M9 8.5h8.2a5.2 5.2 0 0 1 0 10.4H13.2V23.5"
        fill="none"
        className="text-accent-fg"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}

function ShellFrame() {
  const studio = useStudio();
  const [open, setOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState<boolean | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const sync = () => setIsDesktop(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function choose(id: ModuleId) {
    studio.setModule(id);
    setOpen(false);
  }

  function download() {
    downloadText(
      "devforge-report.txt",
      buildReport({
        architecture: studio.architecture,
        resume: studio.resume,
        history: studio.history,
        interview: studio.interview,
      }),
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-bg text-fg">
      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-20 bg-bg/80 md:hidden"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      ) : null}
      <aside
        aria-hidden={isDesktop === false && !open ? true : undefined}
        inert={isDesktop === false && !open ? true : undefined}
        className={`motion-drawer fixed inset-y-0 left-0 z-30 flex w-60 flex-col border-r border-border bg-surface md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full max-md:pointer-events-none"
        }`}
      >
        <div className="flex items-start justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <Mark />
            <div>
              <p className="text-sm font-medium leading-tight text-fg">DevForge AI</p>
              <p className="text-xs text-subtle">Architecture & Career Studio</p>
            </div>
          </div>
          <button type="button" className="inline-flex min-h-11 min-w-11 items-center justify-center text-muted md:hidden" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X className="size-4" />
          </button>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Modules">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = studio.module === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => choose(item.id)}
                className={`flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium ${
                  active ? "bg-elevated text-fg" : "text-muted hover:bg-elevated hover:text-fg"
                }`}
              >
                <Icon className="size-4" aria-hidden="true" />
                <span className="flex-1 text-left">{item.label}</span>
                {item.id === "workspace" && studio.hydrated ? (
                  <span className="font-mono text-xs tabular-nums text-subtle">{studio.history.length}</span>
                ) : null}
              </button>
            );
          })}
        </nav>
        <p className="px-4 py-4 text-xs text-subtle">Runs locally. Nothing is uploaded.</p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
          <button
            type="button"
            className="inline-flex min-h-11 min-w-11 items-center justify-center text-fg md:hidden"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-medium tracking-tight text-fg">{TITLES[studio.module]}</h1>
            <p className="text-xs text-subtle">Built by Hassan Shahzada • Powered by Grok</p>
          </div>
          <Button variant="secondary" className="w-full sm:w-auto" onClick={download}>
            <Download className="size-4" aria-hidden="true" />
            Download Report (.txt)
          </Button>
        </header>
        <main id="studio-main" className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-6">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
            {studio.module === "architecture" ? <ArchitectureModule /> : null}
            {studio.module === "resume" ? <ResumeModule /> : null}
            {studio.module === "interview" ? <InterviewModule /> : null}
            {studio.module === "workspace" ? <WorkspaceModule /> : null}
          </div>
        </main>
      </div>
    </div>
  );
}

export function Studio() {
  return (
    <StudioProvider>
      <ShellFrame />
    </StudioProvider>
  );
}
