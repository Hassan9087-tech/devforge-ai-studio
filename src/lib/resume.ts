export const ROLES = ["Software Engineer", "AI/ML Intern", "Full-Stack Developer"] as const;
export type RoleId = (typeof ROLES)[number];

export type Keyword = { label: string; test: RegExp };

export type BulletRewrite = {
  original: string;
  rewrite: string;
  alreadyStrong: boolean;
};

export type ScoreRow = { label: string; points: number; max: number };

export type ResumeAudit = {
  score: number;
  label: string;
  breakdown: ScoreRow[];
  missing: string[];
  found: string[];
  summaryRewrite: string;
  bullets: BulletRewrite[];
  note: string;
};

const BANKS: Record<RoleId, Keyword[]> = {
  "Software Engineer": [
    { label: "TypeScript", test: /\btypescript\b/i },
    { label: "React", test: /\breact\b/i },
    { label: "Node", test: /\bnode(?:\.?js)?\b/i },
    { label: "PostgreSQL", test: /\bpostgres(?:ql)?\b/i },
    { label: "AWS", test: /\baws\b/i },
    { label: "Docker", test: /\bdocker\b/i },
    { label: "CI/CD", test: /\bci\s*\/\s*cd\b/i },
    { label: "Testing", test: /\btests?\b|\btesting\b/i },
    { label: "REST", test: /\brest\b/i },
    { label: "System design", test: /\bsystem design\b/i },
    { label: "Git", test: /\bgit\b/i },
    { label: "API", test: /\bapis?\b/i },
  ],
  "AI/ML Intern": [
    { label: "Python", test: /\bpython\b/i },
    { label: "PyTorch", test: /\bpytorch\b/i },
    { label: "TensorFlow", test: /\btensorflow\b/i },
    { label: "pandas", test: /\bpandas\b/i },
    { label: "NumPy", test: /\bnumpy\b/i },
    { label: "SQL", test: /\bsql\b/i },
    { label: "Feature engineering", test: /\bfeature engineering\b/i },
    { label: "Model evaluation", test: /\bmodel evaluation\b/i },
    { label: "Jupyter", test: /\bjupyter\b/i },
    { label: "scikit-learn", test: /\bscikit-learn\b|\bsklearn\b/i },
    { label: "NLP", test: /\bnlp\b/i },
    { label: "Experiment tracking", test: /\bexperiment tracking\b/i },
  ],
  "Full-Stack Developer": [
    { label: "React", test: /\breact\b/i },
    { label: "TypeScript", test: /\btypescript\b/i },
    { label: "Node", test: /\bnode(?:\.?js)?\b/i },
    { label: "PostgreSQL", test: /\bpostgres(?:ql)?\b/i },
    { label: "REST", test: /\brest\b/i },
    { label: "GraphQL", test: /\bgraphql\b/i },
    { label: "CSS", test: /\bcss\b/i },
    { label: "Authentication", test: /\bauth(?:entication)?\b/i },
    { label: "Docker", test: /\bdocker\b/i },
    { label: "Testing", test: /\btests?\b|\btesting\b/i },
    { label: "Next.js", test: /\bnext(?:\.js)?\b/i },
    { label: "Accessibility", test: /\baccessibility\b|\ba11y\b/i },
  ],
};

const STRONG_START =
  /^(architected|automated|built|cut|designed|delivered|deployed|evaluated|implemented|improved|introduced|launched|led|measured|migrated|modeled|optimized|owned|raised|reduced|refactored|shipped|trained|tuned|wrote)\b/i;

export const SAMPLE_RESUMES: Record<RoleId, string> = {
  "Software Engineer": `Software engineer with two years shipping TypeScript services and React interfaces. Comfortable with Git, REST APIs, PostgreSQL, Docker, AWS, and automated testing. Seeking a product engineering role.

- Built a React and TypeScript ordering flow for a campus food app used by 1,200 students
- Designed Node REST endpoints for checkout and cut p95 latency from 480ms to 190ms
- Tuned PostgreSQL queries and added indexes that dropped a slow report from 6s to 400ms
- Wrote integration tests around the payments API and caught 3 regressions before release
- Responsible for the login feature`,
  "AI/ML Intern": `Student engineer aiming at an AI/ML internship. Daily tools are Python, pandas, NumPy, scikit-learn, Jupyter, and SQL, plus experiment tracking for coursework models.

- Trained a scikit-learn classifier on 18,000 rows and raised holdout accuracy from 71% to 86% using model evaluation against a majority-class baseline
- Built pandas feature engineering for a churn table and cut training time by 30%
- Evaluated models in Jupyter and kept experiment tracking notes for 12 runs
- Wrote SQL joins over event tables to build a labeling set of 5,000 users
- Helped the team with a pytorch notebook`,
  "Full-Stack Developer": `Full-stack developer shipping React and TypeScript on Next.js, with Node REST APIs, PostgreSQL, CSS, Docker, and automated testing. I own authentication on the products I join.

- Built a Next.js and TypeScript dashboard used weekly by 800 operators
- Designed Node REST endpoints and cut checkout p95 from 520ms to 210ms
- Tuned PostgreSQL queries behind the billing page and dropped load time from 4s to 700ms
- Wrote integration tests for authentication and caught 2 session bugs before release
- Responsible for making the CSS look nicer`,
};

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function clarityPoints(words: number): number {
  if (words >= 70 && words <= 260) return 15;
  if (words >= 45) return 12;
  if (words >= 25) return 8;
  return 4;
}

function scoreLabel(score: number): string {
  if (score >= 80) return "Strong";
  if (score >= 60) return "Developing";
  return "At risk";
}

function splitResume(source: string): { summary: string; bullets: string[] } {
  const lines = source
    .split(/\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const bullets: string[] = [];
  const prose: string[] = [];
  for (const line of lines) {
    if (/^([-*•]|\d+[.)])\s+/.test(line)) bullets.push(line.replace(/^([-*•]|\d+[.)])\s+/, "").trim());
    else prose.push(line);
  }
  if (bullets.length === 0 && prose.length > 0) {
    const sentences = prose
      .join(" ")
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (sentences.length >= 2) {
      return { summary: sentences[0] ?? "", bullets: sentences.slice(1) };
    }
  }
  return { summary: prose.join(" "), bullets };
}

function figures(text: string): string[] {
  return text.match(/\d[\d,]*(?:\.\d+)?%?|\d+\s?ms|\d+\s?s\b/gi) ?? [];
}

function clip(text: string, max: number): string {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

function objectPhrase(text: string): string {
  return text
    .replace(
      /^(worked on|helped( the team)? with|responsible for|was responsible for|did|made|assisted with|participated in|handled|fixed|built|designed|wrote|tuned|trained|implemented|developed|created|owned)\s+/i,
      "",
    )
    .replace(/[.]+$/, "")
    .trim();
}

function resultClause(nums: string[]): string {
  if (nums.length > 0) {
    return `Result: keep the figures you already earned (${nums.join(", ")}).`;
  }
  return "Result: replace the bracket with a real number from analytics or your tracker before you submit — do not invent one.";
}

function rewriteBullet(text: string): string {
  const lower = text.toLowerCase();
  const nums = figures(text);
  const phrase = clip(objectPhrase(text) || text, 110);
  const result = resultClause(nums);

  if (/login|sign-?in|password|auth/.test(lower)) {
    return `Owned authentication (Situation: accounts had to exist before launch. Task: ship sign-in). Action: hashed passwords, rotating server sessions, and a rate limit on the login route for ${phrase}. ${result === resultClause([]) ? "Result: cite [accounts created] and [failed-login rate]. Do not invent them." : result}`;
  }
  if (/faster|performance|latency|slow|speed|p95|load time/.test(lower)) {
    return `Cut latency on ${phrase}. Situation: the path was slow enough that users noticed. Task: own the measurement and the fix. Action: profiled the critical path, then removed the dominant query or render cost. ${result}`;
  }
  if (/database|postgres|sql|index|query|bug/.test(lower)) {
    return `Improved the data path for ${phrase}. Situation: correctness or speed was failing in production shape data. Task: reproduce it, then fix it safely. Action: used a transaction, an index or a corrective query, and a regression check. ${result}`;
  }
  if (/\btests?\b|testing/.test(lower)) {
    return `Added automated coverage around ${phrase}. Situation: regressions were reaching review. Task: lock the behavior down. Action: wrote integration tests for the success path and one failure path. ${result}`;
  }
  if (/api|backend|endpoint|server/.test(lower)) {
    return `Designed the API for ${phrase}. Situation: the client needed a stable contract. Task: own the endpoints. Action: specified requests, validation, and error shapes, and kept the handler idempotent where retries happen. ${result}`;
  }
  if (/react|frontend|ui|website|page|css|next/.test(lower)) {
    return `Shipped the interface for ${phrase}. Situation: the flow lived in the browser. Task: own the screens. Action: built them as typed components with loading and error states, not a single page of ad-hoc markup. ${result}`;
  }
  if (/pytorch|tensorflow|pandas|numpy|model|machine learning|scikit|jupyter|nlp|train/.test(lower)) {
    return `Trained and checked a model for ${phrase}. Situation: a baseline was not good enough to trust. Task: improve it without leaking the test set. Action: fixed features, compared against a simple baseline, and wrote down the run. ${result}`;
  }
  if (STRONG_START.test(text) && nums.length > 0) {
    return `Shipped ${phrase}. Situation: the work had a user and a constraint. Task: own the outcome, not only the ticket. Action: did the implementation described above and verified it. ${result}`;
  }
  return `Led ${phrase}. Situation: it was unspecified busywork until someone owned it. Task: make the scope and the result obvious. Action: wrote down the constraint, implemented the change, and checked it the way a teammate could rerun. ${result}`;
}

function rewriteSummary(summary: string, role: RoleId, found: string[]): string {
  const tools = found.slice(0, 6).join(", ");
  const toolsLine = tools ? `Tools named in the original: ${tools}.` : "Name the tools you have actually used.";
  const background = summary ? `Background as written: ${clip(summary, 160)}` : "Add a one-line scope: years, kind of product, and the layer you own.";
  if (role === "AI/ML Intern") {
    return `AI/ML intern candidate. ${background} ${toolsLine} State the dataset size, the baseline, and the metric you moved. If a keyword is missing, add it only when the project is real.`;
  }
  if (role === "Full-Stack Developer") {
    return `Full-stack developer who ships UI and the API behind it. ${background} ${toolsLine} Mention authentication, data, and one measured outcome.`;
  }
  return `Software engineer who ships product code and can point at the result. ${background} ${toolsLine} Prefer one measured outcome over a list of responsibilities.`;
}

export function auditResume(source: string, role: RoleId): ResumeAudit {
  const text = source.trim();
  const bank = BANKS[role];
  const found = bank.filter((keyword) => keyword.test.test(text)).map((keyword) => keyword.label);
  const missing = bank.filter((keyword) => !keyword.test.test(text)).map((keyword) => keyword.label);
  const { summary, bullets } = splitResume(text);
  const units = bullets.length > 0 ? bullets : text ? [text] : [];
  const withNums = units.filter((unit) => figures(unit).length > 0).length;
  const strongCount = (bullets.length > 0 ? bullets : []).filter((bullet) => STRONG_START.test(bullet)).length;
  const keywordPoints = bank.length === 0 ? 0 : Math.round((found.length / bank.length) * 40);
  const metricPoints = units.length === 0 ? 0 : Math.round((withNums / units.length) * 25);
  const verbPoints = bullets.length === 0 ? 0 : Math.round((strongCount / bullets.length) * 20);
  const clarity = text ? clarityPoints(wordCount(text)) : 0;
  const score = Math.max(0, Math.min(100, keywordPoints + metricPoints + verbPoints + clarity));
  const rewritten = bullets.map((original) => ({
    original,
    rewrite: rewriteBullet(original),
    alreadyStrong: STRONG_START.test(original) && figures(original).length > 0,
  }));
  const needsPlaceholder = rewritten.some((item) => item.rewrite.includes("Do not invent"));
  return {
    score,
    label: scoreLabel(score),
    breakdown: [
      { label: "Keyword coverage", points: keywordPoints, max: 40 },
      { label: "Quantified results", points: metricPoints, max: 25 },
      { label: "Action verbs", points: verbPoints, max: 20 },
      { label: "Length and clarity", points: clarity, max: 15 },
    ],
    missing,
    found,
    summaryRewrite: rewriteSummary(summary, role, found),
    bullets: rewritten,
    note: needsPlaceholder
      ? "Brackets and “do not invent” marks are reminders. Keep only metrics you can defend in an interview."
      : "Figures below are copied from what you pasted. Cut any line you cannot explain.",
  };
}

export function auditPlainText(role: RoleId, source: string, audit: ResumeAudit): string {
  const lines = [
    `ATS RESUME AUDIT`,
    `Role: ${role}`,
    `Score: ${audit.score}/100 (${audit.label})`,
    ``,
    `Breakdown:`,
    ...audit.breakdown.map((row) => `- ${row.label}: ${row.points}/${row.max}`),
    ``,
    `Found keywords: ${audit.found.join(", ") || "none"}`,
    `Missing keywords (add only if true): ${audit.missing.join(", ") || "none"}`,
    ``,
    `Summary rewrite:`,
    audit.summaryRewrite,
    ``,
    `STAR bullets:`,
    ...audit.bullets.flatMap((bullet) => [`- Original: ${bullet.original}`, `  Rewrite: ${bullet.rewrite}`, ``]),
    audit.note,
    ``,
    `Original text:`,
    source.trim(),
  ];
  return lines.join("\n");
}
