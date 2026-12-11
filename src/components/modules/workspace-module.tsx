import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { blueprintFile } from "@/lib/report";
import { auditPlainText } from "@/lib/resume";
import { downloadText } from "@/lib/files";
import { useStudio } from "@/lib/studio";
import type { SavedItem } from "@/lib/storage";
import { AuditView } from "@/components/audit-view";
import { BlueprintView } from "@/components/blueprint-view";
import { Button } from "@/components/ui/button";

function titleOf(item: SavedItem): string {
  if (item.kind === "architecture") return item.blueprint.idea;
  return `${item.role} audit`;
}

function stamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

export function WorkspaceModule() {
  const { history, hydrated, removeItem, clearHistory, setModule } = useStudio();
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    if (selected && history.some((item) => item.id === selected)) return;
    setSelected(history[0]?.id ?? null);
  }, [history, hydrated, selected]);

  const active = history.find((item) => item.id === selected) ?? null;

  if (!hydrated) {
    return (
      <section className="rounded-xl border border-border bg-surface p-4">
        <p className="text-sm text-muted">Loading saved work…</p>
      </section>
    );
  }

  if (history.length === 0) {
    return (
      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-lg font-medium tracking-tight">Nothing saved yet</h2>
        <p className="mt-2 max-w-xl text-sm text-muted">
          Generate a blueprint or run a resume audit, then save it. Clearing the workspace stays cleared on this browser.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setModule("architecture")}>Open architecture</Button>
          <Button variant="secondary" onClick={() => setModule("resume")}>
            Open resume audit
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <section className="rounded-xl border border-border bg-surface p-3">
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <h2 className="text-sm font-medium text-fg">History</h2>
          {confirmClear ? (
            <div className="flex gap-2">
              <Button variant="danger" onClick={() => { clearHistory(); setConfirmClear(false); }}>
                Confirm clear
              </Button>
              <Button variant="ghost" onClick={() => setConfirmClear(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button variant="ghost" onClick={() => setConfirmClear(true)}>
              Clear all
            </Button>
          )}
        </div>
        <ul className="flex flex-col gap-2">
          {history.map((item) => {
            const on = item.id === active?.id;
            return (
              <li key={item.id}>
                <div className={`rounded-md border ${on ? "border-fg bg-elevated" : "border-border"}`}>
                  <button type="button" className="w-full min-h-11 px-3 py-3 text-left" onClick={() => setSelected(item.id)}>
                    <span className="block text-xs text-subtle">
                      {item.kind === "architecture" ? "Architecture" : "Resume"} · {stamp(item.createdAt)}
                    </span>
                    <span className="mt-1 block text-sm font-medium text-fg">{titleOf(item)}</span>
                  </button>
                  <div className="flex justify-end px-2 pb-2">
                    <Button variant="ghost" aria-label={`Delete ${titleOf(item)}`} onClick={() => removeItem(item.id)}>
                      <Trash2 className="size-4" aria-hidden="true" />
                      Delete
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {active ? (
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                if (active.kind === "architecture") downloadText("devforge-blueprint.txt", blueprintFile(active.blueprint));
                else downloadText("devforge-resume-audit.txt", auditPlainText(active.role, active.source, active.audit));
              }}
            >
              Download this item (.txt)
            </Button>
          </div>
          {active.kind === "architecture" ? <BlueprintView blueprint={active.blueprint} /> : <AuditView audit={active.audit} />}
        </div>
      ) : null}
    </div>
  );
}
