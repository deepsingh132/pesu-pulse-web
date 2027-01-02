export const LANDING_URL = "https://pesupulse.mandeep.app/";
export const LANDING_TITLE =
  "PESU Pulse — Timetable, results, planner and study for PESU";
export const LANDING_DESCRIPTION =
  "PESU Pulse brings your timetable, results and scholarship planner, attendance, study tools and section into one calm brief for PESU students.";
export const LANDING_DEMO_VIDEO_URL =
  "https://github.com/deepsingh132/pesu-pulse-web/releases/download/media-v1/pesu-pulse-demo.mp4";
export const LANDING_DEMO_RELEASE_URL =
  "https://github.com/deepsingh132/pesu-pulse-web/releases/tag/media-v1";
export const LANDING_DEMO_CAPTIONS_URL =
  "https://github.com/deepsingh132/pesu-pulse-web/releases/download/media-v1/pesu-pulse-demo.srt";
export const TRUST_URL = "https://pesupulse.mandeep.app/trust";
export const TRUST_TITLE = "Trust & Privacy — PESU Pulse";
export const TRUST_DESCRIPTION =
  "How PESU Pulse handles your PESU Academy credentials, data, retention and third-party services.";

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
      "@type": "VideoObject",
      name: "PESU Pulse — 57-second product demo",
      description:
        "A quick tour of PESU Pulse: materials and indexed PDF search, flashcards, mock ISA, AI Tutor, Pulse Duels, notifications and assignments.",
      thumbnailUrl: ["https://pesupulse.mandeep.app/demo-poster.jpg"],
      uploadDate: "2026-12-19T18:26:00+05:30",
      duration: "PT57S",
      creator: {
        "@type": "Organization",
        name: "PESU Pulse",
        url: LANDING_URL,
      },
      contentUrl: LANDING_DEMO_VIDEO_URL,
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
