import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { buildBlueprint, EXAMPLE_CHIPS, type Scale } from "@/lib/architecture";
import { blueprintFile } from "@/lib/report";
import { downloadText } from "@/lib/files";
import { useStudio } from "@/lib/studio";
import { BlueprintView } from "@/components/blueprint-view";
import { Button } from "@/components/ui/button";
import { Label, TextArea } from "@/components/ui/field";

export function ArchitectureModule() {
  const { saveArchitecture, setArchitecture } = useStudio();
  const [idea, setIdea] = useState("Food Delivery App");
  const [scale, setScale] = useState<Scale>("mvp");
  const [error, setError] = useState("");
  const [blueprint, setBlueprint] = useState(() => null as ReturnType<typeof buildBlueprint> | null);
  const [savedTick, setSavedTick] = useState(0);
  const [tick, setTick] = useState(0);

  const hint = useMemo(() => {
    if (idea.trim().length < 3) return null;
    return buildBlueprint(idea, scale);
  }, [idea, scale]);

  function generate(nextIdea = idea, nextScale = scale) {
    if (nextIdea.trim().length < 3) {
      setError("Describe the product in a few words.");
      setBlueprint(null);
      setArchitecture(null);
      return;
    }
    const next = buildBlueprint(nextIdea, nextScale);
    setError("");
    setBlueprint(next);
    setArchitecture(next);
    setSavedTick(0);
    setTick((value) => value + 1);
  }

  function applyChip(chip: string) {
    setIdea(chip);
    generate(chip, scale);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className={blueprint ? "flex flex-col gap-4" : "grid gap-4 lg:grid-cols-2"}>
      <section className="rounded-xl border border-border bg-surface p-4">
        <Label htmlFor="idea">App idea</Label>
        <p className="mt-1 text-sm text-muted">
          Food Delivery App and University LMS are loaded as starting points. Pick a scale, then generate.
        </p>
        <TextArea
          id="idea"
          className="mt-3 min-h-24"
          value={idea}
          onChange={(event) => setIdea(event.target.value)}
          placeholder="University LMS"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLE_CHIPS.map((chip) => (
            <Button key={chip} variant="secondary" onClick={() => applyChip(chip)} aria-pressed={idea === chip}>
              {chip}
            </Button>
          ))}
        </div>
        <p className="mt-4 text-sm font-medium text-fg">Scale</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:max-w-sm">
          {(
            [
              ["mvp", "MVP"],
              ["enterprise", "Enterprise"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={scale === value}
              onClick={() => setScale(value)}
              className={`min-h-11 rounded-md border px-3 text-sm font-medium ${
                scale === value ? "border-fg bg-elevated text-fg" : "border-border text-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {hint ? (
          <p className="mt-4 text-sm text-muted">
            Shape: {hint.domain} · {hint.style} · {hint.tables.length} tables · {hint.endpoints.length} endpoints.
          </p>
        ) : null}
        {error ? <p className="mt-3 text-sm text-bad">{error}</p> : null}
        <div className="mt-4">
          <Button onClick={() => generate()}>Generate Blueprint</Button>
        </div>
      </section>

      {blueprint ? null : (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-lg font-medium tracking-tight">What a blueprint includes</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {[
              ["Tech stack", "Clients, API, data, and the reason for each pick at this scale."],
              ["System flow", "Stages as cards, with arrows between them."],
              ["SQL schema", "Core tables, keys, and indexes in PostgreSQL."],
              ["REST API", "Methods and paths a client can call on day one."],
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

      {blueprint ? (
        <div key={tick} className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                saveArchitecture(blueprint);
                setSavedTick(tick);
              }}
            >
              {savedTick === tick ? <Check className="size-4" aria-hidden="true" /> : null}
              {savedTick === tick ? "Saved" : "Save to workspace"}
            </Button>
            <Button variant="secondary" onClick={() => downloadText("devforge-blueprint.txt", blueprintFile(blueprint))}>
              Download this blueprint (.txt)
            </Button>
          </div>
          <BlueprintView blueprint={blueprint} />
        </div>
      ) : null}
    </div>
  );
}
