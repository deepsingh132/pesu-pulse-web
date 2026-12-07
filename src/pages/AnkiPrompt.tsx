import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Sparkles,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
} from "../components/ui";
import { PortalAvailabilityNote } from "../components/PortalAvailabilityNote";
import { buildAnkiPrompt } from "../lib/ankiPrompt";

const STEPS = [
  {
    title: "Download the resource bundle",
    body: "In Study → Download resources, download the subject/ISA ZIP. Inside the subject folder you get SYLLABUS.md (the unit-wise PESU Academy syllabus) plus the slides, notes, question banks, Q&A and MCQ sets.",
  },
  {
    title: "Copy the prompt",
    body: "Fill in the subject, units and number of mock papers below, copy the prompt, then send it with the bundle attached. The prompt tells the AI to read SYLLABUS.md first and stay inside those units.",
  },
  {
    title: "Save one combined ZIP",
    body: "Best: a single ZIP containing cards.csv, a media/ folder and isa_papers.json with your mock ISA papers. Standalone isa_papers.json or a text-only CSV also imports if your AI cannot create a ZIP.",
  },
  {
    title: "Import into Pulse",
    body: "Go to Study → Import deck and choose the ZIP or JSON. Cards go to Study; mock papers appear in Study Buddy alongside deck-generated papers. Re-importing updates papers instead of duplicating them.",
  },
];

export function AnkiPromptPage() {
  const [subject, setSubject] = useState("");
  const [code, setCode] = useState("");
  const [isa, setIsa] = useState<1 | 2>(1);
  const [units, setUnits] = useState("Unit 1 and Unit 2");
  const [papers, setPapers] = useState<1 | 2 | 3>(3);
  const [copied, setCopied] = useState(false);

  const prompt = buildAnkiPrompt({ subject, code, isa, units, papers });

  function chooseIsa(value: 1 | 2) {
    setIsa(value);
    if (
      units === "Unit 1 and Unit 2" ||
      units === "Unit 3 and Unit 4"
    ) {
      setUnits(value === 1 ? "Unit 1 and Unit 2" : "Unit 3 and Unit 4");
    }
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const area = document.querySelector<HTMLTextAreaElement>("#anki-prompt");
      area?.select();
      document.execCommand("copy");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  }

  function downloadPrompt() {
    const blob = new Blob([prompt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `anki-isa-prompt-${isa === 1 ? "isa1" : "isa2"}-${papers}papers.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="space-y-5">
      <header>
        <Link
          to="/study"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" /> Study
        </Link>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
          <Sparkles className="size-3.5" /> AI deck + mock ISA builder
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Create an Anki deck + mock ISA papers with ChatGPT
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Download the subject/ISA bundle from Study → Download resources. It
          includes SYLLABUS.md, generated from the unit-wise syllabus on PESU
          Academy, plus your slides and notes. This page gives you a ready-to-
          paste prompt that turns that bundle into a deck and complete mock ISA
          papers Pulse can import — with strong, plausible distractors.
        </p>
        <PortalAvailabilityNote className="mt-3" />
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, index) => (
          <Card key={step.title} className="p-4">
            <span className="inline-flex size-7 items-center justify-center rounded-lg border border-sky/30 bg-sky/10 font-mono text-[11px] text-sky">
              {index + 1}
            </span>
            <p className="mt-2 text-xs font-semibold text-ink">{step.title}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {step.body}
            </p>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader
          title="Customise the prompt"
          subtitle="These values are inserted into the prompt below."
          icon={<FileSpreadsheet className="size-4" />}
        />
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          <Field label="Subject name">
            <Input
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="Data Structures"
              maxLength={120}
            />
          </Field>
          <Field label="Subject code">
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="UQ26CA652A"
              maxLength={32}
            />
          </Field>
          <Field label="Units in this ISA">
            <Input
              value={units}
              onChange={(event) => setUnits(event.target.value)}
              placeholder="Unit 1 and Unit 2"
              maxLength={160}
            />
          </Field>
          <div>
            <p className="mb-1.5 text-[11px] font-medium text-muted">ISA</p>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="ISA">
              {([1, 2] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={isa === value}
                  onClick={() => chooseIsa(value)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                    isa === value
                      ? "border-sky/50 bg-sky/10 text-ink"
                      : "border-line/70 text-muted hover:bg-elevated"
                  }`}
                >
                  <span className="font-semibold">ISA {value}</span>
                  <span className="ml-1 text-dim">
                    {value === 1 ? "Units 1–2" : "Units 3–4"}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-[11px] font-medium text-muted">
              Mock ISA papers included in the bundle
            </p>
            <div
              className="grid gap-2 sm:grid-cols-3"
              role="radiogroup"
              aria-label="Number of mock ISA papers"
            >
              {([1, 2, 3] as const).map((value) => {
                const setLabel =
                  value === 1 ? "Set A" : value === 2 ? "Sets A–B" : "Sets A–C";
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={papers === value}
                    onClick={() => setPapers(value)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                      papers === value
                        ? "border-lime/50 bg-lime/10 text-ink"
                        : "border-line/70 text-muted hover:bg-elevated"
                    }`}
                  >
                    <span className="font-semibold">
                      {value} paper{value === 1 ? "" : "s"}
                    </span>
                    <span className="ml-1 text-dim">{setLabel}</span>
                    {value === 3 ? (
                      <span className="ml-1 text-[10px] font-medium text-lime">
                        · Recommended
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-dim">
              {papers === 3
                ? "Recommended: three full sets (A/B/C) give better practice without bloating the ZIP."
                : "You can request up to three full sets in one combined ZIP."}
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Prompt"
          subtitle="Copy this into a new chat with the subject/ISA resource bundle attached."
          icon={<Sparkles className="size-4" />}
          action={
            <Badge tone="sky">
              {papers} mock ISA paper{papers === 1 ? "" : "s"}
            </Badge>
          }
        />
        <div className="space-y-3 p-4">
          <textarea
            id="anki-prompt"
            readOnly
            value={prompt}
            rows={40}
            className="w-full resize-y rounded-xl border border-line bg-elevated/60 p-3 font-mono text-[11px] leading-relaxed text-ink outline-none focus:border-sky/60"
            aria-label="AI deck and mock ISA paper generation prompt"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => void copyPrompt()}>
              {copied ? (
                <>
                  <Check className="size-3.5" /> Copied
                </>
              ) : (
                <>
                  <Copy className="size-3.5" /> Copy prompt
                </>
              )}
            </Button>
            <Button variant="secondary" onClick={downloadPrompt}>
              <Download className="size-3.5" /> Download .txt
            </Button>
            <Link to="/study">
              <Button variant="secondary">
                <Upload className="size-3.5" /> Import the ZIP or JSON
              </Button>
            </Link>
          </div>
          <p className="text-[10px] leading-relaxed text-dim">
            Paste the prompt into ChatGPT, Claude or Gemini with the subject/ISA
            bundle attached. The prompt tells the AI to read SYLLABUS.md first,
            stay inside the bundle units, ground correct answers and model
            answers in your material, and write plausible but deliberately
            wrong distractors for MCQs. Pulse does not send your files to an AI
            provider from this page — you stay in control of the chat and the
            cost.
          </p>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Combined bundle format (recommended)"
          subtitle="One ZIP with cards.csv, media/ and isa_papers.json. A standalone isa_papers.json also imports."
          icon={<FileSpreadsheet className="size-4" />}
        />
        <div className="space-y-3 p-4">
          <pre className="overflow-x-auto rounded-xl border border-line bg-elevated/60 p-3 font-mono text-[10px] leading-relaxed text-muted">
{`UQ26CA652A-ISA1-bundle.zip
├── cards.csv
├── media/
│   └── unit1-growth-rates.svg
└── isa_papers.json`}
          </pre>
          <pre className="overflow-x-auto rounded-xl border border-line bg-elevated/60 p-3 font-mono text-[10px] leading-relaxed text-muted">
{`Front,Back,Tags,Media
"What does this diagram show? [media]","It shows the growth-rate classes.<br><br>Source: Class 4, slide 12","subject::ds isa::1 unit::1 type::1mark media::image topic::growth-rates source::class-4-p12","media/unit1-growth-rates.svg"`}
          </pre>
          <pre className="overflow-x-auto rounded-xl border border-line bg-elevated/60 p-3 font-mono text-[10px] leading-relaxed text-muted">
{`{
  "version": 1,
  "subject_code": "UQ26CA652A",
  "subject_title": "Data Structures",
  "isa": 1,
  "unit_titles": ["Unit 1 title", "Unit 2 title"],
  "papers": [
    {
      "set": "A",
      "title": "ISA 1 Mock Paper — Set A",
      "isa": 1,
      "duration_minutes": 60,
      "total_marks": 40,
      "questions": [
        {
          "id": "A-Q1", "type": "mcq", "marks": 1,
          "question": "...", "options": ["...", "...", "...", "..."],
          "answer_index": 2, "explanation": "...",
          "unit": 1, "topic": "...", "source": "Class 4, slide 12"
        },
        {
          "id": "A-Q21", "type": "long", "marks": 4,
          "question": "...", "model_answer": "...",
          "keywords": ["...", "...", "..."],
          "unit": 2, "topic": "...", "source": "Class 6, slide 9"
        }
      ]
    }
  ]
}`}
          </pre>
          <p className="text-[10px] leading-relaxed text-dim">
            Each mock paper has exactly 16 × 1-mark MCQs, 4 × 2-mark MCQs and
            4 × 4-mark long answers (24 questions, 40 marks, 60 minutes). Every
            MCQ has four distinct options and a 0-based{" "}
            <span className="font-mono">answer_index</span>. Correct answers
            and model answers stay grounded in your material; the AI may invent
            plausible near-miss distractors and must explain why the right
            option is right and the tempting distractor is wrong. The prompt
            asks for Sets A/B/C by default (`papers` array), and each set uses a
            unique <span className="font-mono">set</span> letter.
          </p>
          <p className="text-[10px] leading-relaxed text-dim">
            Quote CSV fields that contain commas, quotes or newlines. Use{" "}
            <span className="font-mono">&lt;br&gt;</span> for line breaks and{" "}
            <span className="font-mono">[media]</span> where the image/audio
            belongs. The Media cell can be blank. Tags are space-separated;
            keep subject, ISA, unit, type, topic, source and the optional{" "}
            <span className="font-mono">media::image</span> /{" "}
            <span className="font-mono">media::audio</span> tags.
          </p>
          <p className="text-[10px] leading-relaxed text-dim">
            Why one combined ZIP? The deck and mock papers share the same
            subject, ISA and unit scope, and you only upload once. Separate
            ZIPs are not recommended; import a standalone{" "}
            <span className="font-mono">isa_papers.json</span> only when you
            want mock papers without a deck.
          </p>
        </div>
      </Card>

      <p className="text-[11px] leading-relaxed text-dim">
        Prefer a smaller deck that is accurate over a huge deck full of invented
        facts. After importing, re-importing the same ZIP/JSON updates cards and
        mock papers instead of duplicating them, without resetting your review
        history.
      </p>
    </div>
  );
}
