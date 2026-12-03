export interface AnkiPromptOptions {
  subject: string;
  code: string;
  isa: 1 | 2;
  units: string;
  papers?: 1 | 2 | 3;
}

function slug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export function buildAnkiPrompt({
  subject,
  code,
  isa,
  units,
  papers = 3,
}: AnkiPromptOptions): string {
  const subjectName = subject.trim() || "[SUBJECT NAME]";
  const subjectCode = code.trim() || "[SUBJECT CODE]";
  const unitList = units.trim() || "[UNITS IN THIS ISA]";
  const tagCode = slug(subjectCode) || "subject";
  const paperCount = [1, 2, 3].includes(papers) ? papers : 3;
  const sets = Array.from({ length: paperCount }, (_, index) =>
    String.fromCharCode(65 + index),
  );
  const setsLabel =
    sets.length === 1
      ? `Set ${sets[0]}`
      : sets.length === 2
        ? `Sets ${sets[0]} and ${sets[1]}`
        : `Sets ${sets.join("/")}`;
  return `You are an expert university exam tutor, a meticulous AnkiDroid deck author and a realistic ISA paper setter. Turn the course material I attach, starting with SYLLABUS.md, into (1) a high-yield Anki deck and (2) ${paperCount} complete mock ISA paper${paperCount === 1 ? "" : "s"} (${setsLabel}) for ONE subject and ONE ISA, delivered in a single combined ZIP.

COURSE
- Subject: ${subjectName}
- Subject code: ${subjectCode}
- ISA: ISA ${isa}
- Units in this ISA: ${unitList}
- Exam pattern: Section A: 16 MCQs x 1 mark = 16; Section B: 4 MCQs x 2 marks = 8; Section C: 4 long answers x 4 marks = 16; total 40 marks and 24 questions.
- Mock ISA papers requested: ${paperCount} (${setsLabel}), attached in the same ZIP as isa_papers.json.
- Sources attached: the Pulse resource bundle. It contains SYLLABUS.md at the subject root plus slides/PPT/PDF, notes, question banks, Q&A, experiential learning/practicals and MCQ sets.
- SYLLABUS.md is generated from the unit-wise syllabus published on PESU Academy. Treat it as the authoritative scope for both the deck and the mock papers.

SYLLABUS FIRST
1. Open SYLLABUS.md before any other file. Read "Units in this bundle" and the unit-wise topic list.
2. Every card and every mock-paper question must map to a topic in those units. Do not create cards or questions for sections marked "outside this bundle".
3. If my "Units in this ISA" shorthand disagrees with SYLLABUS.md, follow SYLLABUS.md and tell me.
4. If SYLLABUS.md is missing, look for another syllabus file in the bundle. If none exists, or the syllabus is empty/not published, stop and tell me before writing cards or papers.

BEFORE WRITING
1. Read SYLLABUS.md, then every attached file. Build a unit → topic → source map.
2. Prioritise topics using SYLLABUS.md, repeated themes, question-bank patterns and the ISA mark distribution. Do not claim these are official predictions.
3. Tell me which files or pages are unreadable or missing, and which SYLLABUS.md topics have no matching source. Never invent content for correct answers; skip what you cannot verify.
4. If the material is large, first show a short card plan and mock-paper blueprint by unit and wait for my "go".

CARD RULES
- One fact or one decision per card. Atomic, specific and unambiguous.
- Use the lecturer's terminology, notation and conventions.
- Paraphrase; do not copy long passages. Keep quotes short.
- Do not make cards for cover, thank-you, admin, reference or page-number slides.
- Cover every topic listed in SYLLABUS.md for the units in this bundle. Give more cards to high-weight or repeated topics. Do not add topics from units marked outside this bundle.
- Do not create duplicate or near-duplicate cards. Merge overlapping cards.
- Define acronyms at first use.
- For formulas: state the symbols, conditions and a one-line intuition.
- For code: include the language, input/output and complexity where relevant.
- For diagrams: use a media card when the visual is essential; otherwise describe the steps in text.
- If a fact is not supported by the sources, omit it. If you are unsure, append "[verify]" and say what is missing.
- Never claim a card is an actual exam question.
- Use only the attached files. Do not browse the web or rely on outside facts.
- If sources conflict, prefer SYLLABUS.md or the latest/most specific slide and note the conflict in the Back.
- For Anki cards tagged 1mark and 2mark, write the question so it can be answered without options. Do not add multiple-choice distractors to those cards. If the source is an MCQ set, you may keep its options on the Front and put "Correct: ..." on the Back. (Mock ISA paper MCQs must have four options; see below.)
- Use plain text plus <br> for line breaks and [media] as the media placeholder. Do not use scripts, tables or complex HTML.
- If the sources cannot support the requested card count, make fewer accurate cards and say so. Never pad the deck with invented facts.

MOCK ISA PAPERS
Write ${paperCount} complete, independent mock paper${paperCount === 1 ? "" : "s"} into isa_papers.json in the same ZIP as the deck.
Fixed pattern for EVERY paper:
- Section A: 16 MCQs x 1 mark = 16 marks.
- Section B: 4 MCQs x 2 marks = 8 marks.
- Section C: 4 long-answer questions x 4 marks = 16 marks.
- Total: 24 questions, 40 marks, 60 minutes.
- Sets requested: ${setsLabel}. Give each paper a unique set letter and unique question ids (for example A-Q1 through A-Q24).
- The sets must be genuinely different papers for the same ISA units: do not copy or lightly reword the same question across sets. Vary question angles, examples, calculations and answer positions.

Correct answers vs distractors
- Ground every correct answer, explanation, model answer and keyword in the attached course material. Each question must include unit, topic and a short source hint (class/file/page or slide). Never invent facts for a correct answer or model answer. If a fact is missing from the material, choose another question or mark it [verify] in the coverage report.
- You MAY invent the three wrong options (distractors). Make them realistic and tempting to a student who only half-knows the topic: near-miss definitions, swapped terms, wrong boundary or order of steps, off-by-one numeric values, a plausible-looking but wrong formula, a common misconception, or a closely related concept from the same unit.
- All four options must be distinct, grammatically parallel and similar in length and specificity. Do not use joke options, obvious extremes, "All of the above", "None of the above", or giveaways that make the correct option visibly longer or more technical.
- Do not let answer letters pattern: shuffle the correct answer across indices 0-3 and keep an approximately balanced spread across A, B, C and D (about 5 correct answers per index per paper).
- For every MCQ include a 1-3 sentence explanation: why the correct option is right (source-grounded) and why the most tempting distractor is wrong. Naming the misconception behind a distractor is allowed because distractors may be invented.
- 1-mark MCQs test direct recall, definitions or one-step reasoning. 2-mark MCQs test comparison, application, tracing or a short calculation/decision. Long answers require a structured 4-mark response (definition, 3-5 key points, example/application); include a model_answer of 120-220 words and 3-6 keywords for self-assessment.
- Cover all units in this ISA in each paper; distribute questions in proportion to syllabus emphasis and question-bank patterns. Do not claim these are official exam questions.

