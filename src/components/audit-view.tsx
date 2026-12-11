import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyText } from "@/lib/files";
import type { ResumeAudit } from "@/lib/resume";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/field";

function tone(label: string): string {
  if (label === "Strong") return "text-ok";
  if (label === "Developing") return "text-warn";
  return "text-bad";
}

export function AuditView({ audit }: { audit: ResumeAudit }) {
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const plain = audit.bullets.map((bullet) => `- ${bullet.rewrite}`).join("\n");

  async function copy(key: string, text: string) {
    const ok = await copyText(text);
    if (!ok) return;
    if (key === "all") {
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1600);
      return;
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  }

  return (
    <div className="motion-rise flex flex-col gap-4">
      <section className="rounded-xl border border-border bg-surface p-4">
        <p className="font-mono text-xs text-subtle">01</p>
        <h2 className="text-lg font-medium tracking-tight">ATS compatibility</h2>
        <div className="mt-4 flex items-end gap-3">
          <p className="font-mono text-4xl font-medium tabular-nums tracking-tight text-fg">{audit.score}</p>
          <p className="mb-1 text-sm text-subtle">/ 100</p>
          <p className={`mb-1 text-sm font-medium ${tone(audit.label)}`}>{audit.label}</p>
        </div>
        <div
          className="mt-4 h-2 overflow-hidden rounded-full bg-inset"
          role="meter"
          aria-valuenow={audit.score}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="ATS compatibility score"
        >
          <div className="motion-bar h-full bg-fg" style={{ width: `${audit.score}%` }} />
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {audit.breakdown.map((row) => (
            <li key={row.label} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
              <span className="text-muted">{row.label}</span>
              <span className="font-mono tabular-nums text-fg">
                {row.points}/{row.max}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <Panel index="02" title="Keywords">
        <p className="text-sm text-muted">Add a missing keyword only where you have real experience.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-subtle">Detected</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {audit.found.length === 0 ? <li className="text-sm text-muted">None yet.</li> : null}
              {audit.found.map((keyword) => (
                <li key={keyword} className="rounded-full border border-border bg-elevated px-3 py-1 text-xs text-fg">
                  {keyword}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs text-subtle">Missing</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {audit.missing.length === 0 ? <li className="text-sm text-muted">Nothing obvious missing.</li> : null}
              {audit.missing.map((keyword) => (
                <li key={keyword} className="rounded-full border border-border px-3 py-1 text-xs text-muted">
                  {keyword}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Panel>

      <Panel index="03" title="Summary rewrite">
        <p className="text-sm text-fg">{audit.summaryRewrite}</p>
      </Panel>

      <Panel
        index="04"
        title="STAR bullets"
        extra={
          <Button variant="secondary" onClick={() => void copy("all", plain)} disabled={audit.bullets.length === 0}>
            {copiedAll ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copiedAll ? "Copied" : "Copy all"}
          </Button>
        }
      >
        {audit.bullets.length === 0 ? (
          <p className="text-sm text-muted">No separate bullets found. Put one achievement per line, starting with a dash.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {audit.bullets.map((bullet) => (
              <li key={bullet.original} className="rounded-md border border-border bg-elevated p-3">
                <p className="text-xs text-subtle">{bullet.alreadyStrong ? "Already specific — tightened" : "Weak line — rewritten"}</p>
                <p className="mt-2 text-sm text-muted">{bullet.original}</p>
                <p className="mt-2 text-sm text-fg">{bullet.rewrite}</p>
                <div className="mt-3">
                  <Button variant="ghost" onClick={() => void copy(bullet.original, bullet.rewrite)} aria-label="Copy rewritten bullet">
                    {copiedKey === bullet.original ? (
                      <Check className="size-4" aria-hidden="true" />
                    ) : (
                      <Copy className="size-4" aria-hidden="true" />
                    )}
                    {copiedKey === bullet.original ? "Copied" : "Copy"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-sm text-subtle">{audit.note}</p>
      </Panel>
    </div>
  );
}
