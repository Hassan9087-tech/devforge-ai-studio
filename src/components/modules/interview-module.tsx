import { useState } from "react";
import { DOMAINS, domainById, gradeAnswer, type DomainId, type Grade } from "@/lib/interview";
import { useStudio } from "@/lib/studio";
import { Button } from "@/components/ui/button";
import { Label, TextArea } from "@/components/ui/field";

type Result = { answer: string; grade: Grade };

export function InterviewModule() {
  const { setInterview } = useStudio();
  const [domainId, setDomainId] = useState<DomainId>("dsa");
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState("");
  const [results, setResults] = useState<Record<number, Result>>({});
  const [done, setDone] = useState(false);

  const domain = domainById(domainId);
  const question = domain.questions[index];
  const current = results[index];

  function publish(nextResults: Record<number, Result>, activeDomain = domain) {
    const entries = activeDomain.questions.flatMap((item, itemIndex) => {
      const row = nextResults[itemIndex];
      if (!row) return [];
      return [{ prompt: item.prompt, answer: row.answer, grade: row.grade }];
    });
    setInterview(entries.length ? { domain: activeDomain.label, entries } : null);
  }

  function begin(id: DomainId, withSample: boolean) {
    const nextDomain = domainById(id);
    setDomainId(id);
    setStarted(true);
    setDone(false);
    setIndex(0);
    if (withSample) {
      const sampleQuestion = nextDomain.questions[0];
      if (!sampleQuestion) return;
      const grade = gradeAnswer(sampleQuestion, sampleQuestion.sample);
      const next = { 0: { answer: sampleQuestion.sample, grade } };
      setDraft(sampleQuestion.sample);
      setResults(next);
      publish(next, nextDomain);
      return;
    }
    setDraft("");
    setResults({});
    setInterview(null);
  }

  function submit() {
    if (!question) return;
    const grade = gradeAnswer(question, draft);
    const next = { ...results, [index]: { answer: draft, grade } };
    setResults(next);
    publish(next);
  }

  function go(nextIndex: number) {
    setIndex(nextIndex);
    setDraft(results[nextIndex]?.answer ?? "");
  }

  if (!started || !question) {
    return (
      <div className="flex flex-col gap-4">
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-lg font-medium tracking-tight">Choose a domain</h2>
          <p className="mt-1 text-sm text-muted">
            Four questions each. Answers are scored in the browser against the concepts a strong reply usually names.
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {DOMAINS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={domainId === item.id}
                onClick={() => setDomainId(item.id)}
                className={`min-h-11 rounded-md border px-3 py-3 text-left ${
                  domainId === item.id ? "border-fg bg-elevated" : "border-border"
                }`}
              >
                <span className="block text-sm font-medium text-fg">{item.label}</span>
                <span className="mt-1 block text-sm text-muted">{item.blurb}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => begin(domainId, false)}>Start Interview</Button>
            <Button variant="secondary" onClick={() => begin(domainId, true)}>
              Score a sample answer
            </Button>
          </div>
        </section>
      </div>
    );
  }

  if (done) {
    const graded = Object.values(results);
    const average =
      graded.length === 0 ? 0 : Math.round((graded.reduce((sum, row) => sum + row.grade.score, 0) / graded.length) * 10) / 10;
    return (
      <section className="rounded-xl border border-border bg-surface p-4">
        <p className="font-mono text-xs text-subtle">{domain.label}</p>
        <h2 className="mt-1 text-lg font-medium tracking-tight">Session complete</h2>
        <p className="mt-3 font-mono text-4xl tabular-nums text-fg">{average}</p>
        <p className="text-sm text-subtle">Average of {graded.length} scored {graded.length === 1 ? "answer" : "answers"} out of 10.</p>
        <ul className="mt-4 flex flex-col gap-2">
          {domain.questions.map((item, itemIndex) => {
            const row = results[itemIndex];
            return (
              <li key={item.id} className="flex items-baseline justify-between gap-3 rounded-md border border-border px-3 py-3">
                <span className="text-sm text-fg">{item.prompt}</span>
                <span className="shrink-0 font-mono text-sm tabular-nums text-muted">
                  {row ? `${row.grade.score}/10` : "Skipped"}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="mt-4">
          <Button
            variant="secondary"
            onClick={() => {
              setStarted(false);
              setDone(false);
              setResults({});
              setDraft("");
            }}
          >
            New interview
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-mono text-xs text-subtle">
            {domain.label} · {index + 1} / {domain.questions.length}
          </p>
          <button
            type="button"
            className="min-h-11 text-sm text-muted"
            onClick={() => {
              setStarted(false);
              setDone(false);
            }}
          >
            End session
          </button>
        </div>
        <h2 className="mt-2 text-lg font-medium tracking-tight text-fg">{question.prompt}</h2>
        <div className="mt-4">
          <Label htmlFor="answer">Your answer</Label>
          <TextArea
            id="answer"
            className="mt-2 min-h-40"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Talk through the approach, the cost, and one edge case."
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={submit}>{current ? "Rescore" : "Submit answer"}</Button>
          <Button
            variant="secondary"
            onClick={() => {
              setDraft(question.sample);
            }}
          >
            Insert sample answer
          </Button>
          {index < domain.questions.length - 1 ? (
            <Button variant="ghost" onClick={() => go(index + 1)}>
              Next question
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setDone(true)}>
              Finish
            </Button>
          )}
          {index > 0 ? (
            <Button variant="ghost" onClick={() => go(index - 1)}>
              Previous
            </Button>
          ) : null}
        </div>
      </section>

      {current ? (
        <section className="motion-rise rounded-xl border border-border bg-surface p-4">
          <p className="font-mono text-xs text-subtle">Score</p>
          <p className="mt-1 font-mono text-4xl tabular-nums text-fg">
            {current.grade.score}
            <span className="text-base text-subtle"> / 10</span>
          </p>
          <p className="mt-3 text-sm text-fg">{current.grade.feedback}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-subtle">Covered</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {current.grade.covered.length === 0 ? <li className="text-sm text-muted">Nothing matched yet.</li> : null}
                {current.grade.covered.map((label) => (
                  <li key={label} className="rounded-full border border-border bg-elevated px-3 py-1 text-xs text-fg">
                    {label}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-xs text-subtle">Missing</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {current.grade.missed.length === 0 ? <li className="text-sm text-muted">None.</li> : null}
                {current.grade.missed.map((label) => (
                  <li key={label} className="rounded-full border border-border px-3 py-1 text-xs text-muted">
                    {label}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div className="rounded-md border border-border bg-inset p-3">
              <p className="text-xs text-subtle">Your answer</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-fg">{current.answer}</p>
            </div>
            <div className="rounded-md border border-border bg-inset p-3">
              <p className="text-xs text-subtle">Model answer</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{question.model}</p>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
