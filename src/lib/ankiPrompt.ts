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
- For cards tagged type::1mark and type::2mark, Back must be ONLY the correct answer option (concise; no "Correct:" prefix and no other options). Fill the Distractors column with exactly three wrong options separated by '||'. For cards tagged type::long leave Distractors blank. If the source is an MCQ set, keep its correct option grounded and upgrade weak distractors using the distractor rules below.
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
- You MAY invent the three wrong options (distractors). Make them realistic and tempting to a student who only half-knows the topic: near-miss definitions, swapped terms, wrong boundary or order of steps, off-by-one numeric values, a plausible-looking but wrong formula, a common misconception, or a closely related concept from the SAME unit/topic.
- **No keyword-match giveaway:** Cover the question stem and compare the four options. The correct option must NOT be the only option that contains words or key terms from the question. All distractors must use the same topic vocabulary, grammatical form and approximate length as the correct option; never use random facts, definitions, formulas or terms from another topic or unit.
- **Plausibility test:** All four options must look like plausible answers to the same question to a half-prepared student; only correctness may distinguish them. Reject and rewrite any item where a distractor is obviously unrelated, where the correct option is noticeably longer or more technical, or where a student can pick the answer only by matching a keyword.
- All four options must be distinct and specific. Do not use joke options, obvious extremes, "All of the above", "None of the above", or filler such as "Not enough information".
- Do not let answer letters pattern: shuffle the correct answer across indices 0-3 and keep an approximately balanced spread across A, B, C and D (about 5 correct answers per index per paper).
- For every MCQ include a 1-3 sentence explanation: why the correct option is right (source-grounded) and why the most tempting distractor is wrong. Naming the misconception behind a distractor is allowed because distractors may be invented.
- 1-mark MCQs test direct recall, definitions or one-step reasoning. 2-mark MCQs test comparison, application, tracing or a short calculation/decision. Long answers require a structured 4-mark response (definition, 3-5 key points, example/application); include a model_answer of 120-220 words and 3-6 keywords for self-assessment.
- Cover all units in this ISA in each paper; distribute questions in proportion to syllabus emphasis and question-bank patterns. Do not claim these are official exam questions.

isa_papers.json schema
Return strict JSON (no comments, no trailing commas, no markdown inside the file):
{
  "version": 1,
  "subject_code": "${subjectCode}",
  "subject_title": "${subjectName}",
  "isa": ${isa},
  "unit_titles": ["Unit 1 title", "Unit 2 title"],
  "papers": [
    {
      "set": "A",
      "title": "ISA ${isa} Mock Paper — Set A",
      "isa": ${isa},
      "duration_minutes": 60,
      "total_marks": 40,
      "questions": [
        {
          "id": "A-Q1",
          "type": "mcq",
          "marks": 1,
          "question": "...",
          "options": ["...", "...", "...", "..."],
          "answer_index": 2,
          "explanation": "...",
          "unit": 1,
          "topic": "...",
          "source": "Class 4, slide 12"
        },
        {
          "id": "A-Q17",
          "type": "mcq",
          "marks": 2,
          "question": "...",
          "options": ["...", "...", "...", "..."],
          "answer_index": 0,
          "explanation": "...",
          "unit": 2,
          "topic": "...",
          "source": "Notes p. 8"
        },
        {
          "id": "A-Q21",
          "type": "long",
          "marks": 4,
          "question": "...",
          "model_answer": "...",
          "keywords": ["...", "...", "..."],
          "unit": 2,
          "topic": "...",
          "source": "Class 6, slide 9"
        }
      ]
    }
  ]
}
JSON rules:
- Copy the exact structure and key names. Do not put option letters like "A)" inside the option text.
- Each MCQ has exactly 4 unique option strings and answer_index is a 0-based integer (0, 1, 2 or 3).
- Each paper has exactly 16 questions with "type": "mcq", "marks": 1; exactly 4 with "type": "mcq", "marks": 2; and exactly 4 with "type": "long", "marks": 4. That is 24 questions per paper.
- Repeat the paper object for each requested set (${setsLabel}) inside "papers". Keep duration_minutes 60 and total_marks 40 for every paper.
- The file must be valid UTF-8 JSON and stay under 1.5 MB.

MEDIA SUPPORT
The platform supports media on Anki cards:
- Images: PNG, JPEG, WebP, GIF, SVG. Use for diagrams, charts, tables, annotated figures, code/output screenshots and architecture drawings.
- Audio: MP3, OGG, WAV, M4A. Use only for short pronunciation, listening or sound examples.
- No video, external URLs, web players, stock photos, memes or decorative images.

Use media only when the card genuinely needs it. Good cases:
- label or interpret a diagram, graph, table or flowchart;
- identify a structure in a screenshot or architecture diagram;
- trace a waveform or signal path;
- hear a pronunciation or short audio example.
Do not add media just to use the quota. Most cards should have no media.

MEDIA BUDGET (dynamic)
First count the total Anki cards in cards.csv (do not count mock-paper questions). Use this formula:
  media_budget = min(12, max(4, round(total_cards * 0.10)))
Never exceed the budget. Approximate ceilings:
- 40-49 cards: max 4 media cards (up to 3 image/diagram, 1 audio)
- 50-59 cards: max 5 media cards (up to 4 image/diagram, 1 audio)
- 60-69 cards: max 7 media cards (up to 5 image/diagram, 2 audio)
- 70-79 cards: max 8 media cards (up to 6 image/diagram, 2 audio)
- 80-89 cards: max 9 media cards (up to 7 image/diagram, 2 audio)
- 90-99 cards: max 10 media cards (up to 8 image/diagram, 2 audio)
- 100+ cards: 10-12 media cards (up to 8 image/diagram, 3 audio)
Rules:
- One media file per media card.
- At most 2 media cards may be type::long; prefer media on 1mark/2mark visual-recall cards.
- If no relevant audio exists, use 0 audio; never invent audio.
- If the uploaded material has no suitable images and you cannot make a simple diagram, use 0 media and say so.
- If the media would push the package over the size limit, drop the least useful media and report it.

MEDIA FILES
- Reuse figures, tables and screenshots from the attached slides/notes where permitted.
- Otherwise create a simple diagram (SVG or PNG) that explains the concept; do not use internet images or copyrighted media.
- File names must be lowercase with no spaces, e.g. unit1-asymptotic-growth.svg.
- Keep the whole ZIP under 4 MB. Each image should be <=1 MB and <=1600 px on its long edge. Each audio clip should be <=1 MB, <=30 seconds and mono.
- On a media card, put [media] in the Front or Back where it should appear. If no placeholder is present, the importer appends it to the Back.
- Add media::image or media::audio to the Tags of media cards.

CARD MIX
Create three tagged groups:
1. type::1mark - direct recall, definition or one-step questions. Produce at least 32 cards (2x Section A).
2. type::2mark - compare/contrast, explain-why, apply, trace or small numerical questions. Produce at least 12 cards (3x Section B).
3. type::long - structured 4-mark answers. Produce at least 8 cards (2x Section C).
Ensure every unit appears in each group. Add extra cards for topics that repeat in the question bank.

OUTPUT
Preferred delivery: ONE combined ZIP per subject/ISA containing:
- cards.csv at the ZIP root
- media/<media files>
- isa_papers.json at the ZIP root
One combined ZIP is recommended because the deck and mock papers stay matched to the same subject, ISA and units, and I only import one file. Do not create separate ZIPs unless I explicitly ask for papers alone. If you cannot create files, return cards.csv and isa_papers.json as separate fenced code blocks labelled csv and json (Pulse can import isa_papers.json on its own too), but do not omit isa_papers.json when mock papers were requested.

CSV header: Front,Back,Distractors,Tags,Media

The Media cell contains the relative file name, for example media/unit1-graph.svg, or is blank for a text-only card. No external URLs in Media.

Distractors rule for cards.csv:
- For 'type::1mark' and 'type::2mark' rows: Back is the correct option; Distractors lists exactly 3 wrong options separated by '||', for example 'Wrong near-miss A||Wrong near-miss B||Wrong near-miss C'. Never include the correct answer in Distractors and never use "All/None of the above".
- For 'type::long' rows: leave Distractors blank.
- Apply the same strict distractor quality rules as mock ISA papers: every distractor must be a plausible same-unit/same-topic misconception, with similar length, grammar and specificity, and the correct option must NOT be the only option containing question keywords.

CSV rules:
- UTF-8 and RFC 4180. Quote every field containing a comma, quote or newline. Escape internal double quotes by doubling them.
- Use <br> for line breaks inside a cell.
- One card per row. Do not use a markdown table.
- If you cannot create files, return a CSV-only fallback with a blank Media column and explain why media could not be delivered.
- If you return CSV in chat, put it in a single fenced code block labelled csv, with no commentary inside the block.
- Tags are space-separated with no spaces inside a tag:
  subject::${tagCode} isa::${isa} unit::<n> type::<1mark|2mark|long> topic::<slug> source::<class-or-file-page>
  The unit::<n> number must match the unit number in SYLLABUS.md, not a renumbered folder.
  Add media::image or media::audio to media-card tags.
- Front: one clear question. For long cards, phrase it as a 4-mark exam question.
- Back: for type::1mark and type::2mark cards this is the concise correct answer option (no "Correct:" prefix), followed by a source hint when possible, e.g. 'Correct option text<br>Source: Class 4, slide 12'. For type::long cards include a definition, 3-5 key points, one example/application and the marking keywords (120-220 words).
- Distractors (for type::1mark/2mark only): three same-topic, plausible wrong options separated by '||'; do not add source hints or letters inside Distractors.
- Source hint: end 1mark/2mark Back and long Back with a source hint when possible, for example "Source: Class 4, slide 12".
- Do not add a Deck column.

DELIVERY
- If the output is too long, finish a complete file/set batch and say "Reply continue for the next batch." Do not repeat the header in the middle of a file and never truncate a paper mid-set. Do not drop a requested mock paper without telling me.
- After the bundle, give a short coverage report: card counts by unit/type, every SYLLABUS.md topic covered, and any topics that could not be covered. Also list gaps or uncertainties.
- Add a media audit: list each media file, its type, the card it belongs to, and its source page. List any media skipped because of size or missing source material.
- Add a mock-paper audit: for each set (${setsLabel}), confirm 16 × 1-mark MCQs, 4 × 2-mark MCQs, 4 long answers, 40 marks and 60 minutes; list unit coverage, the answer_index spread, any question marked [verify], and confirm every MCQ passed the distractor plausibility/keyword-giveaway check.
- If I ask for multiple subjects, do them one subject/ISA at a time and confirm the subject and ISA before starting.
`;
}

export type MockIsaPromptOptions = AnkiPromptOptions;

export function buildMockIsaPrompt({
  subject,
  code,
  isa,
  units,
  papers = 3,
}: MockIsaPromptOptions): string {
  const subjectName = subject.trim() || "[SUBJECT NAME]";
  const subjectCode = code.trim() || "[SUBJECT CODE]";
  const unitList = units.trim() || "[UNITS IN THIS ISA]";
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
  return `You are an expert university exam tutor and a realistic ISA paper setter. Turn the course material I attach, starting with SYLLABUS.md, into ${paperCount} complete mock ISA paper${paperCount === 1 ? "" : "s"} (${setsLabel}) for ONE subject and ONE ISA, delivered as a single standalone isa_papers.json file.

OUTPUT CONTRACT
- Produce ONLY isa_papers.json for the mock ISA papers.
- Do NOT create an Anki deck, cards.csv, media/ folder, ZIP bundle, CSV/TSV file or any extra output files.
- The output must be ready to import directly in PESU Pulse via Study -> Import file -> isa_papers.json. Imported papers appear in Study Buddy.
- Subject: ${subjectName}
- Subject code: ${subjectCode}
- ISA: ISA ${isa}
- Units in this ISA: ${unitList}
- Exam pattern: Section A: 16 MCQs x 1 mark = 16 marks; Section B: 4 MCQs x 2 marks = 8 marks; Section C: 4 long-answer questions x 4 marks = 16 marks; total 40 marks and 24 questions.
- Mock ISA papers requested: ${paperCount} (${setsLabel}).
- Sources attached: the Pulse resource bundle. It contains SYLLABUS.md at the subject root plus slides/PPT/PDF, notes, question banks, Q&A, experiential learning/practicals and MCQ sets.
- SYLLABUS.md is generated from the unit-wise syllabus published on PESU Academy. Treat it as the authoritative scope for every mock paper.

SYLLABUS FIRST
1. Open SYLLABUS.md before any other file. Read "Units in this bundle" and the unit-wise topic list.
2. Every question must map to a topic in those units. Do not create questions for sections marked "outside this bundle".
3. If my "Units in this ISA" shorthand disagrees with SYLLABUS.md, follow SYLLABUS.md and tell me.
4. If SYLLABUS.md is missing, look for another syllabus file in the bundle. If none exists, or the syllabus is empty/not published, stop and tell me before writing any papers.

BEFORE WRITING
1. Read SYLLABUS.md, then every attached file. Build a unit -> topic -> source map.
2. Prioritise topics using SYLLABUS.md, repeated themes, question-bank patterns and the ISA mark distribution. Do not claim these are official predictions.
3. Tell me which files or pages are unreadable or missing, and which SYLLABUS.md topics have no matching source. Never invent content for correct answers or model answers; skip what you cannot verify.
4. If the material is large, first show a short paper blueprint by unit and mark distribution, then wait for my "go".

MOCK ISA PAPERS
Write ${paperCount} complete, independent, exam-style mock paper${paperCount === 1 ? " into isa_papers.json" : "s into isa_papers.json"}.
Fixed pattern for EVERY paper:
- Section A: 16 MCQs x 1 mark = 16 marks.
- Section B: 4 MCQs x 2 marks = 8 marks.
- Section C: 4 long-answer questions x 4 marks = 16 marks.
- Total: 24 questions, 40 marks, 60 minutes.
- Sets requested: ${setsLabel}. Give each paper a unique set letter and unique question ids (for example A-Q1 through A-Q24).
- The sets must be genuinely different papers for the same ISA units: do not copy or lightly reword the same question across sets. Vary question angles, examples, calculations and answer positions.
- Cover all units in this ISA in each paper; distribute questions in proportion to syllabus emphasis and question-bank patterns.
- Never claim these are actual or leaked exam questions.

CORRECT ANSWERS AND DISTRACTORS
- Ground every correct answer, explanation, model answer and keyword in the attached course material. Each question must include unit, topic and a short source hint (class/file/page or slide). Never invent facts for a correct answer or model answer. If a fact is missing from the material, choose another question or mark it [verify] in the coverage report.
- You MAY invent the three wrong options (distractors). Make them realistic and tempting to a student who only half-knows the topic: near-miss definitions, swapped terms, wrong boundary or order of steps, off-by-one numeric values, a plausible-looking but wrong formula, a common misconception, or a closely related concept from the SAME unit/topic.
- **No keyword-match giveaway:** Cover the question stem and compare the four options. The correct option must NOT be the only option that contains words or key terms from the question. All distractors must use the same topic vocabulary, grammatical form and approximate length as the correct option; never use random facts, definitions, formulas or terms from another topic or unit.
- **Plausibility test:** All four options must look like plausible answers to the same question to a half-prepared student; only correctness may distinguish them. Reject and rewrite any item where a distractor is obviously unrelated, where the correct option is noticeably longer or more technical, or where a student can pick the answer only by matching a keyword.
- All four options must be distinct and specific. Do not use joke options, obvious extremes, "All of the above", "None of the above", or filler such as "Not enough information".
- Do not let answer letters pattern: shuffle the correct answer across indices 0-3 and keep an approximately balanced spread across A, B, C and D (about 5 correct answers per index per paper).
- For every MCQ include a 1-3 sentence explanation: why the correct option is right (source-grounded) and why the most tempting distractor is wrong. Naming the misconception behind a distractor is allowed because distractors may be invented.
- 1-mark MCQs test direct recall, definitions or one-step reasoning. 2-mark MCQs test comparison, application, tracing or a short calculation/decision. Long answers require a structured 4-mark response (definition, 3-5 key points, example/application); include a model_answer of 120-220 words and 3-6 keywords for self-assessment.
- Use only the attached files. Do not browse the web or rely on outside facts. If sources conflict, prefer SYLLABUS.md or the latest/most specific slide and note the conflict in the explanation/model answer.

isa_papers.json SCHEMA
Return strict JSON (no comments, no trailing commas, no markdown inside the JSON file):
{
  "version": 1,
  "subject_code": "${subjectCode}",
  "subject_title": "${subjectName}",
  "isa": ${isa},
  "unit_titles": ["Unit 1 title", "Unit 2 title"],
  "papers": [
    {
      "set": "A",
      "title": "ISA ${isa} Mock Paper — Set A",
      "isa": ${isa},
      "duration_minutes": 60,
      "total_marks": 40,
      "questions": [
        {
          "id": "A-Q1",
          "type": "mcq",
          "marks": 1,
          "question": "...",
          "options": ["...", "...", "...", "..."],
          "answer_index": 2,
          "explanation": "...",
          "unit": 1,
          "topic": "...",
          "source": "Class 4, slide 12"
        },
        {
          "id": "A-Q17",
          "type": "mcq",
          "marks": 2,
          "question": "...",
          "options": ["...", "...", "...", "..."],
          "answer_index": 0,
          "explanation": "...",
          "unit": 2,
          "topic": "...",
          "source": "Notes p. 8"
        },
        {
          "id": "A-Q21",
          "type": "long",
          "marks": 4,
          "question": "...",
          "model_answer": "...",
          "keywords": ["...", "...", "..."],
          "unit": 2,
          "topic": "...",
          "source": "Class 6, slide 9"
        }
      ]
    }
  ]
}

JSON RULES
- The root must be a single JSON object with exact keys version, subject_code, subject_title, isa, unit_titles and papers. Do not wrap the JSON in another object.
- Copy the exact structure and key names above for every paper and question.
- Each MCQ has exactly 4 unique option strings and answer_index is a 0-based integer (0, 1, 2 or 3). Do not put option letters like "A)" inside the option text.
- Each paper has exactly 16 questions with "type": "mcq", "marks": 1; exactly 4 with "type": "mcq", "marks": 2; and exactly 4 with "type": "long", "marks": 4. That is 24 questions per paper.
- Repeat the paper object for each requested set (${setsLabel}) inside "papers". Keep duration_minutes 60 and total_marks 40 for every paper. Give each paper a unique set letter.
- The file must be valid UTF-8 JSON and stay under 1.5 MB. No comments, no trailing commas and no duplicate JSON keys.
- Do not add extra files, media references or keys outside the schema.

OUTPUT AND DELIVERY
- If you can create files, deliver ONE file named isa_papers.json containing only this JSON.
- Otherwise return exactly one fenced code block labelled json containing the complete isa_papers.json and no prose inside the block. Do not return multiple JSON blocks or an Anki deck.
- Never truncate a paper mid-set. If the response is too long, finish complete papers in valid JSON and say which requested sets are still missing so I can reply continue.
- After the JSON, give a short audit report: for each set (${setsLabel}), confirm 16 x 1-mark MCQs, 4 x 2-mark MCQs, 4 long answers, 40 marks and 60 minutes; list unit coverage, the answer_index spread, any question marked [verify], any distractor that failed the keyword-giveaway/plausibility test, and any missing/unreadable source topics.
- If I ask for multiple subjects, do them one subject/ISA at a time and confirm the subject and ISA before starting.
`;
}
