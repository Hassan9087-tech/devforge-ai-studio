import type { Blueprint } from "@/lib/architecture";
import type { Grade } from "@/lib/interview";
import { auditPlainText, type ResumeAudit, type RoleId } from "@/lib/resume";
import type { SavedItem } from "@/lib/storage";

function blueprintText(blueprint: Blueprint): string {
  const lines = [
    `SYSTEM ARCHITECTURE`,
    `Idea: ${blueprint.idea}`,
    `Scale: ${blueprint.scale === "mvp" ? "MVP" : "Enterprise"}`,
    `Shape: ${blueprint.domain} · ${blueprint.style}`,
    blueprint.fit,
    ``,
    blueprint.summary,
    ``,
    `Recommended tech stack:`,
    ...blueprint.stack.map((item) => `- ${item.layer}: ${item.choice} — ${item.why}`),
    ``,
    `System flow:`,
    ...blueprint.flow.flatMap((stage, index) => [
      `${index + 1}. ${stage.label}`,
      ...stage.nodes.map((node) => `   - ${node.name}: ${node.note}`),
    ]),
    ``,
    `Database tables:`,
    ...blueprint.tables.flatMap((table) => [`-- ${table.name}: ${table.purpose}`, table.sql, ``]),
    `REST endpoints:`,
    ...blueprint.endpoints.map((endpoint) => `- ${endpoint.method} ${endpoint.path} — ${endpoint.desc}`),
  ];
  return lines.join("\n");
}

export type InterviewLogEntry = {
  prompt: string;
  answer: string;
  grade: Grade;
};

export function buildReport(input: {
  architecture: Blueprint | null;
  resume: { role: RoleId; source: string; audit: ResumeAudit } | null;
  history: SavedItem[];
  interview: { domain: string; entries: InterviewLogEntry[] } | null;
}): string {
  const parts = [
    `DEVFORGE AI — REPORT`,
    `Built by Hassan Shahzada • Powered by Grok`,
    `Generated locally in the browser. Nothing in this file was uploaded.`,
    ``,
  ];
  if (input.architecture) {
    parts.push(blueprintText(input.architecture), ``, `${"=".repeat(72)}`, ``);
  }
  if (input.resume) {
    parts.push(auditPlainText(input.resume.role, input.resume.source, input.resume.audit), ``, `${"=".repeat(72)}`, ``);
  }
  if (input.interview && input.interview.entries.length > 0) {
    parts.push(`MOCK INTERVIEW`, `Domain: ${input.interview.domain}`, ``);
    input.interview.entries.forEach((entry, index) => {
      parts.push(
        `Q${index + 1}. ${entry.prompt}`,
        `Score: ${entry.grade.score}/10`,
        `Feedback: ${entry.grade.feedback}`,
        `Your answer: ${entry.answer}`,
        ``,
      );
    });
    parts.push(`${"=".repeat(72)}`, ``);
  }
  parts.push(`SAVED WORKSPACE (${input.history.length})`, ``);
  if (input.history.length === 0) {
    parts.push(`Nothing saved yet.`);
  }
  input.history.forEach((item, index) => {
    parts.push(`--- ${index + 1}. ${item.kind} · ${item.createdAt} ---`);
    if (item.kind === "architecture") parts.push(blueprintText(item.blueprint));
    else parts.push(auditPlainText(item.role, item.source, item.audit));
    parts.push(``);
  });
  return parts.join("\n");
}

export function blueprintFile(blueprint: Blueprint): string {
  return [`DEVFORGE AI`, `Built by Hassan Shahzada • Powered by Grok`, ``, blueprintText(blueprint)].join("\n");
}
