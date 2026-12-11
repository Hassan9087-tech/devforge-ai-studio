import { useState } from "react";
import { ArrowDown, ArrowRight, Check, Copy } from "lucide-react";
import type { Blueprint, Endpoint } from "@/lib/architecture";
import { copyText } from "@/lib/files";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/field";

function methodClass(method: Endpoint["method"]): string {
  if (method === "DELETE") return "text-bad";
  if (method === "GET") return "text-subtle";
  return "text-fg";
}

export function BlueprintView({ blueprint }: { blueprint: Blueprint }) {
  const [copied, setCopied] = useState(false);
  const sqlText = blueprint.tables.map((table) => table.sql).join("\n\n");

  async function copySql() {
    const ok = await copyText(sqlText);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="motion-rise flex flex-col gap-4">
      <div className="rounded-xl border border-border bg-surface p-4">
        <p className="text-sm text-muted">{blueprint.fit}</p>
        <h2 className="mt-2 text-xl font-medium tracking-tight text-fg">{blueprint.idea}</h2>
        <p className="mt-1 text-sm text-subtle">
          {blueprint.domain} · {blueprint.style} · {blueprint.scale === "mvp" ? "MVP" : "Enterprise"}
        </p>
        <p className="mt-3 max-w-3xl text-sm text-muted">{blueprint.summary}</p>
      </div>

      <Panel index="01" title="Recommended tech stack">
        <ul className="grid gap-3 sm:grid-cols-2">
          {blueprint.stack.map((item) => (
            <li key={item.layer} className="rounded-md border border-border bg-elevated p-3">
              <p className="text-xs text-subtle">{item.layer}</p>
              <p className="mt-1 font-medium text-fg">{item.choice}</p>
              <p className="mt-1 text-sm text-muted">{item.why}</p>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel index="02" title="System flow">
        <p className="mb-4 text-sm text-muted">
          Read left to right on a wide screen. Each arrow is a call into the next stage.
        </p>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-stretch">
          {blueprint.flow.map((stage, index) => (
            <div key={stage.label} className="contents">
              {index > 0 ? (
                <div className="flex items-center justify-center text-subtle lg:px-1">
                  <ArrowDown className="size-4 lg:hidden" aria-hidden="true" />
                  <ArrowRight className="hidden size-4 lg:block" aria-hidden="true" />
                </div>
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="mb-2 text-xs text-subtle">{stage.label}</p>
                <ul className="flex flex-col gap-2">
                  {stage.nodes.map((node) => (
                    <li key={node.name} className="rounded-md border border-border bg-elevated px-3 py-3">
                      <p className="font-medium text-fg">{node.name}</p>
                      <p className="text-sm text-muted">{node.note}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel
        index="03"
        title="Database tables"
        extra={
          <Button variant="secondary" onClick={() => void copySql()} aria-label="Copy SQL schema">
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? "Copied" : "Copy SQL"}
          </Button>
        }
      >
        <p className="mb-4 text-sm text-muted">PostgreSQL 16. Money is integer cents. Identifiers are uuid.</p>
        <div className="flex flex-col gap-4">
          {blueprint.tables.map((table) => (
            <article key={table.name} className="min-w-0">
              <h3 className="font-mono text-sm text-fg">{table.name}</h3>
              <p className="mt-1 text-sm text-muted">{table.purpose}</p>
              <pre className="mt-2 overflow-x-auto rounded-md border border-border bg-inset p-3 font-mono text-xs leading-relaxed text-fg">
                {table.sql}
              </pre>
            </article>
          ))}
        </div>
      </Panel>

      <Panel index="04" title="REST endpoints">
        <ul className="flex flex-col gap-2">
          {blueprint.endpoints.map((endpoint) => (
            <li
              key={`${endpoint.method}-${endpoint.path}`}
              className="flex flex-col gap-1 rounded-md border border-border px-3 py-3 sm:flex-row sm:gap-4"
            >
              <span className={`w-16 shrink-0 font-mono text-xs ${methodClass(endpoint.method)}`}>{endpoint.method}</span>
              <div className="min-w-0">
                <code className="break-all font-mono text-sm text-fg">{endpoint.path}</code>
                <p className="mt-1 text-sm text-muted">{endpoint.desc}</p>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
