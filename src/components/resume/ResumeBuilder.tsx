"use client";

import { Add, Download, DocumentPdf, Reset, TrashCan, Upload, MagicWand } from "@carbon/icons-react";
import { useEffect, useRef, useState } from "react";

/* ── Data ─────────────────────────────────────────────────────────── */
type Job = { role: string; company: string; place: string; start: string; end: string; points: string };
type School = { degree: string; school: string; start: string; end: string; note: string };
type Skill = { group: string; items: string };
type Proj = { name: string; link: string; about: string };
export type Resume = {
  name: string; title: string; email: string; phone: string; place: string; links: string;
  summary: string; jobs: Job[]; schools: School[]; skills: Skill[]; projects: Proj[]; extra: string;
};
type TemplateId = "classic" | "modern" | "minimal";
type Look = { template: TemplateId; accent: string; size: "s" | "m" | "l" };

const EMPTY: Resume = { name: "", title: "", email: "", phone: "", place: "", links: "", summary: "", jobs: [], schools: [], skills: [], projects: [], extra: "" };

/** A made-up person, so the templates can be judged before typing anything. */
const SAMPLE: Resume = {
  name: "Alex Morgan",
  title: "Frontend Developer",
  email: "alex.morgan@example.com",
  phone: "+00 555 010 2030",
  place: "Remote",
  links: "github.com/alexmorgan\nlinkedin.com/in/alexmorgan\nalexmorgan.dev",
  summary:
    "Frontend developer with 4 years of experience building fast, accessible web apps with React and TypeScript. Comfortable owning features from design hand-off to release, and improving performance and developer experience along the way.",
  jobs: [
    {
      role: "Frontend Developer", company: "Northwind Labs", place: "Remote", start: "Mar 2023", end: "Present",
      points:
        "Built a design-system library of 40+ React components used by 5 product teams\nCut the largest page's load time from 4.1s to 1.8s with code splitting and image optimisation\nIntroduced end-to-end tests that caught regressions before release, reducing hotfixes by 30%",
    },
    {
      role: "Junior Web Developer", company: "Bluebird Studio", place: "Lisbon", start: "Jul 2021", end: "Feb 2023",
      points: "Delivered 12 responsive marketing sites and 2 dashboards with Next.js\nAdded multi-language support, including a right-to-left layout\nWorked with designers to turn Figma files into reusable components",
    },
  ],
  schools: [{ degree: "B.Sc. Computer Science", school: "State University", start: "2017", end: "2021", note: "Graduated with distinction" }],
  skills: [
    { group: "Languages", items: "TypeScript, JavaScript, HTML, CSS" },
    { group: "Frameworks", items: "React, Next.js, Vue, Tailwind CSS" },
    { group: "Tools", items: "Git, Vite, Playwright, Figma, Docker" },
  ],
  projects: [
    { name: "Pocket Budget", link: "github.com/alexmorgan/pocket-budget", about: "Offline-first budgeting app with charts and CSV import. React, IndexedDB, Recharts." },
    { name: "Markdown Notes", link: "alexmorgan.dev/notes", about: "Keyboard-driven notes app with live preview and full-text search." },
  ],
  extra: "Languages: English (fluent), Portuguese (conversational)\nCertification: Web Accessibility Fundamentals",
};

const TEMPLATES: { id: TemplateId; name: string; hint: string }[] = [
  { id: "classic", name: "Classic", hint: "One column, centred header. Safest for applicant tracking systems." },
  { id: "modern", name: "Modern", hint: "Coloured side column for contact and skills." },
  { id: "minimal", name: "Minimal", hint: "Left-aligned, lots of white space." },
];
const ACCENTS = ["#1f2937", "#1d4ed8", "#0f766e", "#7b1e2b", "#6d28d9", "#b45309"];
const KEY = "rifaq-resume-builder";

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const href = (s: string) => (/^(https?:|mailto:)/.test(s) ? s : s.includes("@") ? `mailto:${s}` : `https://${s}`);

/* ── The printed sheet ────────────────────────────────────────────── */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rs-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Sheet({ r, look }: { r: Resume; look: Look }) {
  const contact = [r.email, r.phone, r.place].filter(Boolean);
  const links = lines(r.links);
  const jobs = r.jobs.filter((j) => j.role || j.company);
  const schools = r.schools.filter((s) => s.degree || s.school);
  const skills = r.skills.filter((s) => s.items.trim());
  const projects = r.projects.filter((p) => p.name);
  const extra = lines(r.extra);
  const dates = (a: string, b: string) => [a, b].filter(Boolean).join(" – ");

  const head = (
    <header className="rs-head">
      <h2 className="rs-name">{r.name || "Your name"}</h2>
      {r.title && <p className="rs-role">{r.title}</p>}
    </header>
  );
  const contactList = (
    <ul className="rs-contact">
      {contact.map((c) => (
        <li key={c}>{c.includes("@") ? <a href={href(c)}>{c}</a> : c}</li>
      ))}
      {links.map((l) => (
        <li key={l}>
          <a href={href(l)}>{l.replace(/^https?:\/\//, "")}</a>
        </li>
      ))}
    </ul>
  );
  const skillsBlock = skills.length > 0 && (
    <Section title="Skills">
      <dl className="rs-skills">
        {skills.map((s, i) => (
          <div key={i}>
            {s.group && <dt>{s.group}</dt>}
            <dd>{s.items}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
  const extraBlock = extra.length > 0 && (
    <Section title="More">
      <ul className="rs-plain">
        {extra.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </Section>
  );
  const main = (
    <>
      {r.summary && (
        <Section title="Summary">
          <p>{r.summary}</p>
        </Section>
      )}
      {jobs.length > 0 && (
        <Section title="Experience">
          {jobs.map((j, i) => (
            <article key={i} className="rs-item">
              <div className="rs-row">
                <h3>
                  {j.role}
                  {j.role && j.company && <span className="rs-at"> · </span>}
                  <span className="rs-org">{j.company}</span>
                </h3>
                <span className="rs-dates">{dates(j.start, j.end)}</span>
              </div>
              {j.place && <p className="rs-sub">{j.place}</p>}
              {lines(j.points).length > 0 && (
                <ul>
                  {lines(j.points).map((p) => (
                    <li key={p}>{p.replace(/^[-•*]\s*/, "")}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </Section>
      )}
      {projects.length > 0 && (
        <Section title="Projects">
          {projects.map((p, i) => (
            <article key={i} className="rs-item">
              <div className="rs-row">
                <h3>{p.name}</h3>
                {p.link && (
                  <a className="rs-dates" href={href(p.link)}>
                    {p.link.replace(/^https?:\/\//, "")}
                  </a>
                )}
              </div>
              {p.about && <p>{p.about}</p>}
            </article>
          ))}
        </Section>
      )}
      {schools.length > 0 && (
        <Section title="Education">
          {schools.map((s, i) => (
            <article key={i} className="rs-item">
              <div className="rs-row">
                <h3>
                  {s.degree}
                  {s.degree && s.school && <span className="rs-at"> · </span>}
                  <span className="rs-org">{s.school}</span>
                </h3>
                <span className="rs-dates">{dates(s.start, s.end)}</span>
              </div>
              {s.note && <p className="rs-sub">{s.note}</p>}
            </article>
          ))}
        </Section>
      )}
    </>
  );

  return (
    <div className={`rs rs-${look.template} rs-size-${look.size}`} style={{ "--rs-accent": look.accent } as React.CSSProperties}>
      {look.template === "modern" ? (
        <>
          <aside className="rs-side">
            {head}
            <Section title="Contact">{contactList}</Section>
            {skillsBlock}
            {extraBlock}
          </aside>
          <div className="rs-main">{main}</div>
        </>
      ) : (
        <>
          {head}
          {contactList}
          {main}
          {skillsBlock}
          {extraBlock}
        </>
      )}
    </div>
  );
}

/* ── Form pieces ──────────────────────────────────────────────────── */
function Field({ label, value, onChange, area, placeholder, type }: { label: string; value: string; onChange: (v: string) => void; area?: number; placeholder?: string; type?: string }) {
  return (
    <label className="rb-field">
      <span>{label}</span>
      {area ? (
        <textarea rows={area} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input type={type ?? "text"} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

function Group<T>({ title, items, blank, onChange, render, addLabel }: { title: string; items: T[]; blank: T; onChange: (v: T[]) => void; render: (item: T, set: (patch: Partial<T>) => void) => React.ReactNode; addLabel: string }) {
  return (
    <details className="rb-group" open>
      <summary>
        {title} <span>{items.length || ""}</span>
      </summary>
      <div className="grid gap-3">
        {items.map((item, i) => (
          <div key={i} className="rb-card">
            {render(item, (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))))}
            <div className="flex justify-end gap-1">
              {i > 0 && (
                <button type="button" className="rb-mini" onClick={() => onChange(items.map((x, j) => (j === i - 1 ? items[i] : j === i ? items[i - 1] : x)))}>
                  Move up
                </button>
              )}
              <button type="button" className="rb-mini rb-mini-danger" onClick={() => onChange(items.filter((_, j) => j !== i))}>
                <TrashCan aria-hidden="true" /> Remove
              </button>
            </div>
          </div>
        ))}
        <button type="button" className="rb-add" onClick={() => onChange([...items, blank])}>
          <Add aria-hidden="true" /> {addLabel}
        </button>
      </div>
    </details>
  );
}

/* ── The page ─────────────────────────────────────────────────────── */
export function ResumeBuilder() {
  const [r, setR] = useState<Resume>(EMPTY);
  const [look, setLook] = useState<Look>({ template: "classic", accent: ACCENTS[1], size: "m" });
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState("");
  const [scale, setScale] = useState(1);
  const stage = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Resume>) => setR((v) => ({ ...v, ...patch }));

  /* eslint-disable react-hooks/set-state-in-effect -- one-time read of the browser's saved draft */
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved?.r) setR({ ...EMPTY, ...saved.r });
      else setR(SAMPLE);
      if (saved?.look) setLook((l) => ({ ...l, ...saved.look }));
    } catch {
      setR(SAMPLE);
    }
    // /resume-builder?template=modern opens straight on that template.
    const want = new URLSearchParams(location.search).get("template");
    if (TEMPLATES.some((t) => t.id === want)) setLook((l) => ({ ...l, template: want as TemplateId }));
    setReady(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ r, look }));
    } catch {}
  }, [r, look, ready]);

  // Fit the A4 sheet (794px wide at 96dpi) to the preview column.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, (el.clientWidth - 2) / 794));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  function exportPdf() {
    const old = document.title;
    document.title = `${r.name || "Resume"} - Resume`;
    window.print();
    document.title = old;
  }
  function saveFile() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ r, look }, null, 2)], { type: "application/json" }));
    a.download = `${(r.name || "resume").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  async function openFile(f?: File) {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data?.r || typeof data.r !== "object") throw new Error("shape");
      setR({ ...EMPTY, ...data.r });
      if (data.look) setLook((l) => ({ ...l, ...data.look }));
      setNote("Loaded your saved resume.");
    } catch {
      setNote("That file isn't a resume saved from this page.");
    }
  }

  return (
    <main className="rb mx-auto max-w-[92rem] px-4 py-6 sm:px-6">
      {/* The page margin differs per template: the Modern side column runs to the paper's edge. */}
      <style>{`@media print { @page { size: A4; margin: ${look.template === "modern" ? "0" : "13mm 14mm"}; } }`}</style>
      <div className="rb-chrome mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Build a developer resume</h1>
          <p className="mt-2 text-muted">Fill in your details, pick a template and export a PDF. Free, no sign-up. Your details stay in this browser and are never sent to a server.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rb-btn" onClick={() => (setR(SAMPLE), setNote("Sample details loaded."))}>
            <MagicWand aria-hidden="true" /> Sample
          </button>
          <button type="button" className="rb-btn" onClick={() => confirm("Clear everything you have typed?") && (setR(EMPTY), setNote("Cleared."))}>
            <Reset aria-hidden="true" /> Clear
          </button>
          <button type="button" className="rb-btn" onClick={saveFile} title="Save a file you can load again later">
            <Download aria-hidden="true" /> Save
          </button>
          <button type="button" className="rb-btn" onClick={() => file.current?.click()}>
            <Upload aria-hidden="true" /> Load
          </button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => (openFile(e.target.files?.[0]), (e.target.value = ""))} />
          <button type="button" className="rb-btn rb-btn-primary" onClick={exportPdf}>
            <DocumentPdf aria-hidden="true" /> Export PDF
          </button>
        </div>
      </div>
      <p className="rb-chrome sr-only" role="status">
        {note}
      </p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
        {/* ── Form ── */}
        <form className="rb-chrome grid content-start gap-4" onSubmit={(e) => e.preventDefault()}>
          <fieldset className="rb-group rb-look">
            <legend>Template</legend>
            <div className="grid grid-cols-3 gap-2">
              {TEMPLATES.map((t) => (
                <button key={t.id} type="button" title={t.hint} aria-pressed={look.template === t.id} className="rb-tpl" onClick={() => setLook({ ...look, template: t.id })}>
                  <span className={`rb-thumb rb-thumb-${t.id}`} style={{ "--rs-accent": look.accent } as React.CSSProperties} aria-hidden="true">
                    <i /> <i /> <i /> <i />
                  </span>
                  {t.name}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
              <div className="flex items-center gap-2" role="group" aria-label="Accent colour">
                {ACCENTS.map((c) => (
                  <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={look.accent === c} className="rb-swatch" style={{ background: c }} onClick={() => setLook({ ...look, accent: c })} />
                ))}
                <input type="color" aria-label="Custom colour" value={look.accent} onChange={(e) => setLook({ ...look, accent: e.target.value })} className="rb-color" />
              </div>
              <div className="rb-seg" role="group" aria-label="Text size">
                {(["s", "m", "l"] as const).map((s) => (
                  <button key={s} type="button" aria-pressed={look.size === s} onClick={() => setLook({ ...look, size: s })}>
                    {s === "s" ? "Compact" : s === "m" ? "Normal" : "Large"}
                  </button>
                ))}
              </div>
            </div>
          </fieldset>

          <details className="rb-group" open>
            <summary>About you</summary>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name" value={r.name} onChange={(name) => set({ name })} />
              <Field label="Job title" value={r.title} onChange={(title) => set({ title })} placeholder="Frontend Developer" />
              <Field label="Email" type="email" value={r.email} onChange={(email) => set({ email })} />
              <Field label="Phone" type="tel" value={r.phone} onChange={(phone) => set({ phone })} />
              <Field label="Location" value={r.place} onChange={(place) => set({ place })} placeholder="City, Country" />
              <Field label="Links (one per line)" area={3} value={r.links} onChange={(links) => set({ links })} placeholder={"github.com/you\nlinkedin.com/in/you"} />
              <div className="sm:col-span-2">
                <Field label="Summary" area={4} value={r.summary} onChange={(summary) => set({ summary })} placeholder="Two or three sentences on what you do and what you are good at." />
              </div>
            </div>
          </details>

          <Group
            title="Experience"
            addLabel="Add a job"
            items={r.jobs}
            blank={{ role: "", company: "", place: "", start: "", end: "", points: "" }}
            onChange={(jobs) => set({ jobs })}
            render={(j, up) => (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Role" value={j.role} onChange={(role) => up({ role })} />
                <Field label="Company" value={j.company} onChange={(company) => up({ company })} />
                <Field label="Start" value={j.start} onChange={(start) => up({ start })} placeholder="Mar 2023" />
                <Field label="End" value={j.end} onChange={(end) => up({ end })} placeholder="Present" />
                <div className="sm:col-span-2">
                  <Field label="Location" value={j.place} onChange={(place) => up({ place })} />
                </div>
                <div className="sm:col-span-2">
                  <Field label="What you did (one point per line)" area={4} value={j.points} onChange={(points) => up({ points })} placeholder="Start with a verb and add a number where you can." />
                </div>
              </div>
            )}
          />

          <Group
            title="Projects"
            addLabel="Add a project"
            items={r.projects}
            blank={{ name: "", link: "", about: "" }}
            onChange={(projects) => set({ projects })}
            render={(p, up) => (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Name" value={p.name} onChange={(name) => up({ name })} />
                <Field label="Link" value={p.link} onChange={(link) => up({ link })} placeholder="github.com/you/project" />
                <div className="sm:col-span-2">
                  <Field label="What it is" area={2} value={p.about} onChange={(about) => up({ about })} />
                </div>
              </div>
            )}
          />

          <Group
            title="Education"
            addLabel="Add education"
            items={r.schools}
            blank={{ degree: "", school: "", start: "", end: "", note: "" }}
            onChange={(schools) => set({ schools })}
            render={(s, up) => (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Degree or course" value={s.degree} onChange={(degree) => up({ degree })} />
                <Field label="School" value={s.school} onChange={(school) => up({ school })} />
                <Field label="Start" value={s.start} onChange={(start) => up({ start })} />
                <Field label="End" value={s.end} onChange={(end) => up({ end })} />
                <div className="sm:col-span-2">
                  <Field label="Note" value={s.note} onChange={(note) => up({ note })} placeholder="Grade, honours or focus area" />
                </div>
              </div>
            )}
          />

          <Group
            title="Skills"
            addLabel="Add a skill group"
            items={r.skills}
            blank={{ group: "", items: "" }}
            onChange={(skills) => set({ skills })}
            render={(s, up) => (
              <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
                <Field label="Group" value={s.group} onChange={(group) => up({ group })} placeholder="Languages" />
                <Field label="Skills" value={s.items} onChange={(items) => up({ items })} placeholder="TypeScript, JavaScript" />
              </div>
            )}
          />

          <details className="rb-group" open>
            <summary>More</summary>
            <Field label="Languages, certifications, awards (one per line)" area={3} value={r.extra} onChange={(extra) => set({ extra })} />
          </details>
        </form>

        {/* ── Preview ── */}
        <div className="rb-preview">
          <p className="rb-chrome mb-2 flex items-center justify-between text-xs text-muted">
            <span>Preview · A4</span>
            <span>In the print window, choose “Save as PDF”.</span>
          </p>
          <div ref={stage} className="rb-stage">
            <div className="rb-paper" style={{ zoom: scale }}>
              <Sheet r={r} look={look} />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
