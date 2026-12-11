export type DomainId = "dsa" | "oop" | "db" | "web";

export type RubricPoint = {
  label: string;
  test: RegExp;
};

export type Question = {
  id: string;
  prompt: string;
  model: string;
  sample: string;
  rubric: RubricPoint[];
};

export type Domain = {
  id: DomainId;
  label: string;
  blurb: string;
  questions: Question[];
};

export type Grade = {
  score: number;
  covered: string[];
  missed: string[];
  feedback: string;
};

const point = (label: string, test: RegExp): RubricPoint => ({ label, test });

export const DOMAINS: Domain[] = [
  {
    id: "dsa",
    label: "Data Structures & Algorithms",
    blurb: "Arrays, pointers, search, and graph traversal.",
    questions: [
      {
        id: "dsa-two-sum",
        prompt:
          "Return the indices of two numbers in an array that add up to a target. Explain the approach, the complexity, and an edge case.",
        sample:
          "I would scan the array once and store each value in a hash map. For each number I look up the complement, which is the target minus that number. That finishes in linear time, O(n), instead of a nested loop. An empty array returns no indices.",
        model:
          "Scan once and store each value in a hash map of value to index. For each number, look up the complement (target minus the number). If it is already in the map, return both indices. That is one pass: O(n) time and O(n) extra space. A nested loop is O(n^2). Handle duplicate values by checking the complement before storing the current index, so a number is not paired with itself. An empty array, or a missing pair, returns no indices. Negatives are fine because the map keys are the numbers.",
        rubric: [
          point("Hash map", /\b(hash\s*map|hashmap|dictionary)\b/i),
          point("Complement", /\bcomplement\b/i),
          point("Linear time O(n)", /o\s*\(\s*n\s*\)(?!\s*\^)|\blinear\b/i),
          point("Duplicate values", /\bduplicate\b/i),
          point("Empty or missing pair", /\b(empty|no indices|missing pair|not found)\b/i),
        ],
      },
      {
        id: "dsa-cycle",
        prompt:
          "Detect whether a linked list has a cycle. Give the time and space cost, and say how you would find where the cycle starts.",
        sample:
          "Use two pointers, a tortoise and a hare. If the fast pointer hits null, there is no cycle. If they meet, a cycle exists. Extra space is constant, O(1), unlike storing every node.",
        model:
          "Use Floyd: a tortoise pointer and a hare pointer. If the hare reaches null, there is no cycle. If they meet, a cycle exists. Time is linear, O(n). Space is constant, O(1), which beats a hash set of seen nodes. To find the cycle start, move one pointer back to the head and advance both one step; they meet at the entrance. An empty list is not a cycle.",
        rubric: [
          point("Tortoise and hare", /\b(tortoise|hare|floyd)\b/i),
          point("Constant space", /\bo\s*\(\s*1\s*\)|\bconstant\b/i),
          point("Linear time", /\bo\s*\(\s*n\s*\)(?!\s*\^)|\blinear\b/i),
          point("Null ends the list", /\bnull\b/i),
          point("Cycle start", /\b(cycle start|entrance)\b/i),
        ],
      },
      {
        id: "dsa-binary",
        prompt: "Binary search a sorted array. Why do the bounds usually go wrong, and what do you return if the target is missing?",
        sample:
          "The array has to be sorted. I pick a midpoint and drop half the range, which is logarithmic, O(log n). If the value is missing I return not found.",
        model:
          "Binary search requires a sorted array. Keep inclusive low and high bounds. The midpoint is low + floor((high - low) / 2) so the index cannot overflow. If the midpoint is the target, return it. If the target is greater, low becomes mid + 1, otherwise high becomes mid - 1. When low passes high the target is not found; return the insertion point or a sentinel. Time is O(log n) and extra space is O(1). Bugs come from mixing inclusive and exclusive bounds.",
        rubric: [
          point("Sorted input", /\bsorted\b/i),
          point("Midpoint", /\bmid(point)?\b/i),
          point("Logarithmic", /\bo\s*\(\s*log\s*n\s*\)|\blogarithmic\b/i),
          point("Inclusive bounds", /\binclusive\b/i),
          point("Not found", /\b(not found|missing|insertion)\b/i),
        ],
      },
      {
        id: "dsa-bfs",
        prompt:
          "When would you choose BFS over DFS on an unweighted graph? Name the data structures and what each one guarantees.",
        sample:
          "BFS uses a queue and on an unweighted graph it finds the shortest path in edges. DFS uses a stack or recursion and does not promise the shortest path. Both need a visited set.",
        model:
          "On an unweighted graph, BFS finds the shortest path in edges because a queue expands one level at a time. DFS uses a stack or recursion and is a better fit for exhausting a branch, but it does not guarantee the shortest path. Both mark a visited set so they do not loop. If edges had weights, neither plain walk is enough.",
        rubric: [
          point("Queue", /\bqueue\b/i),
          point("Stack or recursion", /\b(stack|recursion)\b/i),
          point("Shortest path", /\bshortest path\b/i),
          point("Unweighted", /\bunweighted\b/i),
          point("Visited set", /\bvisited\b/i),
        ],
      },
    ],
  },
  {
    id: "oop",
    label: "OOP & System Design",
    blurb: "URL shortener, SOLID, rate limits, composition.",
    questions: [
      {
        id: "oop-url",
        prompt: "Design a URL shortener. Cover key generation, the read path, and one thing you would cache.",
        sample:
          "Generate a short key and store it next to the long URL. The read path is a redirect. I would cache hot keys in Redis because the service is read-heavy. I would retry if there is a collision.",
        model:
          "Accept a long URL and store it under a short key. Generate the key with base62 of a unique id, and retry on a collision if you instead take a hash prefix. The read path is a redirect: look up the key and return it. The service is read-heavy, so cache hot keys in Redis in front of the database. Writes stay rare. Rate-limit key creation so the table is not filled with junk.",
        rubric: [
          point("Base62 or hash key", /\b(base62|hash)\b/i),
          point("Redirect", /\bredirect\b/i),
          point("Cache", /\b(cache|redis)\b/i),
          point("Collision", /\bcollision\b/i),
          point("Read-heavy", /\bread-heavy\b/i),
        ],
      },
      {
        id: "oop-solid",
        prompt:
          "Explain Single Responsibility and Dependency Inversion with one code-level example each. Definitions alone are not enough.",
        sample:
          "Single responsibility means a class has one reason to change. A InvoiceMailer that also calculates tax will change for two reasons, so I would split them. I did not get to the second principle.",
        model:
          "Single responsibility: a class should have one reason to change. An InvoiceMailer that also computes tax changes when mail transport changes and when tax rules change, so split a TaxCalculator from the mailer. Dependency inversion: a high-level module should depend on an abstraction. Checkout should take a PaymentGateway interface, not construct StripeClient itself, so a test can pass a fake and you can swap providers without editing checkout.",
        rubric: [
          point("Single responsibility", /\bsingle responsibility\b/i),
          point("One reason to change", /\breason to change\b/i),
          point("Dependency inversion", /\bdependency inversion\b/i),
          point("Interface or abstraction", /\b(interface|abstraction)\b/i),
          point("Example you could code", /\b(class|mailer|checkout|stripe|tax)\b/i),
        ],
      },
      {
        id: "oop-rate",
        prompt: "Design a rate limiter for a public API. What algorithm, where does the counter live, and what status do you return?",
        sample:
          "I would use a token bucket so a client can burst a little, then steady out. Store the counters in Redis so several API servers agree. When the bucket is empty, return 429.",
        model:
          "Use a token bucket: tokens refill over time, and a request spends one, which allows a short burst. Store the bucket in Redis so every app server shares the limit; an in-memory counter drifts. A sliding window is the alternative if you need a hard cap with no burst. When the bucket is empty, return 429 and a Retry-After header. Key the bucket by API key, not only by IP.",
        rubric: [
          point("Token bucket", /\btoken bucket\b/i),
          point("Redis or shared store", /\bredis\b/i),
          point("429", /\b429\b/),
          point("Burst", /\bburst\b/i),
          point("Sliding window alternative", /\bsliding window\b/i),
        ],
      },
      {
        id: "oop-composition",
        prompt: "When do you prefer composition over inheritance? Give an example of each going wrong or going right.",
        sample:
          "I prefer composition. A Player has-a Weapon instead of a deep subclass for every weapon. Inheritance gets fragile when a base class change breaks every child.",
        model:
          "Prefer composition when behavior is a part the object has, not a species it is. A Player that has-a Weapon can swap weapons without a subclass per pair. Inheritance is a poor fit when a base class change breaks children — the fragile base class problem. Inheritance still fits a small, stable type that truly is-a, such as a sealed result type. Depend on a small interface either way so tests can substitute a fake.",
        rubric: [
          point("Composition", /\bcomposition\b/i),
          point("Inheritance", /\binheritance\b/i),
          point("Has-a", /\bhas-a\b/i),
          point("Fragile base", /\bfragile\b/i),
          point("Interface", /\binterface\b/i),
        ],
      },
    ],
  },
  {
    id: "db",
    label: "Databases & SQL",
    blurb: "Indexes, window functions, isolation, normal forms.",
    questions: [
      {
        id: "db-index",
        prompt: "When does a B-tree index help a query, and when does it make the table slower?",
        sample:
          "A B-tree helps when the filter is selective, like a primary key lookup. It can slow writes because every insert updates the index. A covering index can answer the query without the table.",
        model:
          "A B-tree helps an equality or range filter that is selective — high cardinality, a small fraction of rows. It does not help a query that reads most of the table; a sequential scan is cheaper. Every index slows writes because inserts and updates maintain it. A covering index that includes the selected columns can avoid a second lookup. Low selectivity, such as a boolean flag, is a weak key.",
        rubric: [
          point("B-tree", /\bb-?tree\b/i),
          point("Selectivity", /\b(selective|selectivity|cardinality)\b/i),
          point("Writes get slower", /\bwrites?\b/i),
          point("Covering index", /\bcovering\b/i),
          point("Sequential scan", /\bsequential\b/i),
        ],
      },
      {
        id: "db-sql",
        prompt:
          "Write SQL for the top 3 products by revenue in each category. Tables: products(id, name, category_id), categories(id, name), order_items(product_id, quantity, unit_price).",
        sample:
          "I would join products to order_items and group by product, summing quantity times unit_price as revenue. I am less sure how to keep only three per category.",
        model:
          "Join products to order_items and to categories. Group by category and product, and sum(quantity * unit_price) as revenue. Then use a window: row_number() over (partition by category_id order by revenue desc). Keep rows where the rank is <= 3.\n\nSELECT * FROM (\n  SELECT c.name AS category, p.name AS product,\n         sum(oi.quantity * oi.unit_price) AS revenue,\n         row_number() OVER (PARTITION BY c.id ORDER BY sum(oi.quantity * oi.unit_price) DESC) AS rank\n  FROM products p\n  JOIN order_items oi ON oi.product_id = p.id\n  JOIN categories c ON c.id = p.category_id\n  GROUP BY c.id, c.name, p.id, p.name\n) ranked\nWHERE rank <= 3;",
        rubric: [
          point("JOIN", /\bjoin\b/i),
          point("GROUP BY", /\bgroup by\b/i),
          point("SUM of revenue", /\bsum(?:ming|s)?\b/i),
          point("Window or rank", /\b(row_number|partition|rank)\b/i),
          point("Category", /\bcategory\b/i),
        ],
      },
      {
        id: "db-isolation",
        prompt: "Two requests read a balance and both write a new total. What is that bug called, and how do you stop it?",
        sample:
          "That is a lost update. Both transactions read the same balance. I would lock the row with SELECT FOR UPDATE inside a transaction so the second one waits.",
        model:
          "That is a lost update. Both transactions read version N and write N+delta, and one write disappears. Stop it with a transaction that takes a row lock: SELECT … FOR UPDATE, then update, then commit. Repeatable read alone does not always block this pattern unless the write conflicts. Optimistic locking with a version column is the alternative: the second update matches zero rows and retries.",
        rubric: [
          point("Lost update", /\blost update\b/i),
          point("Transaction", /\btransaction\b/i),
          point("Row lock", /\b(for update|row lock|lock the row)\b/i),
          point("Commit", /\bcommit\b/i),
          point("Version or retry", /\b(version|retries|retry)\b/i),
        ],
      },
      {
        id: "db-normal",
        prompt: "When would you denormalize a schema that is already in third normal form?",
        sample:
          "Third normal form avoids duplicate facts and update anomalies. I would denormalize a feed if the join is too slow on the read path and I can tolerate a stale copy.",
        model:
          "Third normal form keeps each fact in one place so an update cannot miss a copy (an update anomaly). Denormalize when a hot read path joins too many tables and you have measured it. A feed inbox or a cached total is a copy you rebuild. You pay on the write path to keep the copy honest. Do not denormalize to avoid a join you have not timed.",
        rubric: [
          point("Third normal form", /\b(third normal|3nf)\b/i),
          point("Anomaly", /\banomal/i),
          point("Denormalize", /\bdenormal/i),
          point("Join cost", /\bjoin\b/i),
          point("Write path cost", /\bwrite\b/i),
        ],
      },
    ],
  },
  {
    id: "web",
    label: "Web Engineering",
    blurb: "Rendering, API style, sessions, XSS and CSRF.",
    questions: [
      {
        id: "web-crp",
        prompt: "Walk through what the browser does before a page can paint. Where do CSS and JavaScript get in the way?",
        sample:
          "The browser builds the DOM from HTML and reads CSS before it can paint. A script in the head is render-blocking and delays the first paint. I would measure LCP.",
        model:
          "The browser parses HTML into the DOM and CSS into the CSSOM. It combines them into a render tree, lays it out, and paints. CSS in the head is render-blocking on purpose, because a paint without it is wrong. A classic script without defer or async is also render-blocking: the parser stops. Large images and late fonts move LCP. Ship less blocking CSS and defer the rest of the JavaScript.",
        rubric: [
          point("DOM", /\bdom\b/i),
          point("CSSOM", /\bcssom\b/i),
          point("Render-blocking", /\brender-blocking\b/i),
          point("JavaScript", /\bjavascript\b|\bscript\b/i),
          point("Paint or LCP", /\b(paint|lcp)\b/i),
        ],
      },
      {
        id: "web-api",
        prompt: "For a dashboard the web client owns, when would you pick REST, and when GraphQL? Mention one failure mode of each.",
        sample:
          "REST is easier to cache at the URL. GraphQL avoids over-fetching when a screen wants a custom shape, but the schema is a contract you must version carefully. I would watch for N+1 queries on the GraphQL side.",
        model:
          "Pick REST when resources map cleanly to URLs and you want HTTP cache on GET. The failure mode is over-fetching or a pile of round trips for one screen. Pick GraphQL when each screen wants a different shape and you will invest in the schema. The failure mode is N+1 resolver queries unless you batch them, and HTTP caching is harder because most traffic is one POST. Version REST with the URL. Evolve a GraphQL schema by adding fields and deprecating old ones.",
        rubric: [
          point("Over-fetching", /\bover-?fetch/i),
          point("Cache", /\bcache\b/i),
          point("Schema", /\bschema\b/i),
          point("N+1", /\bn\s*\+\s*1\b/i),
          point("Versioning", /\bversion/i),
        ],
      },
      {
        id: "web-auth",
        prompt: "Compare a session cookie with a JWT in localStorage for a first-party web app. How do you revoke each, and what is the CSRF story?",
        sample:
          "I would use an httpOnly cookie for a session. A JWT in localStorage is stealable by XSS, and revocation means a blocklist. Cookie sessions need a CSRF token.",
        model:
          "For a first-party app, prefer a server session in an httpOnly, Secure, SameSite cookie. JavaScript cannot read it, so an XSS payload does not walk away with a bearer token. A JWT in localStorage is readable by any script on the page. Revocation of a session is deleting the server row. A stateless JWT stays valid until it expires unless you add a blocklist, which gives up the stateless claim. Cookie sessions need CSRF defense: SameSite plus a CSRF token on unsafe requests.",
        rubric: [
          point("HttpOnly cookie", /\bhttponly\b/i),
          point("JWT", /\bjwt\b/i),
          point("Revocation", /\brevocation\b|\bblocklist\b/i),
          point("CSRF", /\bcsrf\b/i),
          point("Stateless token", /\bstateless\b/i),
        ],
      },
      {
        id: "web-xss",
        prompt: "A React app renders a comment, and a form posts state-changing requests with a cookie session. What do you do about XSS and CSRF?",
        sample:
          "Do not pass comment HTML into innerHTML. Escape text. For CSRF, use a SameSite cookie and a CSRF token on POST.",
        model:
          "Treat comment text as text. Do not assign it to innerHTML or dangerouslySetInnerHTML. Escape or encode anything you must place in HTML. A content security policy reduces the damage of an injected script. For CSRF, set the session cookie SameSite and require a CSRF token on POST, PATCH, and DELETE. Check the origin on those requests. XSS and CSRF stack: if an attacker can run script, they can read a token in the page, so stopping script injection comes first.",
        rubric: [
          point("Escape or encode", /\b(escape|encode)\b/i),
          point("innerHTML", /\binnerhtml\b/i),
          point("Content Security Policy", /\b(content security policy|csp)\b/i),
          point("CSRF token", /\bcsrf\b/i),
          point("SameSite", /\bsamesite\b/i),
        ],
      },
    ],
  },
];

export function domainById(id: DomainId): Domain {
  const found = DOMAINS.find((domain) => domain.id === id);
  if (!found) return DOMAINS[0]!;
  return found;
}

export function gradeAnswer(question: Question, answer: string): Grade {
  const trimmed = answer.trim();
  const covered: string[] = [];
  const missed: string[] = [];
  if (trimmed.length > 0) {
    for (const item of question.rubric) {
      if (item.test.test(trimmed)) covered.push(item.label);
      else missed.push(item.label);
    }
  } else {
    missed.push(...question.rubric.map((item) => item.label));
  }
  let score = question.rubric.length === 0 ? 0 : Math.round((covered.length / question.rubric.length) * 10);
  if (trimmed.length < 40) score = Math.min(score, 2);
  let feedback: string;
  if (trimmed.length < 40) {
    feedback = "Too short to score properly. State the approach, the cost, and one edge case.";
  } else if (score >= 8) {
    feedback = missed.length
      ? `Strong. You covered ${covered.join(", ")}. A follow-up would press on ${missed.join(", ")}.`
      : "Strong. You hit the points a screen usually wants. Be ready for a follow-up that changes a constraint.";
  } else if (score >= 5) {
    feedback = `Partial. You covered ${covered.join(", ") || "a start"}. Add ${missed.join(", ")}, and say why that choice beats the obvious one.`;
  } else {
    feedback = `Thin. Lead with the mechanism, then the cost, then an edge case. Still missing: ${missed.join(", ")}.`;
  }
  return { score, covered, missed, feedback };
}
