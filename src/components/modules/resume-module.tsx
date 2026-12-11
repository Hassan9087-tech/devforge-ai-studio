import { useState } from "react";
import { Check } from "lucide-react";
import { auditPlainText, auditResume, ROLES, SAMPLE_RESUMES, type RoleId } from "@/lib/resume";
import { downloadText } from "@/lib/files";
import { useStudio } from "@/lib/studio";
import { AuditView } from "@/components/audit-view";
import { Button } from "@/components/ui/button";
import { Label, TextArea } from "@/components/ui/field";

export function ResumeModule() {
  const { saveResume, setResume } = useStudio();
  const [role, setRole] = useState<RoleId>("Software Engineer");
  const [source, setSource] = useState(SAMPLE_RESUMES["Software Engineer"]);
  const [audit, setAudit] = useState<ReturnType<typeof auditResume> | null>(null);
  const [error, setError] = useState("");
  const [savedTick, setSavedTick] = useState(0);
  const [tick, setTick] = useState(0);

  function selectRole(next: RoleId) {
    const samples = Object.values(SAMPLE_RESUMES) as string[];
    setRole(next);
    if (samples.includes(source)) {
      setSource(SAMPLE_RESUMES[next]);
      setAudit(null);
      setResume(null);
    }
  }

  function run(nextRole = role, nextSource = source) {
    if (nextSource.trim().length < 20) {
      setError("Paste a summary or a few bullet points first.");
      setAudit(null);
      setResume(null);
      return;
    }
    const next = auditResume(nextSource, nextRole);
    setError("");
    setAudit(next);
    setResume({ role: nextRole, source: nextSource, audit: next });
    setSavedTick(0);
    setTick((value) => value + 1);
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border border-border bg-surface p-4">
        <Label htmlFor="resume">Resume summary or bullets</Label>
        <p className="mt-1 text-sm text-muted">
          A software-engineer sample is already in the box. Switch role and the keyword bank changes. One weak line is
          left in on purpose.
        </p>
        <TextArea id="resume" className="mt-3 min-h-48" value={source} onChange={(event) => setSource(event.target.value)} />
        <p className="mt-4 text-sm font-medium text-fg">Target role</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {ROLES.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={role === item}
              onClick={() => selectRole(item)}
              className={`min-h-11 rounded-md border px-3 text-left text-sm font-medium ${
                role === item ? "border-fg bg-elevated text-fg" : "border-border text-muted"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
        {error ? <p className="mt-3 text-sm text-bad">{error}</p> : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => run()}>Audit & Optimize</Button>
          <Button
            variant="secondary"
            onClick={() => {
              const sample = SAMPLE_RESUMES[role];
              setSource(sample);
              run(role, sample);
            }}
          >
            Try example
          </Button>
        </div>
      </section>

      {audit ? (
        <div key={tick} className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                saveResume({ role, source, audit });
                setSavedTick(tick);
              }}
            >
              {savedTick === tick ? <Check className="size-4" aria-hidden="true" /> : null}
              {savedTick === tick ? "Saved" : "Save to workspace"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => downloadText("devforge-resume-audit.txt", auditPlainText(role, source, audit))}
            >
              Download this audit (.txt)
            </Button>
          </div>
          <AuditView audit={audit} />
        </div>
      ) : (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-lg font-medium tracking-tight">What the audit returns</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            {[
              ["Score out of 100", "Keywords, numbers, verbs, and length, shown as a bar and a breakdown."],
              ["Missing keywords", "Role-specific terms that never appear. Add them only if they are true."],
              ["STAR rewrites", "Each weak bullet restated as situation, task, action, and result, with copy."],
            ].map(([title, body]) => (
              <li key={title} className="rounded-md border border-border bg-elevated p-3">
                <p className="font-medium text-fg">{title}</p>
                <p className="mt-1 text-sm text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
