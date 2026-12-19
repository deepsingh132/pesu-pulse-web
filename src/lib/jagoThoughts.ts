export interface JagoThoughtContext {
  flashcard_due: number;
  at_risk_subjects: number;
  shared_items: number;
  indexed_pdfs: number;
  has_byok: boolean;
  ai_configured: boolean;
}

const GENERAL = [
  "I have a trunk full of PDFs and still no idea where the exam room is.",
  "Elephants never forget. Your deadlines, however…",
  "I checked the portal. It checked me back.",
  "Attendance is just a group project where the portal does the grading.",
  "I’m not saying the syllabus is long, but my trunk is tired.",
  "If I eat sugarcane and nobody sees it, is it still a snack?",
  "The curve is not real. The curve cannot hurt you. Probably.",
  "I would help you bunk, but I’m a responsible elephant.",
  "Your flashcards are due. I can smell them from here.",
  "You have more tabs open than I have toes.",
  "The Wi-Fi is a suggestion, not a promise.",
  "I’m an elephant. I remember everything. Mostly snacks.",
  "Study Buddy said 40 marks. My stomach said 40 snacks.",
  "ISA week: where sleep becomes a group project.",
  "I don’t have thumbs, but I do have opinions.",
  "That PDF is 80 pages. I believe in you. Sort of.",
  "I saw a 9 AM class. I’m so sorry.",
  "No cards due? Suspicious. Very suspicious.",
  "If the portal is slow, I can sit on it.",
  "My trunk has two settings: snack and trumpet.",
  "Someone said “quick revision”. I laughed.",
  "I’m not procrastinating. I’m doing background elephant processing.",
  "The exam is not a personality test. Unless…",
  "You’re doing better than the person who opened the portal yesterday.",
  "Water break. For me. You keep studying.",
  "I’m 70% ears and 30% academic encouragement.",
  "I heard a rumour that attendance is optional. It was me. I started it.",
  "Your future self is watching. They say hi.",
  "I would tell you a joke about UDP, but you might not get it.",
  "Jago’s study tip: the answer is usually not “all of the above”. Usually.",
  "I found a shortcut. It goes through the canteen.",
  "You can’t spell “exam” without “meh”.",
  "I’m not a morning elephant.",
  "The curve is a myth. The syllabus is not.",
  "One more page. One more. Okay, two.",
  "I’m not saying I’m the mascot, but I am the mascot.",
  "Somewhere, a PDF is waiting for you. I can feel it.",
  "I have never met a snack I didn’t believe in.",
  "Your attendance graph has more drama than my trunk.",
  "I’m quietly rooting for you. Quietly. Mostly.",
];

const LATE_NIGHT = [
  "It is late. The portal is asleep. You should be too.",
  "Nothing good happens after 2 AM except debugging.",
  "Your brain is buffering. Drink water.",
];

const MORNING = [
  "Morning. I have already eaten. You should too.",
  "The 8 AM class is a test of character. I failed it for you.",
  "Rise and shine. The portal is already disappointed.",
];

const ATTENDANCE = [
  "That attendance line is thinner than my tail.",
  "Careful — one more bunk and the graph starts writing poetry.",
  "Attendance is a marathon, not a sprint. Unless it’s a lab.",
];

const STUDY = [
  "A little review now beats a heroic panic later.",
  "Your flashcards are due. I can smell them from here.",
  "Study Buddy is ready. You bring the brain; I bring the trunk.",
  "Ask the tutor about this page. It has citations. I have snacks.",
];

const SHARED = [
  "Your shared inbox is getting heavier than me.",
  "A PDF arrived through the share sheet. Very modern. Very us.",
];

const AI = [
  "I can ask the AI about your pages. I still can’t ask it for sugarcane.",
  "Your own AI key would make me look even more efficient.",
];

export function pickJagoThought(
  context?: JagoThoughtContext,
  avoid?: string,
): string {
  const hour = new Date().getHours();
  const candidates: string[] = [];
  if (context?.flashcard_due && context.flashcard_due > 0) {
    candidates.push(
      `${context.flashcard_due} flashcard${
        context.flashcard_due === 1 ? "" : "s"
      } due. I would review them, but I don’t have thumbs.`,
      ...STUDY,
    );
  }
  if (context?.at_risk_subjects && context.at_risk_subjects > 0) {
    candidates.push(...ATTENDANCE);
  }
  if (context?.shared_items && context.shared_items > 0) {
    candidates.push(...SHARED);
  }
  if (context?.indexed_pdfs && context.indexed_pdfs > 0) {
    candidates.push(
      `${context.indexed_pdfs} indexed PDF${
        context.indexed_pdfs === 1 ? "" : "s"
      }. My trunk has never been more useful.`,
      ...STUDY,
    );
  }
  if (context?.ai_configured && !context?.has_byok) {
    candidates.push(...AI);
  }
  if (hour < 6) candidates.push(...LATE_NIGHT);
  if (hour < 10) candidates.push(...MORNING);
  candidates.push(...GENERAL);
  const pool = candidates.length ? candidates : GENERAL;
  const available = pool.filter((line) => line !== avoid);
  return available[Math.floor(Math.random() * available.length)] ?? pool[0];
}
