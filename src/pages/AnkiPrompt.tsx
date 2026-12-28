import {
  Archive,
  ArrowLeft,
  Check,
  ClipboardList,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { PortalAvailabilityNote } from "../components/PortalAvailabilityNote";
import { FileDropzone } from "../components/controls";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { buildAnkiPrompt, buildMockIsaPrompt } from "../lib/ankiPrompt";
import type { FlashcardImportResult } from "../lib/types";

type BuilderMode = "combined" | "papers";

const STEPS = [
  {
    short: "Download",
    title: "Download bundle",
    body: "Subject/ISA ZIP from Study → Download resources.",
  },
  {
    short: "Customise",
    title: "Customise prompt",
    body: "Pick subject, units, ISA and mock paper count.",
  },
  {
    short: "Generate",
    title: "Generate with AI",
    body: "Paste into your AI chat with the ZIP attached.",
  },
  {
    short: "Import",
    title: "Import into Pulse",
    body: "Study → Import deck adds cards + mock papers.",
  },
];

export function AnkiPromptPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const mode: BuilderMode =
    params.get("mode") === "papers" ? "papers" : "combined";
  const papersOnly = mode === "papers";
  const [subject, setSubject] = useState("");
  const [code, setCode] = useState("");
  const [isa, setIsa] = useState<1 | 2>(1);
  const [units, setUnits] = useState("Unit 1 and Unit 2");
  const [papers, setPapers] = useState<1 | 2 | 3>(3);
  const [copied, setCopied] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const isaInputRef = useRef<HTMLInputElement | null>(null);

  const prompt = papersOnly
    ? buildMockIsaPrompt({ subject, code, isa, units, papers })
    : buildAnkiPrompt({ subject, code, isa, units, papers });

  function chooseMode(next: BuilderMode) {
    const nextParams = new URLSearchParams(params);
    if (next === "papers") nextParams.set("mode", "papers");
    else nextParams.delete("mode");
    setParams(nextParams, { replace: true });
    setCopied(false);
    setImportStatus(null);
    setImportError(null);
  }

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
    link.download = `${papersOnly ? "mock-isa" : "anki-isa"}-prompt-${
      isa === 1 ? "isa1" : "isa2"
    }-${papers}papers.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importPapersOnly(file: File) {
    setImporting(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      if (subject.trim()) form.append("subject_title", subject.trim());
      if (code.trim()) form.append("subject_code", code.trim());
      const result = await api.postForm<FlashcardImportResult>(
        "/flashcards/import",
        form,
      );
      const created = result.papers_imported ?? 0;
      const updated = result.papers_updated ?? 0;
      if (!created && !updated) {
        throw new ApiError(
          0,
          "No importable mock ISA papers were found in that file.",
        );
      }
      const parts: string[] = [];
      if (created) parts.push(`${created} imported`);
      if (updated) parts.push(`${updated} updated`);
      const message = `Mock ISA papers: ${parts.join(", ")}.`;
      setImportStatus(message);
      toast.push(message, "success");
      toast.push("Open Study Buddy to take the imported mock paper.", "info");
      for (const warning of result.warnings ?? []) {
        toast.push(warning, "info");
      }
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not import this isa_papers.json file.";
      setImportError(message);
      toast.push(message, "error");
    } finally {
      setImporting(false);
    }
  }

  const inputClass =
    "h-9 w-full rounded-[10px] border border-line bg-elevated/50 px-3 text-[12px] text-ink outline-none transition placeholder:text-dim focus:border-lime/60";
  const labelClass =
    "mb-1.5 block text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim";

  return (
    <div className="space-y-2.5 lg:space-y-3">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/study"
            className="inline-flex items-center gap-1 text-[11px] leading-4 text-dim transition hover:text-ink"
          >
            <ArrowLeft className="size-3" aria-hidden="true" /> Study
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase leading-3 tracking-[0.12em] text-dim">
            <Sparkles className="size-3 text-sky" aria-hidden="true" />{" "}
            {papersOnly ? "AI mock ISA builder" : "AI deck + mock ISA builder"}
          </span>
        </div>
        <h1 className="mt-1 text-[24px] font-semibold leading-[30px] tracking-[-0.02em] text-ink sm:mt-1.5 sm:text-[30px] sm:leading-9">
          <span className="hidden sm:inline">
            {papersOnly
              ? "Create mock ISA papers"
              : "Create an Anki deck + mock ISA papers"}
          </span>
          <span className="sm:hidden">
            {papersOnly ? "Mock ISA papers builder" : "Anki deck + mock ISA builder"}
          </span>
        </h1>
        <p className="mt-1 max-w-2xl text-[12px] leading-4 text-muted sm:text-[13px] sm:leading-5">
          <span className="hidden sm:inline">
            {papersOnly
              ? "Turn a Study resource bundle into ready-to-import mock ISA papers with your AI chat."
              : "Turn a Study resource bundle into a ready-to-import deck and mock ISA papers with your AI chat."}
          </span>
          <span className="sm:hidden">
            {papersOnly
              ? "Bundle → ready-to-import mock ISA papers."
              : "Bundle → Anki deck + mock ISA papers."}
          </span>
        </p>
      </header>

      <PortalAvailabilityNote compact />

      <div className="hidden grid-cols-4 gap-3 lg:grid">
        {STEPS.map((step, index) => (
          <div
            key={step.title}
            className="flex h-[72px] items-center gap-2.5 rounded-[14px] border border-line bg-surface px-3"
          >
            <span className="inline-flex size-[22px] shrink-0 items-center justify-center rounded-lg bg-sky/10 text-[10px] font-medium leading-3 text-sky">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold leading-4 text-ink">
                {step.title}
              </p>
              <p className="mt-0.5 text-[10px] leading-[14px] text-dim">
                {index === 3 && papersOnly
                  ? "Study → Import file adds mock papers to Study Buddy."
                  : step.body}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-2 rounded-[14px] border border-line bg-surface px-3 py-2.5 lg:hidden">
        {STEPS.map((step, index) => (
          <div
            key={step.short}
            className="flex min-w-0 flex-col items-center gap-1.5 text-center"
          >
            <span className="inline-flex size-5 items-center justify-center rounded-full border border-line bg-elevated font-mono text-[9px] leading-3 text-dim">
              {index + 1}
            </span>
            <span className="truncate text-[10px] font-medium leading-3 text-muted">
              {step.short}
            </span>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,430px)_minmax(0,1fr)] lg:items-start">
        <section className="rounded-[14px] border border-line bg-surface p-3.5 lg:p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold leading-5 tracking-[-0.005em] text-ink">
                Configure
              </h2>
              <p className="mt-0.5 text-[11px] leading-[15px] text-dim">
                Values update the prompt live.
              </p>
            </div>
            <span className="shrink-0 text-[10px] leading-4 text-dim">
              Updates live
            </span>
          </div>

          <div className="mt-3 space-y-3">
            <div>
              <p className={labelClass}>Output</p>
              <div
                className="grid grid-cols-2 gap-2"
                role="radiogroup"
                aria-label="What to generate"
              >
                {(
                  [
                    {
                      key: "combined" as const,
                      title: "Deck + papers",
                      sub: "One combined ZIP",
                    },
                    {
                      key: "papers" as const,
                      title: "Mock papers only",
                      sub: "isa_papers.json only",
                    },
                  ]
                ).map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    role="radio"
                    aria-checked={mode === option.key}
                    onClick={() => chooseMode(option.key)}
                    className={`flex min-h-11 flex-col items-start justify-center rounded-[10px] border px-2.5 py-1.5 text-left transition ${
                      mode === option.key
                        ? "border-lime/40 bg-lime/10 text-ink"
                        : "border-line bg-elevated/30 text-muted hover:bg-elevated"
                    }`}
                  >
                    <span className="text-[11px] font-semibold leading-4">
                      {option.title}
                    </span>
                    <span className="text-[10px] leading-3 text-muted">
                      {option.sub}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[10px] leading-4 text-dim">
                {papersOnly
                  ? "No deck, cards.csv or media/ — papers import directly into Study Buddy."
                  : "Creates cards.csv, media/ and isa_papers.json together."}
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="block">
                <span className={labelClass}>Subject name</span>
                <input
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="Data Structures"
                  maxLength={120}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Subject code</span>
                <input
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="UQ26CA652A"
                  maxLength={32}
                  className={inputClass}
                />
              </label>
            </div>

            <label className="block">
              <span className={labelClass}>Units in this ISA</span>
              <input
                value={units}
                onChange={(event) => setUnits(event.target.value)}
                placeholder="Unit 1 and Unit 2"
                maxLength={160}
                className={inputClass}
              />
            </label>

            <div>
              <p className={labelClass}>ISA</p>
              <div
                className="grid grid-cols-2 gap-2"
                role="radiogroup"
                aria-label="ISA"
              >
                {([1, 2] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={isa === value}
                    onClick={() => chooseIsa(value)}
                    className={`h-9 rounded-[10px] border px-3 text-left text-[11px] font-semibold transition ${
                      isa === value
                        ? "border-sky/40 bg-sky/10 text-ink"
                        : "border-line bg-elevated/30 text-muted hover:bg-elevated"
                    }`}
                  >
                    ISA {value}
                    <span className="ml-1.5 text-[10px] font-normal text-muted">
                      {value === 1 ? "Units 1–2" : "Units 3–4"}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className={labelClass}>Mock ISA papers</p>
              <div
                className="grid grid-cols-3 gap-2"
                role="radiogroup"
                aria-label="Number of mock ISA papers"
              >
                {([1, 2, 3] as const).map((value) => {
                  const setLabel =
                    value === 1
                      ? "Set A"
                      : value === 2
                        ? "Sets A–B"
                        : "Sets A–C";
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={papers === value}
                      onClick={() => setPapers(value)}
                      className={`flex min-h-11 flex-col items-start justify-center rounded-[10px] border px-2.5 py-1.5 text-left transition ${
                        papers === value
                          ? "border-lime/40 bg-lime/10 text-ink"
                          : "border-line bg-elevated/30 text-muted hover:bg-elevated"
                      }`}
                    >
                      <span className="text-[11px] font-semibold leading-4">
                        {value} paper{value === 1 ? "" : "s"}
                      </span>
                      <span className="text-[10px] leading-3 text-muted">
                        {setLabel}
                      </span>
                      {value === 3 ? (
                        <span className="mt-0.5 text-[9px] font-semibold leading-3 text-lime">
                          Recommended
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[10px] leading-4 text-dim">
                {papers === 3
                  ? papersOnly
                    ? "Three sets give better practice without bloating the JSON."
                    : "Three sets give better practice without a bloated ZIP."
                  : papersOnly
                    ? "You can request up to three full sets in one isa_papers.json."
                    : "You can request up to three full sets in one combined ZIP."}
              </p>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
          <div className="flex items-start justify-between gap-3 px-3.5 pb-2.5 pt-3.5 lg:px-4 lg:pb-2.5 lg:pt-3.5">
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border border-sky/24 bg-sky/10 text-sky">
                <Sparkles className="size-3" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold leading-5 tracking-[-0.005em] text-ink">
                  Prompt
                </h2>
                <p className="mt-0.5 text-[11px] leading-[15px] text-dim">
                  Copy into a new chat with the bundle attached.
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center rounded-full border border-sky/30 bg-sky/10 px-2 py-0.5 text-[10px] font-medium leading-4 text-sky">
              {papers} mock ISA paper{papers === 1 ? "" : "s"}
            </span>
          </div>

          <div className="px-3.5 pb-3.5 lg:px-4 lg:pb-4">
            <textarea
              id="anki-prompt"
              readOnly
              value={prompt}
              rows={10}
              className="w-full resize-y rounded-[10px] border border-line bg-canvas/50 p-3 font-mono text-[10px] leading-4 text-muted outline-none focus:border-lime/50"
              aria-label={
                papersOnly
                  ? "Mock ISA papers generation prompt"
                  : "AI deck and mock ISA paper generation prompt"
              }
            />

            {papersOnly ? (
              <FileDropzone
                inputRef={isaInputRef}
                inputId="anki-import-file"
                inputLabel="Choose isa_papers.json to import"
                accept=".json,application/json"
                title="Drop isa_papers.json here or browse"
                formats=".json · generated from the prompt above"
                hint="Up to 25 MB · checked before import"
                disabled={importing}
                className="mt-3"
                onFile={(file) => void importPapersOnly(file)}
              />
            ) : null}

            <div className="mt-3 hidden items-center gap-2 lg:flex">
              <button
                type="button"
                onClick={() => void copyPrompt()}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] bg-lime px-3.5 text-[12px] font-semibold leading-4 text-on-primary transition hover:bg-primary-hover"
              >
                {copied ? (
                  <>
                    <Check className="size-3.5" aria-hidden="true" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" aria-hidden="true" /> Copy prompt
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={downloadPrompt}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-line bg-elevated px-3 text-[12px] font-medium leading-4 text-ink transition hover:bg-hover"
              >
                <Download className="size-3.5" aria-hidden="true" /> Download
                .txt
              </button>
              {papersOnly ? (
                <button
                  type="button"
                  onClick={() => isaInputRef.current?.click()}
                  disabled={importing}
                  className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-[10px] text-[11px] font-semibold text-success transition hover:underline disabled:opacity-50"
                >
                  {importing ? (
                    <Loader2
                      className="size-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Upload className="size-3.5" aria-hidden="true" />
                  )}
                  {importing ? "Importing…" : "Import isa_papers.json"}
                </button>
              ) : (
                <Link
                  to="/study"
                  className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-medium text-muted transition hover:text-ink"
                >
                  <Upload className="size-3" aria-hidden="true" /> Import ZIP or
                  JSON
                </Link>
              )}
            </div>

            <div className="mt-3 space-y-2 lg:hidden">
              <button
                type="button"
                onClick={() => void copyPrompt()}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[10px] bg-lime px-4 text-[12px] font-semibold leading-4 text-on-primary transition hover:bg-primary-hover"
              >
                {copied ? (
                  <>
                    <Check className="size-4" aria-hidden="true" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="size-4" aria-hidden="true" /> Copy prompt
                  </>
                )}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={downloadPrompt}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-line bg-elevated px-2 text-[11px] font-medium leading-4 text-ink transition hover:bg-hover"
                >
                  <Download className="size-3.5 shrink-0" aria-hidden="true" />
                  Download .txt
                </button>
                {papersOnly ? (
                  <button
                    type="button"
                    onClick={() => isaInputRef.current?.click()}
                    disabled={importing}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-lime/30 bg-lime/10 px-2 text-[11px] font-semibold leading-4 text-success transition disabled:opacity-50"
                  >
                    {importing ? (
                      <Loader2
                        className="size-3.5 shrink-0 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Upload className="size-3.5 shrink-0" aria-hidden="true" />
                    )}
                    Import .json
                  </button>
                ) : (
                  <Link
                    to="/study"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-line bg-elevated px-2 text-[11px] font-medium leading-4 text-muted transition hover:bg-hover hover:text-ink"
                  >
                    <Upload className="size-3.5 shrink-0" aria-hidden="true" />
                    Import ZIP or JSON
                  </Link>
                )}
              </div>
            </div>

            <p className="mt-2.5 text-[10px] leading-4 text-dim">
              {papersOnly
                ? "Paste into ChatGPT, Claude or Gemini with the bundle attached to produce isa_papers.json — nothing is sent from this page."
                : "Paste into ChatGPT, Claude or Gemini with the bundle attached — nothing is sent from this page."}
            </p>

            {importStatus ? (
              <p
                role="status"
                className="mt-2 rounded-[10px] border border-lime/24 bg-lime/10 px-2.5 py-2 text-[10px] leading-4 text-success"
              >
                {importStatus}{" "}
                <Link to="/study-buddy" className="font-semibold underline">
                  Open Study Buddy
                </Link>
              </p>
            ) : null}
            {importError ? (
              <p role="alert" className="mt-2 text-[10px] leading-4 text-danger">
                {importError}
              </p>
            ) : null}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
        <div className="flex items-start justify-between gap-3 px-3.5 pb-2.5 pt-3.5 lg:px-4 lg:pb-2.5 lg:pt-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold leading-5 tracking-[-0.005em] text-ink">
                {papersOnly ? "Standalone import format" : "Bundle format"}
              </h2>
              <span className="inline-flex items-center rounded-full border border-lime/30 bg-lime/10 px-2 py-0.5 text-[10px] font-medium leading-4 text-lime">
                {papersOnly ? "Papers only" : "Recommended"}
              </span>
            </div>
            <p className="mt-0.5 max-w-2xl text-[11px] leading-[15px] text-dim">
              {papersOnly
                ? "One standalone isa_papers.json — no ZIP, cards.csv or media/ needed."
                : "One ZIP — recommended. A standalone isa_papers.json also imports."}
            </p>
          </div>
        </div>

        {papersOnly ? (
          <>
            <div className="hidden grid-cols-3 gap-2.5 px-4 pb-4 lg:grid">
              <div className="rounded-[10px] border border-line/70 bg-canvas/40 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold leading-4 text-ink">
                  <FileText className="size-3.5 text-sky" aria-hidden="true" />
                  isa_papers.json
                </p>
                <p className="mt-1.5 font-mono text-[10px] leading-4 text-muted">
                  &quot;version&quot;: 1, &quot;isa&quot;: {isa}
                </p>
                <p className="font-mono text-[10px] leading-4 text-muted">
                  &quot;papers&quot;: [{Array.from({ length: papers }, (_, i) => `"${String.fromCharCode(65 + i)}"`).join(", ")}]
                </p>
                <p className="mt-1 text-[10px] leading-4 text-dim">
                  Root object with subject_code, subject_title, unit_titles and
                  papers.
                </p>
              </div>

              <div className="rounded-[10px] border border-line/70 bg-canvas/40 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold leading-4 text-ink">
                  <ClipboardList
                    className="size-3.5 text-sky"
                    aria-hidden="true"
                  />
                  Each paper
                </p>
                <p className="mt-1.5 text-[10px] leading-4 text-muted">
                  16 × 1-mark MCQs, 4 × 2-mark MCQs, 4 × 4-mark long answers.
                </p>
                <p className="mt-1 text-[10px] leading-4 text-dim">
                  24 questions, 40 marks, 60 minutes per set. Unique set letters;
                  0-based answer_index.
                </p>
              </div>

              <div className="rounded-[10px] border border-line/70 bg-canvas/40 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold leading-4 text-ink">
                  <Upload className="size-3.5 text-sky" aria-hidden="true" />
                  Import in Study
                </p>
                <p className="mt-1.5 text-[10px] leading-4 text-muted">
                  Study → Add deck → Import file → choose isa_papers.json.
                </p>
                <p className="mt-1 text-[10px] leading-4 text-dim">
                  Papers appear in Study Buddy. Re-importing updates them in
                  place.
                </p>
              </div>
            </div>

            <div className="space-y-2 px-3.5 pb-3.5 lg:hidden">
              <div className="flex items-start gap-2.5 rounded-[10px] border border-line/70 bg-canvas/40 p-2.5">
                <span className="flex shrink-0 items-center gap-1 rounded-md border border-line bg-elevated px-2 py-1 font-mono text-[10px] leading-3 text-ink">
                  <FileText className="size-3 text-sky" aria-hidden="true" />
                  isa_papers.json
                </span>
                <p className="text-[10px] leading-4 text-dim">
                  version 1 · isa {isa} · {papers} set
                  {papers === 1 ? "" : "s"} · {papers * 24} Qs, {papers * 40}{" "}
                  marks total
                </p>
              </div>
              <div className="flex items-start gap-2.5 rounded-[10px] border border-line/70 bg-canvas/40 p-2.5">
                <span className="flex shrink-0 items-center gap-1 rounded-md border border-line bg-elevated px-2 py-1 font-mono text-[10px] leading-3 text-ink">
                  <ClipboardList
                    className="size-3 text-sky"
                    aria-hidden="true"
                  />
                  papers[]
                </span>
                <p className="text-[10px] leading-4 text-dim">
                  16×1 + 4×2 MCQs + 4×4 long = 24 Qs, 40 marks, 60 min each ·
                  0-based answer_index
                </p>
              </div>
              <div className="flex items-start gap-2.5 rounded-[10px] border border-line/70 bg-canvas/40 p-2.5">
                <span className="flex shrink-0 items-center gap-1 rounded-md border border-line bg-elevated px-2 py-1 font-mono text-[10px] leading-3 text-ink">
                  <Upload className="size-3 text-sky" aria-hidden="true" />
                  Import
                </span>
                <p className="text-[10px] leading-4 text-dim">
                  Study → Import file → isa_papers.json → take it in Study Buddy
                </p>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="hidden grid-cols-3 gap-2.5 px-4 pb-4 lg:grid">
              <div className="rounded-[10px] border border-line/70 bg-canvas/40 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold leading-4 text-ink">
                  <Archive className="size-3.5 text-sky" aria-hidden="true" /> ZIP
                  structure
                </p>
                <pre className="mt-2 whitespace-pre-wrap font-mono text-[10px] leading-4 text-dim">
{`UQ26CA652A-ISA1-bundle.zip
├── cards.csv
├── media/
└── isa_papers.json`}
                </pre>
              </div>

              <div className="rounded-[10px] border border-line/70 bg-canvas/40 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold leading-4 text-ink">
                  <FileSpreadsheet
                    className="size-3.5 text-sky"
                    aria-hidden="true"
                  />
                  cards.csv
                </p>
                <p className="mt-1.5 font-mono text-[10px] leading-4 text-muted">
                  Front, Back, Distractors, Tags, Media
                </p>
                <p className="mt-1 text-[10px] leading-4 text-dim">
                  Quote fields with commas/quotes; tags are space-separated. Distractors = 3 same-topic wrong options separated by ||. Use{" "}
                  <span className="font-mono">&lt;br&gt;</span> for breaks and{" "}
                  <span className="font-mono">[media]</span> for assets.
                </p>
              </div>

              <div className="rounded-[10px] border border-line/70 bg-canvas/40 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold leading-4 text-ink">
                  <FileText className="size-3.5 text-sky" aria-hidden="true" />
                  isa_papers.json
                </p>
                <p className="mt-1.5 font-mono text-[10px] leading-4 text-muted">
                  &quot;version&quot;: 1, &quot;isa&quot;: 1
                </p>
                <p className="font-mono text-[10px] leading-4 text-muted">
                  &quot;papers&quot;: [&quot;A&quot;, &quot;B&quot;, &quot;C&quot;]
                </p>
                <p className="mt-1 text-[10px] leading-4 text-dim">
                  16×1 + 4×2 MCQs + 4×4 long = 24 Qs, 40 marks, 60 min. 0-based
                  answer_index.
                </p>
              </div>
            </div>

            <div className="space-y-2 px-3.5 pb-3.5 lg:hidden">
              <div className="flex items-start gap-2.5 rounded-[10px] border border-line/70 bg-canvas/40 p-2.5">
                <span className="flex shrink-0 items-center gap-1 rounded-md border border-line bg-elevated px-2 py-1 font-mono text-[10px] leading-3 text-ink">
                  <FileSpreadsheet
                    className="size-3 text-sky"
                    aria-hidden="true"
                  />
                  cards.csv
                </span>
                <p className="text-[10px] leading-4 text-dim">
                  Front, Back, Distractors, Tags, Media · use{" "}
                  <span className="font-mono">&lt;br&gt;</span> for breaks and{" "}
                  <span className="font-mono">[media]</span> for assets
                </p>
              </div>
              <div className="flex items-start gap-2.5 rounded-[10px] border border-line/70 bg-canvas/40 p-2.5">
                <span className="flex shrink-0 items-center gap-1 rounded-md border border-line bg-elevated px-2 py-1 font-mono text-[10px] leading-3 text-ink">
                  <FolderOpen className="size-3 text-sky" aria-hidden="true" />
                  media/
                </span>
                <p className="text-[10px] leading-4 text-dim">
                  Optional images or audio referenced from{" "}
                  <span className="font-mono">[media]</span>
                </p>
              </div>
              <div className="flex items-start gap-2.5 rounded-[10px] border border-line/70 bg-canvas/40 p-2.5">
                <span className="flex shrink-0 items-center gap-1 rounded-md border border-line bg-elevated px-2 py-1 font-mono text-[10px] leading-3 text-ink">
                  <FileText className="size-3 text-sky" aria-hidden="true" />
                  isa_papers.json
                </span>
                <p className="text-[10px] leading-4 text-dim">
                  {papers} set{papers === 1 ? "" : "s"} · {papers * 24} Qs,{" "}
                  {papers * 40} marks, 60 min each · 0-based answer_index
                </p>
              </div>
            </div>
          </>
        )}
      </section>

      <p className="text-[11px] leading-4 text-dim">
        {papersOnly
          ? "Prefer accurate, source-grounded papers over volume. Re-importing updates mock papers in place without resetting anything."
          : "Prefer a smaller accurate deck over a huge invented one. Re-importing updates cards and papers without resetting review history."}
      </p>
    </div>
  );
}
