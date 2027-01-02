export const LANDING_URL = "https://pesupulse.mandeep.app/";
export const LANDING_TITLE =
  "PESU Pulse — Attendance, results, planner and study for PESU";
export const LANDING_DESCRIPTION =
  "PESU Pulse is an unofficial student companion for PESU Academy: attendance and bunk math, timetable, results and scholarship planner, flashcards, PDF study tools and section chat.";

export const LANDING_FAQ = [
  {
    question: "What is PESU Pulse?",
    answer:
      "An unofficial student companion for PESU Academy. It pulls attendance, timetable, results, study material and section updates into one daily brief, with tools like a bunk calculator, grade and scholarship planner and spaced-review flashcards.",
  },
  {
    question: "Is PESU Pulse an official PES University app?",
    answer:
      "No. It is an independent student project and is not affiliated with or endorsed by PES University or PESU Academy. PESU Academy remains the source of truth for your records.",
  },
  {
    question: "How do I join?",
    answer:
      "Create an account with an invite link, verify your email address, then wait for approval. Once approved, link your PESU Academy account to start syncing.",
  },
  {
    question: "How is my PESU password handled?",
    answer:
      "It is encrypted at rest in a dedicated keyring and decrypted in backend memory only for linking and sync. It is never returned by an API or sent to AI, email or push providers. The Trust & Privacy page explains the remaining trust boundary.",
  },
  {
    question: "Does PESU Pulse show ads or sell data?",
    answer:
      "No. There are no third-party ad or analytics SDKs, and student data is not sold.",
  },
] as const;

export const LANDING_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${LANDING_URL}#website`,
      url: LANDING_URL,
      name: "PESU Pulse",
      description: LANDING_DESCRIPTION,
      inLanguage: "en-IN",
    },
    {
      "@type": "SoftwareApplication",
      name: "PESU Pulse",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web, Android",
      url: LANDING_URL,
      description: LANDING_DESCRIPTION,
      isAccessibleForFree: true,
    },
    {
      "@type": "FAQPage",
      "@id": `${LANDING_URL}#faq`,
      mainEntity: LANDING_FAQ.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ],
};
