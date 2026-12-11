export type Scale = "mvp" | "enterprise";

export type StackItem = { layer: string; choice: string; why: string };
export type FlowNode = { name: string; note: string };
export type FlowStage = { label: string; nodes: FlowNode[] };
export type TableDef = { name: string; purpose: string; sql: string };
export type Endpoint = {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  desc: string;
};

export type Blueprint = {
  idea: string;
  scale: Scale;
  domain: string;
  style: string;
  fit: string;
  summary: string;
  stack: StackItem[];
  flow: FlowStage[];
  tables: TableDef[];
  endpoints: Endpoint[];
};

export const EXAMPLE_CHIPS = ["Food Delivery App", "University LMS", "Clinic Booking"] as const;

function sql(input: string): string {
  const lines = input.replace(/^\n/, "").replace(/\n\s*$/, "").split("\n");
  const pads = lines.filter((line) => line.trim().length > 0).map((line) => line.match(/^ */)?.[0].length ?? 0);
  const pad = pads.length ? Math.min(...pads) : 0;
  return lines.map((line) => line.slice(pad)).join("\n");
}

function styleFor(scale: Scale): string {
  return scale === "mvp" ? "Modular monolith" : "Microservices";
}

type DomainId = "delivery" | "lms" | "health" | "commerce" | "fintech" | "social" | "saas";

function detect(idea: string): DomainId {
  if (/food|deliver|restaurant|courier|grocery/i.test(idea)) return "delivery";
  if (/university|lms|student|course|learning|classroom/i.test(idea)) return "lms";
  if (/clinic|hospital|patient|health|telemed|appointment/i.test(idea)) return "health";
  if (/shop|store|e-?commerce|retail|cart|inventory/i.test(idea)) return "commerce";
  if (/bank|fintech|wallet|ledger|trading|invoice|payment/i.test(idea)) return "fintech";
  if (/social|chat|feed|community|messaging|forum/i.test(idea)) return "social";
  return "saas";
}

export function buildBlueprint(idea: string, scale: Scale): Blueprint {
  const clean = idea.trim().replace(/\s+/g, " ") || "Untitled product";
  const domain = detect(clean);
  if (domain === "delivery") return delivery(clean, scale);
  if (domain === "lms") return lms(clean, scale);
  if (domain === "health") return health(clean, scale);
  if (domain === "commerce") return commerce(clean, scale);
  if (domain === "fintech") return fintech(clean, scale);
  if (domain === "social") return social(clean, scale);
  return saas(clean, scale);
}

function delivery(idea: string, scale: Scale): Blueprint {
  const enterprise = scale === "enterprise";
  const tables: TableDef[] = [
    {
      name: "users",
      purpose: "Customers, restaurant staff, couriers, and admins share one login.",
      sql: sql(`
        CREATE TABLE users (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          email       text NOT NULL,
          full_name   text NOT NULL,
          phone       text,
          role        text NOT NULL CHECK (role IN ('customer', 'restaurant', 'courier', 'admin')),
          created_at  timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT users_email_unique UNIQUE (email)
        );
      `),
    },
    {
      name: "restaurants",
      purpose: "Kitchens that can accept orders. Coordinates support nearby search.",
      sql: sql(`
        CREATE TABLE restaurants (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          owner_id    uuid NOT NULL REFERENCES users (id),
          name        text NOT NULL,
          slug        text NOT NULL UNIQUE,
          lat         double precision NOT NULL,
          lng         double precision NOT NULL,
          is_open     boolean NOT NULL DEFAULT false,
          created_at  timestamptz NOT NULL DEFAULT now()
        );

        CREATE INDEX restaurants_geo_idx ON restaurants (lat, lng);
      `),
    },
    {
      name: "menu_items",
      purpose: "Sellable items. Price is integer cents so money never uses float.",
      sql: sql(`
        CREATE TABLE menu_items (
          id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          restaurant_id  uuid NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
          name           text NOT NULL,
          description    text NOT NULL DEFAULT '',
          price_cents    integer NOT NULL CHECK (price_cents >= 0),
          available      boolean NOT NULL DEFAULT true
        );

        CREATE INDEX menu_items_restaurant_idx ON menu_items (restaurant_id);
      `),
    },
    {
      name: "orders",
      purpose: "The write model. Status is an explicit state machine, not a free string.",
      sql: sql(`
        CREATE TABLE orders (
          id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          customer_id      uuid NOT NULL REFERENCES users (id),
          restaurant_id    uuid NOT NULL REFERENCES restaurants (id),
          status           text NOT NULL CHECK (status IN (
                             'placed', 'accepted', 'preparing', 'picked_up', 'delivered', 'cancelled'
                           )),
          subtotal_cents   integer NOT NULL CHECK (subtotal_cents >= 0),
          fee_cents        integer NOT NULL DEFAULT 0,
          idempotency_key  text NOT NULL UNIQUE,
          placed_at        timestamptz NOT NULL DEFAULT now()
        );

        CREATE INDEX orders_customer_idx ON orders (customer_id, placed_at DESC);
        CREATE INDEX orders_restaurant_status_idx ON orders (restaurant_id, status);
      `),
    },
    {
      name: "order_items",
      purpose: "Line items freeze the price at purchase time.",
      sql: sql(`
        CREATE TABLE order_items (
          id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          order_id          uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
          menu_item_id      uuid NOT NULL REFERENCES menu_items (id),
          qty               integer NOT NULL CHECK (qty > 0),
          unit_price_cents  integer NOT NULL CHECK (unit_price_cents >= 0)
        );

        CREATE INDEX order_items_order_idx ON order_items (order_id);
      `),
    },
    {
      name: "payments",
      purpose: "One payment row per order. The provider reference is the Stripe id.",
      sql: sql(`
        CREATE TABLE payments (
          id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          order_id      uuid NOT NULL UNIQUE REFERENCES orders (id),
          provider      text NOT NULL,
          provider_ref  text NOT NULL,
          status        text NOT NULL CHECK (status IN ('requires_action', 'succeeded', 'failed', 'refunded')),
          amount_cents  integer NOT NULL CHECK (amount_cents >= 0),
          created_at    timestamptz NOT NULL DEFAULT now()
        );
      `),
    },
  ];

  if (enterprise) {
    tables.push(
      {
        name: "courier_locations",
        purpose: "Latest courier fix. History lives in Redis; this row is the durable snapshot.",
        sql: sql(`
          CREATE TABLE courier_locations (
            courier_id  uuid PRIMARY KEY REFERENCES users (id),
            lat         double precision NOT NULL,
            lng         double precision NOT NULL,
            heading     double precision,
            updated_at  timestamptz NOT NULL DEFAULT now()
          );
        `),
      },
      {
        name: "outbox",
        purpose: "Transactional outbox so order events publish only after the database commit.",
        sql: sql(`
          CREATE TABLE outbox (
            id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            topic         text NOT NULL,
            payload       jsonb NOT NULL,
            created_at    timestamptz NOT NULL DEFAULT now(),
            published_at  timestamptz
          );

          CREATE INDEX outbox_unpublished_idx ON outbox (id) WHERE published_at IS NULL;
        `),
      },
    );
  }

  const endpoints: Endpoint[] = [
    { method: "POST", path: "/v1/auth/register", desc: "Create a customer, restaurant, or courier account." },
    { method: "GET", path: "/v1/restaurants?lat=&lng=&radius=", desc: "List open kitchens near a coordinate." },
    { method: "GET", path: "/v1/restaurants/:id/menu", desc: "Menu items and current prices for one kitchen." },
    { method: "POST", path: "/v1/orders", desc: "Place an order. Require an Idempotency-Key header." },
    { method: "POST", path: "/v1/orders/:id/payment", desc: "Confirm the payment intent and mark the order paid." },
    { method: "GET", path: "/v1/orders/:id", desc: "Order status for the customer who placed it." },
  ];

  if (enterprise) {
    endpoints.push(
      { method: "POST", path: "/v1/orders/:id/accept", desc: "Restaurant accepts and sets a prep time." },
      { method: "POST", path: "/v1/courier/location", desc: "Courier ping. Write Redis first, snapshot the table on an interval." },
      { method: "GET", path: "/v1/dispatch/offers", desc: "Open offers for the signed-in courier." },
      { method: "POST", path: "/v1/orders/:id/refund", desc: "Partial or full refund through the payments service." },
    );
  }

  return {
    idea,
    scale,
    domain: "On-demand marketplace",
    style: styleFor(scale),
    fit: "Matched an on-demand marketplace because the idea mentions food, delivery, or restaurants.",
    summary: enterprise
      ? `${idea} should split the write path (place and pay) from the read path (browse, track, search). Payments stay synchronous and idempotent. Courier location is ephemeral. Notifications and search react to an order event, so a slow provider cannot block checkout.`
      : `${idea} should ship as a modular monolith. One Node service owns catalog, orders, and payments behind module boundaries, with Postgres as the source of truth and Redis only for the hot cart. Peel dispatch out first if courier tracking starts to dominate the deploy.`,
    stack: enterprise
      ? [
          { layer: "Clients", choice: "Next.js web + React Native", why: "Customers, couriers, and kitchens do not share one UI, but they can share types." },
          { layer: "Edge", choice: "API gateway + JWT", why: "Auth, rate limits, and routing sit in front of every service." },
          { layer: "Services", choice: "Node or Go: catalog, orders, payments, dispatch, notify", why: "Each has its own deploy cadence. Orders must not import payments internals." },
          { layer: "Bus", choice: "Kafka or NATS + transactional outbox", why: "order.placed fans out after commit. Consumers are idempotent." },
          { layer: "Data", choice: "PostgreSQL 16 + PostGIS, Redis", why: "Orders are relational. Nearby search wants a geo index. Presence is a cache." },
          { layer: "Search", choice: "OpenSearch", why: "Menu and restaurant text search should not scan the write database." },
          { layer: "Ops", choice: "Kubernetes, OpenTelemetry", why: "You need per-service latency, not one log file, once five teams ship." },
        ]
      : [
          { layer: "Client", choice: "Next.js (React)", why: "One web app for customers now. A courier client can wait until orders exist." },
          { layer: "API", choice: "Node.js modular monolith", why: "Catalog, orders, and payments are modules in one process with a shared transaction." },
          { layer: "Data", choice: "PostgreSQL 16", why: "Orders, money, and menus are relational and need constraints." },
          { layer: "Cache", choice: "Redis", why: "Cart contents and a short restaurant-open flag. Not the order of record." },
          { layer: "Payments", choice: "Stripe PaymentIntents", why: "Do not store card numbers. Keep the provider reference on the payment row." },
          { layer: "Maps", choice: "Mapbox or Google Directions", why: "Quote a delivery fee from distance. Cache the quote with the order." },
          { layer: "Files", choice: "S3-compatible storage", why: "Menu photos are objects, not bytea columns." },
        ],
    flow: enterprise
      ? [
          {
            label: "Clients",
            nodes: [
              { name: "Customer app", note: "Browse, cart, pay, track" },
              { name: "Restaurant console", note: "Accept and prep time" },
              { name: "Courier app", note: "Offers and live location" },
            ],
          },
          {
            label: "Edge",
            nodes: [
              { name: "API gateway", note: "Auth, rate limit, route" },
              { name: "Read BFF", note: "Aggregate menu + ETA" },
            ],
          },
          {
            label: "Services",
            nodes: [
              { name: "Catalog", note: "Menus, hours, search" },
              { name: "Orders", note: "State machine, idempotency" },
              { name: "Payments", note: "Charge and refund" },
              { name: "Dispatch", note: "Assign courier, ETA" },
              { name: "Notify", note: "Push and SMS, async" },
            ],
          },
          {
            label: "Data",
            nodes: [
              { name: "Postgres + PostGIS", note: "System of record" },
              { name: "Redis", note: "Cart and presence" },
              { name: "Event log", note: "Outbox to consumers" },
            ],
          },
        ]
      : [
          {
            label: "Clients",
            nodes: [
              { name: "Customer web", note: "Menu, cart, checkout" },
              { name: "Restaurant web", note: "Orders and availability" },
            ],
          },
          {
            label: "Edge",
            nodes: [{ name: "HTTPS API", note: "One Node deployment" }],
          },
          {
            label: "Modules",
            nodes: [
              { name: "Catalog", note: "Restaurants and menus" },
              { name: "Orders", note: "Place, status, totals" },
              { name: "Payments", note: "Stripe, idempotent" },
            ],
          },
          {
            label: "Data",
            nodes: [
              { name: "PostgreSQL", note: "Orders and money" },
              { name: "Redis", note: "Hot cart only" },
            ],
          },
        ],
    tables,
    endpoints,
  };
}

function lms(idea: string, scale: Scale): Blueprint {
  const enterprise = scale === "enterprise";
  const tables: TableDef[] = [
    {
      name: "users",
      purpose: "Students, instructors, and admins. Email is the login.",
      sql: sql(`
        CREATE TABLE users (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          email       text NOT NULL UNIQUE,
          full_name   text NOT NULL,
          role        text NOT NULL CHECK (role IN ('student', 'instructor', 'admin')),
          created_at  timestamptz NOT NULL DEFAULT now()
        );
      `),
    },
    {
      name: "courses",
      purpose: "A course offering for one term, owned by an instructor.",
      sql: sql(`
        CREATE TABLE courses (
          id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          code           text NOT NULL,
          title          text NOT NULL,
          term           text NOT NULL,
          instructor_id  uuid NOT NULL REFERENCES users (id),
          published      boolean NOT NULL DEFAULT false,
          UNIQUE (code, term)
        );
      `),
    },
    {
      name: "enrollments",
      purpose: "Who is in the course. The pair is the key so nobody enrolls twice.",
      sql: sql(`
        CREATE TABLE enrollments (
          user_id      uuid NOT NULL REFERENCES users (id),
          course_id    uuid NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
          enrolled_at  timestamptz NOT NULL DEFAULT now(),
          PRIMARY KEY (user_id, course_id)
        );
      `),
    },
    {
      name: "assignments",
      purpose: "Graded work inside a course, ordered for the syllabus.",
      sql: sql(`
        CREATE TABLE assignments (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          course_id   uuid NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
          title       text NOT NULL,
          due_at      timestamptz,
          points      integer NOT NULL CHECK (points > 0),
          position    integer NOT NULL
        );

        CREATE INDEX assignments_course_idx ON assignments (course_id, position);
      `),
    },
    {
      name: "submissions",
      purpose: "One current submission per student per assignment. Grade is nullable until marked.",
      sql: sql(`
        CREATE TABLE submissions (
          id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          assignment_id uuid NOT NULL REFERENCES assignments (id) ON DELETE CASCADE,
          student_id    uuid NOT NULL REFERENCES users (id),
          body          text NOT NULL,
          submitted_at  timestamptz NOT NULL DEFAULT now(),
          grade_points  integer CHECK (grade_points >= 0),
          feedback      text,
          UNIQUE (assignment_id, student_id)
        );
      `),
    },
  ];

  if (enterprise) {
    tables.push({
      name: "grade_audit",
      purpose: "Append-only history so a changed grade can be explained later.",
      sql: sql(`
        CREATE TABLE grade_audit (
          id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          submission_id   uuid NOT NULL REFERENCES submissions (id),
          grader_id       uuid NOT NULL REFERENCES users (id),
          previous_points integer,
          new_points      integer,
          note            text,
          created_at      timestamptz NOT NULL DEFAULT now()
        );
      `),
    });
  }

  const endpoints: Endpoint[] = [
    { method: "POST", path: "/v1/auth/register", desc: "Create a student or instructor." },
    { method: "GET", path: "/v1/courses?term=", desc: "Published courses for a term." },
    { method: "POST", path: "/v1/courses", desc: "Instructor creates a course shell." },
    { method: "POST", path: "/v1/courses/:id/enroll", desc: "Enroll the signed-in student if the course is published." },
    { method: "GET", path: "/v1/courses/:id/assignments", desc: "Syllabus for an enrolled student or the instructor." },
    { method: "POST", path: "/v1/assignments/:id/submissions", desc: "Upsert the student's submission before the due date." },
    { method: "PATCH", path: "/v1/submissions/:id/grade", desc: "Instructor records points and feedback." },
  ];

  if (enterprise) {
    endpoints.push(
      { method: "GET", path: "/v1/gradebook/courses/:id", desc: "Roster with current grades. Read model, not the write tables." },
      { method: "POST", path: "/v1/media/uploads", desc: "Signed URL for lecture video or a PDF." },
      { method: "GET", path: "/v1/admin/audit", desc: "Grade changes for compliance review." },
    );
  }

  return {
    idea,
    scale,
    domain: "Learning platform",
    style: styleFor(scale),
    fit: "Matched a learning platform because the idea mentions a university, course, or LMS.",
    summary: enterprise
      ? `${idea} should keep enrollment and grading as the system of record in Postgres, and treat the gradebook as a read model. Media uploads go to object storage via signed URLs. Grade changes are append-only so an academic appeal has a trail. SSO sits at the edge; the services trust a stable user id.`
      : `${idea} fits a modular monolith: courses, enrollment, and submissions in one service so a grade update is a single transaction. Publish a course only when it has at least one assignment. Leave video hosting and a separate gradebook service until the roster is real.`,
    stack: enterprise
      ? [
          { layer: "Clients", choice: "Next.js for students and instructors", why: "Two roles, one design system, route-level access checks." },
          { layer: "Identity", choice: "OIDC or SAML SSO", why: "Universities already have an IdP. Do not invent a second password." },
          { layer: "Services", choice: "Catalog, roster, assessments, media", why: "Roster changes daily. Media is a different scaling problem." },
          { layer: "Data", choice: "PostgreSQL 16", why: "Enrollments and grades need constraints and transactions." },
          { layer: "Files", choice: "Object storage + signed URLs", why: "Lectures do not belong in the database." },
          { layer: "Ops", choice: "Kubernetes, structured audit logs", why: "Grade changes must be traceable per request id." },
        ]
      : [
          { layer: "Client", choice: "Next.js", why: "Server-render course pages. Keep the student and instructor views in one app." },
          { layer: "API", choice: "Node.js modular monolith", why: "Enrollment and a submission share a transaction at this size." },
          { layer: "Data", choice: "PostgreSQL 16", why: "Rosters are relations. Unique (course, term) prevents duplicate offerings." },
          { layer: "Files", choice: "S3-compatible storage", why: "PDFs and images, referenced by URL from assignments." },
          { layer: "Auth", choice: "Email + session cookie", why: "HttpOnly session is enough until the university mandates SSO." },
        ],
    flow: enterprise
      ? [
          {
            label: "Clients",
            nodes: [
              { name: "Student app", note: "Learn and submit" },
              { name: "Instructor app", note: "Author and grade" },
              { name: "Admin", note: "Terms and roles" },
            ],
          },
          {
            label: "Edge",
            nodes: [
              { name: "Gateway", note: "Route by role" },
              { name: "SSO", note: "SAML or OIDC" },
            ],
          },
          {
            label: "Services",
            nodes: [
              { name: "Catalog", note: "Courses and syllabus" },
              { name: "Roster", note: "Enrollment" },
              { name: "Assessments", note: "Submit and grade" },
              { name: "Media", note: "Signed uploads" },
            ],
          },
          {
            label: "Data",
            nodes: [
              { name: "PostgreSQL", note: "Grades of record" },
              { name: "Object storage", note: "Lectures and files" },
            ],
          },
        ]
      : [
          {
            label: "Clients",
            nodes: [
              { name: "Student web", note: "Courses and submissions" },
              { name: "Instructor web", note: "Author and grade" },
            ],
          },
          { label: "Edge", nodes: [{ name: "HTTPS API", note: "Session cookie" }] },
          {
            label: "Modules",
            nodes: [
              { name: "Catalog", note: "Courses, assignments" },
              { name: "Roster", note: "Enrollments" },
              { name: "Grading", note: "Submissions, points" },
            ],
          },
          {
            label: "Data",
            nodes: [
              { name: "PostgreSQL", note: "System of record" },
              { name: "Object storage", note: "Attachments" },
            ],
          },
        ],
    tables,
    endpoints,
  };
}

function health(idea: string, scale: Scale): Blueprint {
  const enterprise = scale === "enterprise";
  const clinic = /clinic|book|appointment/i.test(idea);
  const tables: TableDef[] = [
    {
      name: "patients",
      purpose: "The person receiving care. Contact data is separate from the clinical note.",
      sql: sql(`
        CREATE TABLE patients (
          id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          full_name    text NOT NULL,
          birth_date   date NOT NULL,
          email        text,
          phone        text,
          created_at   timestamptz NOT NULL DEFAULT now()
        );
      `),
    },
    {
      name: "providers",
      purpose: "Clinicians who can be booked. Specialty is a filter, not a free-for-all join.",
      sql: sql(`
        CREATE TABLE providers (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          full_name   text NOT NULL,
          specialty   text NOT NULL,
          email       text NOT NULL UNIQUE
        );
      `),
    },
    {
      name: "appointments",
      purpose: "A booking. The exclusion constraint in the comment is the real double-book guard.",
      sql: sql(`
        CREATE TABLE appointments (
          id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          patient_id   uuid NOT NULL REFERENCES patients (id),
          provider_id  uuid NOT NULL REFERENCES providers (id),
          starts_at    timestamptz NOT NULL,
          ends_at      timestamptz NOT NULL,
          status       text NOT NULL CHECK (status IN ('booked', 'checked_in', 'completed', 'cancelled')),
          CHECK (ends_at > starts_at)
        );

        CREATE INDEX appointments_provider_idx ON appointments (provider_id, starts_at);
        -- Add a btree_gist exclusion constraint so one provider cannot overlap.
      `),
    },
    {
      name: "encounters",
      purpose: "The clinical note for a visit. Append corrections; do not silently overwrite.",
      sql: sql(`
        CREATE TABLE encounters (
          id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          appointment_id  uuid NOT NULL UNIQUE REFERENCES appointments (id),
          note            text NOT NULL,
          recorded_by     uuid NOT NULL REFERENCES providers (id),
          recorded_at     timestamptz NOT NULL DEFAULT now()
        );
      `),
    },
    {
      name: "prescriptions",
      purpose: "Medication written during an encounter.",
      sql: sql(`
        CREATE TABLE prescriptions (
          id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          encounter_id  uuid NOT NULL REFERENCES encounters (id),
          drug_name     text NOT NULL,
          dose          text NOT NULL,
          directions    text NOT NULL
        );
      `),
    },
  ];

  if (enterprise) {
    tables.push({
      name: "consents",
      purpose: "Who may see a chart. Access checks read this table, not a boolean on the patient.",
      sql: sql(`
        CREATE TABLE consents (
          id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          patient_id   uuid NOT NULL REFERENCES patients (id),
          grantee      text NOT NULL,
          scope        text NOT NULL,
          granted_at   timestamptz NOT NULL DEFAULT now(),
          revoked_at   timestamptz
        );

        CREATE INDEX consents_patient_idx ON consents (patient_id);
      `),
    });
  }

  const endpoints: Endpoint[] = [
    { method: "POST", path: "/v1/patients", desc: "Register a patient. Do not require a portal login to book." },
    { method: "GET", path: "/v1/providers?specialty=", desc: "Clinicians available for a specialty." },
    { method: "POST", path: "/v1/appointments", desc: "Book a slot. Reject overlaps for that provider." },
    { method: "PATCH", path: "/v1/appointments/:id", desc: "Cancel or check in." },
    { method: "POST", path: "/v1/encounters", desc: "Write the visit note once the appointment is checked in." },
    { method: "POST", path: "/v1/prescriptions", desc: "Attach a medication to an encounter." },
  ];

  if (enterprise) {
    endpoints.push(
      { method: "POST", path: "/v1/consents", desc: "Grant or record a scope of access." },
      { method: "GET", path: "/v1/patients/:id/timeline", desc: "Appointments, notes, and prescriptions in order." },
    );
  }

  return {
    idea,
    scale,
    domain: clinic ? "Clinic scheduling" : "Clinical records",
    style: styleFor(scale),
    fit: clinic
      ? "Matched clinic scheduling because the idea mentions a clinic, booking, or appointment."
      : "Matched clinical records because the idea mentions health, patients, or a hospital.",
    summary: enterprise
      ? `${idea} should treat the appointment as a scheduling fact and the encounter as the clinical record. Overlaps are a database constraint, not a UI check. Consent is its own table so a timeline endpoint can refuse a chart the caller may not see. Do not put notes in the booking row.`
      : `${idea} can live in one service: patients, providers, appointments, and the visit note. Guard double-booking in Postgres. Keep the note out of the appointment row so a cancellation does not delete clinical history. Add consent and audit when more than one clinic shares the database.`,
    stack: enterprise
      ? [
          { layer: "Clients", choice: "Next.js staff console + patient portal", why: "Staff and patients see different fields from the same records." },
          { layer: "Edge", choice: "Gateway with service auth", why: "Every chart read should carry who asked and why." },
          { layer: "Services", choice: "Scheduling, chart, prescriptions", why: "Scheduling traffic should not lock the note tables." },
          { layer: "Data", choice: "PostgreSQL 16", why: "Constraints stop double-booking. Notes stay transactional." },
          { layer: "Audit", choice: "Append-only access log", why: "You will be asked who opened a chart." },
        ]
      : [
          { layer: "Client", choice: "Next.js", why: "Desk staff book visits. A patient link can be a later route." },
          { layer: "API", choice: "Node.js modular monolith", why: "Booking and the visit note share one database at this size." },
          { layer: "Data", choice: "PostgreSQL 16", why: "Overlapping appointments are a constraint problem." },
          { layer: "Auth", choice: "Staff session cookie", why: "HttpOnly cookie, short idle timeout, no tokens in localStorage." },
        ],
    flow: enterprise
      ? [
          {
            label: "Clients",
            nodes: [
              { name: "Patient portal", note: "Book and view" },
              { name: "Staff console", note: "Schedule and chart" },
            ],
          },
          { label: "Edge", nodes: [{ name: "API gateway", note: "Identity on every call" }] },
          {
            label: "Services",
            nodes: [
              { name: "Scheduling", note: "Slots and overlaps" },
              { name: "Chart", note: "Encounters" },
              { name: "Meds", note: "Prescriptions" },
            ],
          },
          { label: "Data", nodes: [{ name: "PostgreSQL", note: "Record and consent" }] },
        ]
      : [
          { label: "Clients", nodes: [{ name: "Staff web", note: "Book and chart" }] },
          { label: "Edge", nodes: [{ name: "HTTPS API", note: "Staff session" }] },
          {
            label: "Modules",
            nodes: [
              { name: "Scheduling", note: "Patients, providers, slots" },
              { name: "Chart", note: "Encounter and meds" },
            ],
          },
          { label: "Data", nodes: [{ name: "PostgreSQL", note: "System of record" }] },
        ],
    tables,
    endpoints,
  };
}

function commerce(idea: string, scale: Scale): Blueprint {
  const enterprise = scale === "enterprise";
  const tables: TableDef[] = [
    {
      name: "products",
      purpose: "Catalog. Price is the current shelf price; orders copy it onto the line.",
      sql: sql(`
        CREATE TABLE products (
          id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          sku          text NOT NULL UNIQUE,
          name         text NOT NULL,
          price_cents  integer NOT NULL CHECK (price_cents >= 0),
          active       boolean NOT NULL DEFAULT true
        );
      `),
    },
    {
      name: "carts",
      purpose: "A cart is anonymous until checkout attaches a customer.",
      sql: sql(`
        CREATE TABLE carts (
          id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          customer_id  uuid,
          updated_at   timestamptz NOT NULL DEFAULT now()
        );
      `),
    },
    {
      name: "cart_items",
      purpose: "Quantity in a cart. Not a reservation of stock.",
      sql: sql(`
        CREATE TABLE cart_items (
          cart_id     uuid NOT NULL REFERENCES carts (id) ON DELETE CASCADE,
          product_id  uuid NOT NULL REFERENCES products (id),
          qty         integer NOT NULL CHECK (qty > 0),
          PRIMARY KEY (cart_id, product_id)
        );
      `),
    },
    {
      name: "orders",
      purpose: "Immutable checkout result. Status tracks fulfillment, not the cart.",
      sql: sql(`
        CREATE TABLE orders (
          id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          customer_id     uuid,
          status          text NOT NULL CHECK (status IN ('paid', 'packed', 'shipped', 'cancelled')),
          total_cents     integer NOT NULL CHECK (total_cents >= 0),
          placed_at       timestamptz NOT NULL DEFAULT now()
        );
      `),
    },
    {
      name: "order_items",
      purpose: "Frozen sku, name, and price.",
      sql: sql(`
        CREATE TABLE order_items (
          id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          order_id          uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
          product_id        uuid NOT NULL REFERENCES products (id),
          qty               integer NOT NULL CHECK (qty > 0),
          unit_price_cents  integer NOT NULL
        );
      `),
    },
  ];

  if (enterprise) {
    tables.push({
      name: "inventory_reservations",
      purpose: "Hold stock between checkout start and payment, with an expiry.",
      sql: sql(`
        CREATE TABLE inventory_reservations (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          product_id  uuid NOT NULL REFERENCES products (id),
          order_id    uuid REFERENCES orders (id),
          qty         integer NOT NULL CHECK (qty > 0),
          expires_at  timestamptz NOT NULL,
          created_at  timestamptz NOT NULL DEFAULT now()
        );

        CREATE INDEX inventory_product_idx ON inventory_reservations (product_id);
      `),
    });
  }

  const endpoints: Endpoint[] = [
    { method: "GET", path: "/v1/products", desc: "Active catalog. Paginate. Do not return drafts." },
    { method: "GET", path: "/v1/products/:id", desc: "One product with current price." },
    { method: "POST", path: "/v1/carts", desc: "Create a cart. Returns the cart id to the browser." },
    { method: "POST", path: "/v1/carts/:id/items", desc: "Add or replace a line quantity." },
    { method: "POST", path: "/v1/carts/:id/checkout", desc: "Price the cart, take payment, write the order." },
    { method: "GET", path: "/v1/orders/:id", desc: "Fulfillment status for the buyer." },
  ];
  if (enterprise) {
    endpoints.push(
      { method: "POST", path: "/v1/inventory/reservations", desc: "Hold stock for a few minutes during payment." },
      { method: "POST", path: "/v1/orders/:id/returns", desc: "Open a return against shipped lines." },
    );
  }

  return {
    idea,
    scale,
    domain: "Commerce",
    style: styleFor(scale),
    fit: "Matched commerce because the idea mentions a shop, cart, store, or inventory.",
    summary: enterprise
      ? `${idea} should freeze price onto the order line at checkout and reserve stock only while payment is in flight. The catalog read path can be cached. Inventory is a separate service so a flash sale does not lock the product table. Carts are disposable; orders are not.`
      : `${idea} can be one service: catalog, cart, and checkout. Copy the price onto the order so a later catalog edit does not rewrite history. Skip distributed reservations until you actually oversell. Postgres is enough for stock counts at MVP if checkout is a single transaction.`,
    stack: enterprise
      ? [
          { layer: "Client", choice: "Next.js storefront", why: "Cache catalog pages. Checkout stays dynamic and uncached." },
          { layer: "Services", choice: "Catalog, cart, checkout, inventory", why: "Inventory contention should not take down browsing." },
          { layer: "Data", choice: "PostgreSQL 16", why: "Money and orders need transactions. Reads can use a replica." },
          { layer: "Cache", choice: "Redis + CDN", why: "Product pages are read-heavy. Carts are keyed by id." },
          { layer: "Payments", choice: "Stripe", why: "Checkout creates a payment intent, then the order." },
        ]
      : [
          { layer: "Client", choice: "Next.js", why: "Product pages can be static. Cart and checkout are server routes." },
          { layer: "API", choice: "Node.js modular monolith", why: "Checkout must update stock and write the order together." },
          { layer: "Data", choice: "PostgreSQL 16", why: "One transaction beats a saga while you have one database." },
          { layer: "Payments", choice: "Stripe Checkout or PaymentIntents", why: "You store the payment reference, not the card." },
        ],
    flow: enterprise
      ? [
          { label: "Client", nodes: [{ name: "Storefront", note: "Browse and cart" }] },
          { label: "Edge", nodes: [{ name: "API gateway", note: "Cache catalog GETs" }] },
          {
            label: "Services",
            nodes: [
              { name: "Catalog", note: "Products" },
              { name: "Cart", note: "Anonymous carts" },
              { name: "Checkout", note: "Price and pay" },
              { name: "Inventory", note: "Reserve, release" },
            ],
          },
          { label: "Data", nodes: [{ name: "PostgreSQL", note: "Orders of record" }, { name: "Redis", note: "Cart and cache" }] },
        ]
      : [
          { label: "Client", nodes: [{ name: "Storefront", note: "Catalog and cart" }] },
          { label: "Edge", nodes: [{ name: "HTTPS API", note: "One deployment" }] },
          {
            label: "Modules",
            nodes: [
              { name: "Catalog", note: "Products" },
              { name: "Cart", note: "Lines" },
              { name: "Checkout", note: "Payment + order" },
            ],
          },
          { label: "Data", nodes: [{ name: "PostgreSQL", note: "Stock and orders" }] },
        ],
    tables,
    endpoints,
  };
}

function fintech(idea: string, scale: Scale): Blueprint {
  const enterprise = scale === "enterprise";
  const tables: TableDef[] = [
    {
      name: "accounts",
      purpose: "A balance is not a column you increment. It is the sum of posted entries.",
      sql: sql(`
        CREATE TABLE accounts (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          owner_name  text NOT NULL,
          currency    text NOT NULL CHECK (char_length(currency) = 3),
          status      text NOT NULL CHECK (status IN ('open', 'frozen', 'closed')),
          created_at  timestamptz NOT NULL DEFAULT now()
        );
      `),
    },
    {
      name: "transfers",
      purpose: "The business event. Posting it writes the ledger rows in the same transaction.",
      sql: sql(`
        CREATE TABLE transfers (
          id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          idempotency_key  text NOT NULL UNIQUE,
          status           text NOT NULL CHECK (status IN ('posted', 'reversed')),
          created_at       timestamptz NOT NULL DEFAULT now()
        );
      `),
    },
    {
      name: "ledger_entries",
      purpose: "Double entry. Every transfer has one debit and one credit for the same amount.",
      sql: sql(`
        CREATE TABLE ledger_entries (
          id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          transfer_id  uuid NOT NULL REFERENCES transfers (id),
          account_id   uuid NOT NULL REFERENCES accounts (id),
          direction    text NOT NULL CHECK (direction IN ('debit', 'credit')),
          amount_cents bigint NOT NULL CHECK (amount_cents > 0),
          created_at   timestamptz NOT NULL DEFAULT now()
        );

        CREATE INDEX ledger_account_idx ON ledger_entries (account_id, created_at);
      `),
    },
    {
      name: "payees",
      purpose: "Saved destinations. A transfer references a payee only as a label.",
      sql: sql(`
        CREATE TABLE payees (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          account_id  uuid NOT NULL REFERENCES accounts (id),
          label       text NOT NULL,
          reference   text NOT NULL
        );
      `),
    },
  ];

  if (enterprise) {
    tables.push({
      name: "kyc_checks",
      purpose: "Identity review state. An account cannot send until the latest check is approved.",
      sql: sql(`
        CREATE TABLE kyc_checks (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          account_id  uuid NOT NULL REFERENCES accounts (id),
          status      text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
          reviewed_at timestamptz,
          created_at  timestamptz NOT NULL DEFAULT now()
        );
      `),
    });
  }

  const endpoints: Endpoint[] = [
    { method: "POST", path: "/v1/accounts", desc: "Open an account in one currency." },
    { method: "GET", path: "/v1/accounts/:id/balance", desc: "Sum of credits minus debits. Do not trust a cached number for a send." },
    { method: "POST", path: "/v1/transfers", desc: "Post a balanced transfer. Idempotency-Key required." },
    { method: "GET", path: "/v1/transfers/:id", desc: "Transfer plus its two ledger rows." },
    { method: "GET", path: "/v1/accounts/:id/entries", desc: "Statement lines, newest first." },
    { method: "POST", path: "/v1/payees", desc: "Save a destination label for an account." },
  ];
  if (enterprise) {
    endpoints.push(
      { method: "POST", path: "/v1/kyc/checks", desc: "Record an identity review for an account." },
      { method: "POST", path: "/v1/transfers/:id/reverse", desc: "Post the opposite entries. Never delete the original." },
    );
  }

  return {
    idea,
    scale,
    domain: "Ledger and payments",
    style: styleFor(scale),
    fit: "Matched a ledger product because the idea mentions payments, banking, wallets, or invoices.",
    summary: enterprise
      ? `${idea} should post money as a double-entry ledger, not as a balance column. A transfer and its two entries commit together, keyed by an idempotency token. Reversals are new entries. KYC is a gate in front of send, stored as checks, not a boolean that gets flipped with no history.`
      : `${idea} should still use double entry, even as a monolith. One transaction inserts the transfer and both ledger rows. Balance is a query. That is the whole product. Add KYC workflow and a separate posting service only when compliance review is a different team.`,
    stack: enterprise
      ? [
          { layer: "Client", choice: "Next.js", why: "Statements and transfer forms. No balance math in the browser." },
          { layer: "Services", choice: "Accounts, posting, KYC", why: "Posting has a stricter deploy and review bar than the UI." },
          { layer: "Data", choice: "PostgreSQL 16", why: "The ledger is the product. Constraints and transactions are the safety model." },
          { layer: "Idempotency", choice: "Unique key on transfers", why: "Retries from the client must not double-post." },
          { layer: "Ops", choice: "Immutable logs, restricted DB role", why: "The app role should not be allowed to UPDATE ledger_entries." },
        ]
      : [
          { layer: "Client", choice: "Next.js", why: "Account list, statement, and a transfer form." },
          { layer: "API", choice: "Node.js monolith", why: "Posting is one transaction. A second service adds failure modes you do not want yet." },
          { layer: "Data", choice: "PostgreSQL 16", why: "Sums, constraints, and idempotency keys." },
          { layer: "Auth", choice: "Session cookie", why: "Financial actions need a server session, not a token in localStorage." },
        ],
    flow: enterprise
      ? [
          { label: "Client", nodes: [{ name: "Web app", note: "Statement and send" }] },
          { label: "Edge", nodes: [{ name: "API gateway", note: "Auth and limits" }] },
          {
            label: "Services",
            nodes: [
              { name: "Accounts", note: "Open, freeze" },
              { name: "Posting", note: "Balanced entries" },
              { name: "KYC", note: "Gate sends" },
            ],
          },
          { label: "Data", nodes: [{ name: "PostgreSQL", note: "Ledger of record" }] },
        ]
      : [
          { label: "Client", nodes: [{ name: "Web app", note: "Balances and transfers" }] },
          { label: "Edge", nodes: [{ name: "HTTPS API", note: "Session" }] },
          { label: "Modules", nodes: [{ name: "Accounts", note: "Owners and status" }, { name: "Posting", note: "Debit and credit" }] },
          { label: "Data", nodes: [{ name: "PostgreSQL", note: "Append-only entries" }] },
        ],
    tables,
    endpoints,
  };
}

function social(idea: string, scale: Scale): Blueprint {
  const enterprise = scale === "enterprise";
  const tables: TableDef[] = [
    {
      name: "users",
      purpose: "Accounts. Handle is the public id.",
      sql: sql(`
        CREATE TABLE users (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          handle      text NOT NULL UNIQUE,
          email       text NOT NULL UNIQUE,
          full_name   text NOT NULL,
          created_at  timestamptz NOT NULL DEFAULT now()
        );
      `),
    },
    {
      name: "follows",
      purpose: "Directed edges. A user cannot follow themselves.",
      sql: sql(`
        CREATE TABLE follows (
          follower_id   uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          followee_id   uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          created_at    timestamptz NOT NULL DEFAULT now(),
          PRIMARY KEY (follower_id, followee_id),
          CHECK (follower_id <> followee_id)
        );
      `),
    },
    {
      name: "posts",
      purpose: "The write model for content. The feed is a query or a later cache.",
      sql: sql(`
        CREATE TABLE posts (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          author_id   uuid NOT NULL REFERENCES users (id),
          body        text NOT NULL CHECK (char_length(body) > 0),
          created_at  timestamptz NOT NULL DEFAULT now()
        );

        CREATE INDEX posts_author_idx ON posts (author_id, created_at DESC);
      `),
    },
    {
      name: "reactions",
      purpose: "One reaction type per user per post.",
      sql: sql(`
        CREATE TABLE reactions (
          post_id   uuid NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
          user_id   uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          kind      text NOT NULL CHECK (kind IN ('like', 'save')),
          PRIMARY KEY (post_id, user_id, kind)
        );
      `),
    },
  ];

  if (enterprise) {
    tables.push({
      name: "feed_items",
      purpose: "Fanout-on-write inbox. Rebuildable from posts and follows.",
      sql: sql(`
        CREATE TABLE feed_items (
          user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          post_id     uuid NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
          created_at  timestamptz NOT NULL DEFAULT now(),
          PRIMARY KEY (user_id, post_id)
        );

        CREATE INDEX feed_items_user_idx ON feed_items (user_id, created_at DESC);
      `),
    });
  }

  const endpoints: Endpoint[] = [
    { method: "POST", path: "/v1/posts", desc: "Publish a post for the signed-in user." },
    { method: "GET", path: "/v1/feed", desc: "Posts from followed users, newest first." },
    { method: "POST", path: "/v1/users/:id/follow", desc: "Follow. Idempotent if the edge exists." },
    { method: "DELETE", path: "/v1/users/:id/follow", desc: "Unfollow." },
    { method: "POST", path: "/v1/posts/:id/reactions", desc: "Like or save." },
    { method: "GET", path: "/v1/users/:id/posts", desc: "A profile timeline." },
  ];
  if (enterprise) {
    endpoints.push(
      { method: "GET", path: "/v1/search?q=", desc: "Full-text over posts. Not a sequential scan." },
      { method: "POST", path: "/v1/reports", desc: "Report a post. Stored for moderators, not deleted inline." },
    );
  }

  return {
    idea,
    scale,
    domain: "Social feed",
    style: styleFor(scale),
    fit: "Matched a social product because the idea mentions a feed, chat, community, or messaging.",
    summary: enterprise
      ? `${idea} should keep posts and follows as the source of truth and build the home feed as a fanout table you can drop and rebuild. Reads of the home timeline hit that inbox. Search is a separate index. Moderation reports are a queue, not an immediate delete on the write path.`
      : `${idea} can render the home feed with a query: posts whose author is in the follow set, ordered by time, with a limit. That is honest up to a few thousand active users. Add fanout and a search index when that query's p95 stops being acceptable. Do not start with a graph database.`,
    stack: enterprise
      ? [
          { layer: "Client", choice: "Next.js", why: "Timeline, composer, profile. Paginate with cursors, not offsets." },
          { layer: "Services", choice: "Posts, graph, feed, search", why: "Fanout workers should fail without blocking publish." },
          { layer: "Data", choice: "PostgreSQL 16", why: "Posts and follows are relational. Feed items are a derived table." },
          { layer: "Search", choice: "OpenSearch or Postgres FTS", why: "Timeline queries and text search are different access paths." },
          { layer: "Async", choice: "Worker + outbox", why: "Fanout runs after the post commits." },
        ]
      : [
          { layer: "Client", choice: "Next.js", why: "Server-render the first page of a profile. The home feed can be dynamic." },
          { layer: "API", choice: "Node.js monolith", why: "Publish and follow are simple writes. The feed is a SQL query." },
          { layer: "Data", choice: "PostgreSQL 16", why: "Indexes on (author, created_at) and the follow primary key carry the MVP." },
          { layer: "Auth", choice: "Session cookie", why: "Same-site cookie. CSRF token on follow and post." },
        ],
    flow: enterprise
      ? [
          { label: "Client", nodes: [{ name: "Web app", note: "Compose and read" }] },
          { label: "Edge", nodes: [{ name: "API gateway", note: "Auth" }] },
          {
            label: "Services",
            nodes: [
              { name: "Posts", note: "Write model" },
              { name: "Graph", note: "Follows" },
              { name: "Feed worker", note: "Fanout inbox" },
              { name: "Search", note: "Text index" },
            ],
          },
          { label: "Data", nodes: [{ name: "PostgreSQL", note: "Posts, follows, inbox" }] },
        ]
      : [
          { label: "Client", nodes: [{ name: "Web app", note: "Feed and composer" }] },
          { label: "Edge", nodes: [{ name: "HTTPS API", note: "Session" }] },
          { label: "Modules", nodes: [{ name: "Posts", note: "Create and list" }, { name: "Graph", note: "Follow edges" }] },
          { label: "Data", nodes: [{ name: "PostgreSQL", note: "Query-time feed" }] },
        ],
    tables,
    endpoints,
  };
}

function saas(idea: string, scale: Scale): Blueprint {
  const enterprise = scale === "enterprise";
  const tables: TableDef[] = [
    {
      name: "organizations",
      purpose: "The tenant. Every product row hangs off an organization.",
      sql: sql(`
        CREATE TABLE organizations (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          name        text NOT NULL,
          slug        text NOT NULL UNIQUE,
          created_at  timestamptz NOT NULL DEFAULT now()
        );
      `),
    },
    {
      name: "users",
      purpose: "People. Membership, not a tenant column, decides which orgs they can open.",
      sql: sql(`
        CREATE TABLE users (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          email       text NOT NULL UNIQUE,
          full_name   text NOT NULL,
          created_at  timestamptz NOT NULL DEFAULT now()
        );
      `),
    },
    {
      name: "memberships",
      purpose: "Role inside one organization.",
      sql: sql(`
        CREATE TABLE memberships (
          organization_id  uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
          user_id          uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          role             text NOT NULL CHECK (role IN ('owner', 'member')),
          PRIMARY KEY (organization_id, user_id)
        );
      `),
    },
    {
      name: "resources",
      purpose: `Primary object for ${idea}. Rename this table to the domain noun before you migrate.`,
      sql: sql(`
        CREATE TABLE resources (
          id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          organization_id  uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
          title            text NOT NULL,
          body             jsonb NOT NULL DEFAULT '{}'::jsonb,
          created_by       uuid NOT NULL REFERENCES users (id),
          created_at       timestamptz NOT NULL DEFAULT now(),
          updated_at       timestamptz NOT NULL DEFAULT now()
        );

        CREATE INDEX resources_org_idx ON resources (organization_id, updated_at DESC);
      `),
    },
    {
      name: "audit_log",
      purpose: "Who changed what. Written in the same transaction as the change.",
      sql: sql(`
        CREATE TABLE audit_log (
          id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          organization_id  uuid NOT NULL REFERENCES organizations (id),
          actor_id         uuid REFERENCES users (id),
          action           text NOT NULL,
          entity           text NOT NULL,
          entity_id        uuid,
          at               timestamptz NOT NULL DEFAULT now()
        );

        CREATE INDEX audit_org_idx ON audit_log (organization_id, at DESC);
      `),
    },
  ];

  if (enterprise) {
    tables.push({
      name: "api_keys",
      purpose: "Hashed machine credentials. Store a hash, show the secret once.",
      sql: sql(`
        CREATE TABLE api_keys (
          id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          organization_id  uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
          name             text NOT NULL,
          token_hash       text NOT NULL UNIQUE,
          last_used_at     timestamptz,
          created_at       timestamptz NOT NULL DEFAULT now()
        );
      `),
    });
  }

  const endpoints: Endpoint[] = [
    { method: "POST", path: "/v1/organizations", desc: "Create a tenant and an owner membership." },
    { method: "POST", path: "/v1/organizations/:id/members", desc: "Invite a member by email." },
    { method: "GET", path: "/v1/resources", desc: "List resources for the active organization." },
    { method: "POST", path: "/v1/resources", desc: "Create one. Always set organization_id from the session, never from the body alone." },
    { method: "PATCH", path: "/v1/resources/:id", desc: "Update title or body if the caller is a member." },
    { method: "GET", path: "/v1/audit", desc: "Recent changes for the organization." },
  ];
  if (enterprise) {
    endpoints.push(
      { method: "POST", path: "/v1/api-keys", desc: "Mint a key. Return the secret once." },
      { method: "GET", path: "/v1/search?q=", desc: "Search resource titles inside the tenant." },
      { method: "POST", path: "/v1/billing/portal", desc: "Open the billing provider portal for the owner." },
    );
  }

  return {
    idea,
    scale,
    domain: "Multi-tenant product",
    style: styleFor(scale),
    fit: "No narrower template matched, so this is a multi-tenant product platform. Rename resources to your noun.",
    summary: enterprise
      ? `${idea} should be tenant-scoped from the first table: every row carries organization_id, and the session picks the tenant. Split a public API and billing only at the edge. Search can move to its own index. The resource table is a stand-in — rename it to the thing your users actually create before you migrate.`
      : `${idea} should start as one deployable with organizations, members, and a single resource table. Scope every query by organization_id taken from the session. Write an audit row in the same transaction. Rename resources to the real noun (notes, trips, tickets) while the schema is still small.`,
    stack: enterprise
      ? [
          { layer: "Client", choice: "Next.js", why: "App shell per tenant. The org slug is in the path." },
          { layer: "Edge", choice: "API gateway", why: "User sessions and API keys enter through different auth, same services." },
          { layer: "Services", choice: "Identity, core, search, billing", why: "Billing webhooks must not share a failure domain with the editor." },
          { layer: "Data", choice: "PostgreSQL 16", why: "Row-level tenant filters. A replica for search backfill and admin." },
          { layer: "Keys", choice: "Hashed API tokens", why: "A leaked database should not reveal live secrets." },
        ]
      : [
          { layer: "Client", choice: "Next.js", why: "Authenticated app. Marketing site can be the same project." },
          { layer: "API", choice: "Node.js modular monolith", why: "Identity, resources, and audit commit together." },
          { layer: "Data", choice: "PostgreSQL 16", why: "Tenancy is a foreign key, not a separate database per customer yet." },
          { layer: "Auth", choice: "Email + session cookie", why: "Enough until a customer asks for SSO." },
        ],
    flow: enterprise
      ? [
          { label: "Clients", nodes: [{ name: "Web app", note: "Tenant shell" }, { name: "Public API", note: "API keys" }] },
          { label: "Edge", nodes: [{ name: "Gateway", note: "Session or key" }] },
          {
            label: "Services",
            nodes: [
              { name: "Identity", note: "Users, members" },
              { name: "Core", note: "Resources" },
              { name: "Search", note: "Tenant-scoped" },
              { name: "Billing", note: "Owner only" },
            ],
          },
          { label: "Data", nodes: [{ name: "PostgreSQL", note: "Tenant rows" }] },
        ]
      : [
          { label: "Client", nodes: [{ name: "Web app", note: "Signed-in workspace" }] },
          { label: "Edge", nodes: [{ name: "HTTPS API", note: "Session picks the org" }] },
          {
            label: "Modules",
            nodes: [
              { name: "Identity", note: "Users and members" },
              { name: "Core", note: "Resources" },
              { name: "Audit", note: "Same transaction" },
            ],
          },
          { label: "Data", nodes: [{ name: "PostgreSQL", note: "One database, tenant key" }] },
        ],
    tables,
    endpoints,
  };
}
