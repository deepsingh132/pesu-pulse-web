import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  Clock,
  Database,
  ExternalLink,
  FileText,
  Github,
  KeyRound,
  LockKeyhole,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  TriangleAlert,
  Users,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

import { cx } from "../components/ui";
import { Disclosure } from "../components/controls";
import { useTheme } from "../lib/theme";

const REPO = "https://github.com/deepsingh132/pesu-pulse-privacy-core";
const RELEASE = `${REPO}/releases/tag/v0.1.2`;
const SOURCE = `${REPO}/tree/97dafa5be71fe4977c99af5ff9f43d05a83fe519`;
const DOCS = {
  data_map: `${REPO}/blob/v0.1.2/docs/DATA_MAP.md`,
  whitepaper: `${REPO}/blob/v0.1.2/docs/PRIVACY_WHITEPAPER.md`,
  faq: `${REPO}/blob/v0.1.2/docs/FAQ.md`,
  security: `${REPO}/blob/v0.1.2/SECURITY.md`,
};

const PANEL = "rounded-[14px] border border-line bg-surface";

interface PrivacyStatus {
  package: string;
  code_version: string;
  installed_version: string;
  release_tag: string;
  source_commit: string;
  source_repository: string;
  release_url: string;
  source_url: string;
  docs: { data_map: string; whitepaper: string; faq: string };
  credential_keyring_active_key_id: string | null;
  credential_cipher: string;
  purpose_binding: boolean;
}

const FALLBACK_STATUS: PrivacyStatus = {
  package: "pesu-pulse-privacy-core",
  code_version: "0.1.2",
  installed_version: "0.1.2",
  release_tag: "v0.1.2",
  source_commit: "97dafa5be71fe4977c99af5ff9f43d05a83fe519",
  source_repository: REPO,
  release_url: RELEASE,
  source_url: SOURCE,
  docs: { data_map: DOCS.data_map, whitepaper: DOCS.whitepaper, faq: DOCS.faq },
  credential_keyring_active_key_id: "2026-12",
  credential_cipher: "Fernet (AES-128-CBC + HMAC-SHA256)",
  purpose_binding: true,
};

const PAGE_NAV = [
  ["summary", "Summary"],
  ["pesu", "PESU data"],
  ["egress", "Who receives it"],
  ["retention", "Retention"],
  ["verify", "Verify"],
  ["faq", "FAQ"],
] as const;

const EGRESS_ROWS: Array<[string, string, string]> = [
  [
    "PESU Academy",
    "PESU login ID, password and session token; portal requests for attendance, timetable, marks, materials and schedules.",
    "Linking your account and syncing academic data. Credentials are sent here by the backend.",
  ],
  [
    "Cloudflare & Vercel",
    "Request and response bytes in transit (including API bodies you submit), IP and request metadata.",
    "Serving the site, TLS, API edge routing and tunnels. No credentials added to analytics or marketing payloads.",
  ],
  [
    "Microsoft Azure & Oracle Cloud (OCI)",
    "Postgres database, Redis coordination, shared storage, app workers and daily database backups.",
    "Core hosting, database and storage.",
  ],
  [
    "Resend",
    "Email address and email subject/body: verification, password reset, approval, daily briefs and alerts.",
    "Transactional email delivery. Daily briefs include attendance and subject information.",
  ],
  [
    "Web Push & Firebase Cloud Messaging",
    "Device push token/endpoint and notification title/body. Chat push previews can include sender name and up to 160 characters.",
    "Browser and Android push notifications.",
  ],
  [
    "AI providers (Gemini, Groq, OpenRouter)",
    "Only when you use an AI feature: your AI Tutor question, selected PDF/deck excerpts, your private annotations on that PDF when you enable them, flashcard drafts, or your ISA long answers together with the question's model answer and key ideas. BYOK keys go only to your chosen provider.",
    "AI Tutor answers, optional flashcard review and optional ISA theory grading. Never credentials, attendance, chat, profile, email or TOTP.",
  ],
  [
    "Giphy",
    "Your chat GIF search term only. GIF files load from Giphy's CDN in your browser.",
    "GIF search inside chat.",
  ],
  [
    "PESU Pulse operator",
    "Infrastructure/root, database and backup access. Currently one maintainer operates production.",
    "Operations, support and incident response. No admin screen returns passwords/tokens, but the operator can access hosts and the keyring.",
  ],
];

const RETENTION_ROWS: Array<[string, string]> = [
  ["PESU link (SRN, password, token)", "Until you unlink, re-link to a different SRN, or the account is deleted."],
  ["Cached academic data", "Cleared on unlink, SRN change or account deletion; refreshed by sync."],
  ["Chat messages", "Purged after 90 days (job runs every 6 hours)."],
  ["Sessions", "14 days idle / 30 days absolute (admin sessions shorter); expired or revoked rows are cleaned periodically."],
  ["Sync diagnostic runs", "14 days."],
  ["Orphaned shared PDF text", "30 days without access; extracted text is shared by content hash, PDF bytes are not stored."],
  ["AI answer + ISA grading cache reuse", "14 days for cached AI Tutor answers and cached theory grades (keyed by paper + answers hash); rows are removed with the account."],
  ["ISA AI grading counters", "Daily per-user paper counts are kept with the account and removed on deletion; cached repeats, empty-only submissions and failed provider calls do not count."],
  ["Automated PostgreSQL backups", "Daily local dump on the database host, 14 days, mode 0600 in a 0700 directory. Not copied off-host or separately encrypted by PESU Pulse."],
  ["Admin audit log", "Append-only; not automatically purged, including after account deletion."],
  ["Decks, uploads, chats, devices, settings", "Until deleted by you or an admin, or removed with the account."],
];

const FAQS: Array<{ q: string; a: string }> = [
  {
    q: "Do you store my PESU Academy password?",
    a: "Yes — encrypted at rest with a dedicated versioned keyring, bound to the password field. Decrypted in backend memory only for link and sync; never returned by an API or sent to email, push, AI or exports.",
  },
  {
    q: "Can the developer read my PESU password?",
    a: "The app has no admin endpoint that returns it. But the project currently has one operator with production host and database access, and the keyring is on those hosts. Technically that operator could decrypt stored credentials. This is not a zero-knowledge service; open privacy code documents and narrows access, but hosted data still requires trusting the operator.",
  },
  {
    q: "Is PESU Pulse zero-knowledge?",
    a: "No. PESU Academy has no delegated OAuth-style login or third-party sync API, so a backend that syncs in the background must sign in with your SRN and password and needs usable credentials in memory during sync. Encrypting them at rest protects stored data but is not zero-knowledge. Keeping credentials entirely on-device would be a different design with its own trade-offs: separate maintained clients for every browser and OS, always-on devices for background sync, and client-side processing for features like AI and search. PESU Pulse chooses the hosted background-sync design and states the remaining trust boundary plainly.",
  },
  {
    q: "Is PESU Pulse an official or modded PESU app?",
    a: "PESU Pulse is an unofficial, upgraded third-party client for PESU Academy — similar in concept to alternative or modded clients people use for extra features, such as WhatsApp Plus/GB WhatsApp, YouTube Vanced, or third-party Telegram, Facebook and Instagram clients. Those names are only comparisons: PESU Pulse is not affiliated with PESU, PESU Academy or any of those services, does not modify PESU’s app, and is not a replacement for official PESU systems. PESU Academy remains the source of truth.",
  },
  {
    q: "Is my PESU session token encrypted too?",
    a: "Yes. PESU session tokens are encrypted at rest alongside your SRN and password, using the credential keyring with purpose pesu.token. They are never returned by API responses or sent to email, push or AI providers.",
  },
  {
    q: "What code is open source, and what stays private?",
    a: "Open: the privacy-core package with the credential vault, log/export redaction, retention helpers, egress policy, tests and these documents. Private: PESU integration/sync code, API routes and auth plumbing, database schema, deployment config and product features. We keep those private to avoid handing out an abuse roadmap or a clone blueprint — not because we claim they need less scrutiny.",
  },
  {
    q: "How do I know the live site runs the published code?",
    a: "The backend pins the package at an immutable Git commit, and this page reads the running backend's narrow privacy-status endpoint to display the installed version, commit and active keyring id. That is traceability, not cryptographic proof: the rest of the private backend is not reproducible-built or remotely attested.",
  },
  {
    q: "Does AI see my PESU data?",
    a: "No PESU credentials, attendance, chat, profile, email or TOTP are sent to AI. Only when you use AI Tutor, optional flashcard review or optional ISA theory grading does the backend send your question, selected PDF/deck excerpts, your private annotations on the selected PDF when enabled, flashcard drafts, or your answered long answers with the paper's model answer and key ideas to Gemini, Groq or OpenRouter. Empty theory answers are skipped without an AI call.",
  },
  {
    q: "Do you sell my data or run ad trackers?",
    a: "No. PESU Pulse does not sell student data, and the frontend contains no third-party advertising or analytics/tracker SDKs.",
  },
  {
    q: "How do I remove my PESU credentials and academic data?",
    a: "Open Settings → PESU Academy → Unlink. That deletes the stored PESU credentials/token and clears cached academic tables. To remove your entire PESU Pulse account, including chats, decks, uploads and sessions, use Settings → Data & account → Delete account.",
  },
  {
    q: "How do I export all of my data?",
    a: "Open Settings → Data & account → Download export. This downloads a JSON file containing your profile, linked PESU profile, cached academic data, decks and cards, chats and other content, settings and study history. Passwords, PESU credentials/tokens, MFA secrets, API keys and session identifiers are omitted from the export.",
  },
  {
    q: "How do I delete my whole PESU Pulse account?",
    a: "Open Settings → Data & account → Delete account. Confirm with your current password and, when two-factor authentication is enabled, an authenticator or recovery code. Deletion cannot be undone: it revokes all sessions, frees your invite slot, removes your linked PESU credentials and cached academic data, chats, decks, uploads and other account rows, and records an admin audit entry. If you own any E-Clubs, delete or transfer them first.",
  },
  {
    q: "What happens to deleted data in backups?",
    a: "A daily PostgreSQL dump is kept on the database host for 14 days. It is not automatically copied off-host or separately encrypted by PESU Pulse, so deleted rows can remain in backups until those dumps expire. Manual pre-release snapshots may exist until removed by the operator.",
  },
];

const TILE_TONES = {
  lime: "bg-success-bg text-lime",
  amber: "bg-warning-bg text-warning",
  sky: "bg-info-bg text-info",
} as const;

const PILL_TONES = {
  lime: "border-success-border bg-success-bg text-lime",
  muted: "border-line bg-elevated text-muted",
  amber: "border-warning-border bg-warning-bg text-warning",
} as const;

const PILL_BASE =
  "inline-flex items-center gap-[5px] whitespace-nowrap rounded-full border px-[9px] py-[3px] text-[11px] font-semibold leading-4 lg:px-2.5 lg:py-1";

const BUTTON_BASE =
  "inline-flex items-center justify-center rounded-[10px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime";

function TrustThemeToggle() {
  const { resolved, mode, toggle } = useTheme();
  const next = resolved === "light" ? "dark" : "light";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${next} mode`}
      data-tooltip={`${resolved === "light" ? "Light" : "Dark"} mode${
        mode === "system" ? " (system)" : ""
      } — switch to ${next}`}
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-[10px] border border-line bg-elevated text-muted transition hover:bg-hover hover:text-ink lg:size-[34px]"
    >
      {resolved === "light" ? (
        <Sun className="size-[14px] lg:size-[15px]" aria-hidden="true" />
      ) : (
        <Moon className="size-[14px] lg:size-[15px]" aria-hidden="true" />
      )}
    </button>
  );
}

function SectionHeading({
  eyebrow,
  title,
  intro,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
}) {
  return (
    <div className="flex flex-col gap-[5px] lg:gap-1.5">
      <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-lime">
        {eyebrow}
      </p>
      <h2 className="text-[23px] font-semibold leading-[1.16] tracking-[-0.012em] text-ink lg:text-[28px] lg:leading-[1.18] lg:tracking-[-0.014em]">
        {title}
      </h2>
      {intro ? (
        <p className="max-w-[780px] text-[13px] leading-[1.5] text-muted lg:text-[15px] lg:leading-[1.6]">
          {intro}
        </p>
      ) : null}
    </div>
  );
}

function Bullet({
  children,
  tone = "lime",
}: {
  children: ReactNode;
  tone?: "lime" | "amber";
}) {
  const Icon = tone === "amber" ? TriangleAlert : CheckCircle2;
  return (
    <li className="flex items-start gap-[7px] text-[11px] leading-[1.45] text-muted lg:gap-2 lg:text-[14px] lg:leading-[1.55]">
      <Icon
        className={cx(
          "mt-px size-[13px] shrink-0 lg:mt-0.5 lg:size-[15px]",
          tone === "amber" ? "text-warning" : "text-lime",
        )}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">{children}</span>
    </li>
  );
}

function Callout({
  icon: Icon,
  title,
  children,
  padding = "default",
}: {
  icon: typeof ShieldCheck;
  title?: string;
  children: ReactNode;
  padding?: "default" | "tight";
}) {
  return (
    <div
      className={cx(
        "flex items-start gap-2.5 rounded-[14px] border border-success-border bg-success-bg px-3 lg:px-4",
        padding === "tight" ? "py-[11px]" : "py-3",
      )}
    >
      <Icon className="mt-px size-4 shrink-0 text-lime" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? (
          <p className="text-xs font-semibold leading-4 text-ink lg:text-[14px] lg:leading-5">{title}</p>
        ) : null}
        <p className="text-[11px] leading-[1.45] text-muted lg:text-[14px] lg:leading-[1.55]">
          {children}
        </p>
      </div>
    </div>
  );
}

function FaqItem({
  item,
  defaultOpen = false,
}: {
  item: { q: string; a: string };
  defaultOpen?: boolean;
}) {
  return (
    <Disclosure
      title={item.q}
      defaultOpen={defaultOpen}
      className="ctl-disclosure--lg"
    >
      <p className="m-0">{item.a}</p>
    </Disclosure>
  );
}

export function TrustPage() {
  const location = useLocation();
  const [status, setStatus] = useState<PrivacyStatus | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("summary");

  useEffect(() => {
    const title = "Trust & Privacy — PESU Pulse";
    const description =
      "How PESU Pulse handles your PESU Academy credentials, data, retention and third-party services.";
    document.title = title;
    const setAttr = (selector: string, attr: string, value: string) => {
      const node = document.head.querySelector(selector);
      if (node) node.setAttribute(attr, value);
    };
    setAttr('meta[name="description"]', "content", description);
    setAttr('link[rel="canonical"]', "href", "https://pesupulse.mandeep.app/trust");
    setAttr('meta[property="og:title"]', "content", title);
    setAttr('meta[property="og:description"]', "content", description);
    setAttr('meta[property="og:url"]', "content", "https://pesupulse.mandeep.app/trust");
    setAttr('meta[name="twitter:title"]', "content", title);
    setAttr('meta[name="twitter:description"]', "content", description);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    fetch("/api/privacy/status", { headers: { Accept: "application/json" } })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return (await response.json()) as PrivacyStatus;
      })
      .then((payload) => {
        if (active) setStatus(payload);
      })
      .catch(() => {
        if (active) setStatusError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const updateActiveSection = () => {
      let current: string = PAGE_NAV[0][0];
      for (const [id] of PAGE_NAV) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= 140) {
          current = id;
        }
      }
      setActiveSection(current);
    };
    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);
    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, []);

  const live = status ?? FALLBACK_STATUS;
  const liveVerified = status !== null;
  const docs = {
    data_map: live.docs?.data_map || DOCS.data_map,
    whitepaper: live.docs?.whitepaper || DOCS.whitepaper,
    faq: live.docs?.faq || DOCS.faq,
  };
  const sourceUrl = live.source_url || SOURCE;
  const releaseUrl = live.release_url || RELEASE;
  const securityUrl = `${REPO}/blob/${live.release_tag || "v0.1.2"}/SECURITY.md`;

  const trustFacts: Array<{
    icon: typeof KeyRound;
    tone: keyof typeof TILE_TONES;
    title: string;
    body: string;
  }> = [
    {
      icon: KeyRound,
      tone: "lime",
      title: "Credentials are encrypted at rest",
      body: "PESU SRN, password and session token use a dedicated versioned keyring, bound to purpose and separate from session signing. TOTP secrets and BYOK AI keys use the same vault.",
    },
    {
      icon: ShieldCheck,
      tone: "lime",
      title: "Only PESU Academy gets your credentials",
      body: "Decrypted in memory only to link or sync with pesuacademy.com — never sent to AI, email, push, GIF search or exports.",
    },
    {
      icon: TriangleAlert,
      tone: "amber",
      title: "This is not zero-knowledge",
      body: "The server must hold your password in memory to sign in for you, and the operator has host access. No admin screen returns credentials, but the operator remains a trust boundary.",
    },
    {
      icon: Users,
      tone: "lime",
      title: "No selling data, no ad trackers",
      body: "PESU Pulse does not sell student data. The frontend has no third-party advertising or analytics/tracker SDKs; upstream providers follow their own terms.",
    },
    {
      icon: Github,
      tone: "sky",
      title: "Privacy controls are open; product stays private",
      body: "Vault, redaction, lifecycle helpers, egress policy, tests and docs are public under Apache-2.0. PESU integration, API routes and product features stay private.",
    },
    {
      icon: LockKeyhole,
      tone: "sky",
      title: "An upgraded PESU client — not official",
      body: "A custom, upgraded client for PESU Academy — not affiliated with or endorsed by PESU. PESU Academy remains the source of truth.",
    },
  ];

  const dataCards: Array<{
    icon: typeof KeyRound;
    title: string;
    bullets: string[];
  }> = [
    {
      icon: KeyRound,
      title: "PESU login material",
      bullets: [
        "SRN, password and session token are encrypted under separate purposes (pesu.srn, pesu.password, pesu.token).",
        "Ciphertexts look like ppc1:<key_id>:… and fail closed if moved to another field.",
        "Removed on unlink or account deletion; never written to audit details or returned by APIs.",
      ],
    },
    {
      icon: Database,
      title: "Academic cache",
      bullets: [
        "Profile, semesters, attendance totals and lectures, timetable, calendar, ISA marks, ESA/semester results, seating, assignments and exam schedules.",
        "Not field-level encrypted by PESU Pulse; protected by database, host and cloud access controls.",
        "Cleared on unlink, SRN change or account deletion.",
      ],
    },
    {
      icon: FileText,
      title: "Course materials",
      bullets: [
        "PDFs opened through PESU Pulse are not stored as files. Extracted/OCR text is keyed by a SHA-256 content hash so identical files share one index.",
        "Shared index text is reused for 14 days; orphaned text is purged after 30 days without access.",
        "Your annotations, bookmarks, decks and uploads stay until you delete them or the account is deleted.",
      ],
    },
  ];

  const zkReasons: Array<{ title: string; body: string }> = [
    {
      title: "No delegated PESU login",
      body: "PESU Academy has no OAuth-style sign-in or third-party sync API. Any client fetching your data must submit your SRN and password and use the resulting portal session.",
    },
    {
      title: "Background sync needs a server login",
      body: "Alerts, syncing while the app is closed and daily briefs need a backend process to sign in for you, so it holds usable credentials in memory during sync. Encryption at rest does not change that.",
    },
    {
      title: "A device-only design changes the trade-offs",
      body: "Keeping credentials only in an extension, mobile agent or local helper would mean separate clients for every browser and OS, an always-on device and moving search, AI and notifications client-side. PESU Pulse chooses hosted background sync instead.",
    },
    {
      title: "Enclaves, HSMs or key custodians change the trust model",
      body: "They could reduce operator access, but add cost and operational complexity, are not mathematical zero-knowledge, and are a different architecture — not a drop-in setting.",
    },
  ];

  const controls: Array<{ title: string; body: string }> = [
    {
      title: "Settings → PESU Academy",
      body: "See the linked SRN, class and last sync; sync now, re-link, or unlink (deletes stored credentials and cached academic data).",
    },
    {
      title: "Settings → Active sessions & 2FA",
      body: "Review signed-in devices, revoke sessions and manage your authenticator.",
    },
    {
      title: "Settings → Session & privacy",
      body: "Read the encryption summary, open this Trust page, or unlink PESU and clear cached data.",
    },
    {
      title: "Settings → Data & account",
      body: "Download a full JSON export, or permanently delete your account with your current password and 2FA code.",
    },
  ];

  const verifyBullets: string[] = [
    "How secrets are encrypted, rotated and bound to purposes, and that session signing uses a separate secret.",
    "How log/export redaction behaves and what its tests enforce.",
    "Which data-class egress rules are asserted (credentials only to PESU Academy; AI never gets academic or account data).",
    "The data map and limitations against the privacy-core code.",
  ];

  const notProvedBullets: string[] = [
    "The private PESU integration, API routes and deployment code are outside this package.",
    "Version/commit reporting is traceability, not a reproducible build or remote attestation of the whole backend.",
    "No human operator access is ruled out; hosting and the keyring remain a trust boundary.",
  ];

  const privateItems: Array<{ title: string; body: string }> = [
    {
      title: "PESU integration & sync",
      body: "Portal endpoints, selectors, token flows and scraping logic — an abuse roadmap and clone blueprint.",
    },
    {
      title: "API routes & auth plumbing",
      body: "Route maps, session/WebSocket tickets, RBAC, rate limits and anti-abuse controls.",
    },
    {
      title: "Database & operations",
      body: "Schema, configuration, deployment scripts and feature flags. Hidden code is not a security boundary.",
    },
    {
      title: "Product features",
      body: "AI Tutor routing/prompts, flashcards, indexing, chat, notifications, E-Clubs, gamification and analytics.",
    },
  ];

  const repoLinks: Array<[string, string]> = [
    ["Data map", docs.data_map],
    ["Privacy whitepaper", docs.whitepaper],
    ["FAQ", docs.faq],
    ["Security policy", securityUrl],
    ["Source repository", live.source_repository || REPO],
    [`Release ${live.release_tag}`, releaseUrl],
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 px-4 py-3 lg:gap-4 lg:px-10 lg:py-3.5 xl:px-[140px]">
          <Link to="/" className="flex shrink-0 items-center gap-2 lg:gap-2.5">
            <span className="flex size-[30px] shrink-0 items-center justify-center rounded-[10px] bg-lime text-on-primary lg:size-[34px]">
              <Activity
                className="size-4 lg:size-[18px]"
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </span>
            <span className="flex flex-col font-semibold">
              <span className="text-[15px] leading-5 tracking-[-0.01em] text-ink">
                PESU Pulse
              </span>
              <span className="text-[9px] leading-3 tracking-[0.12em] text-dim">
                TRUST &amp; PRIVACY
              </span>
            </span>
          </Link>

          <nav
            aria-label="Page sections"
            className="hidden items-center gap-0.5 lg:flex"
          >
            {PAGE_NAV.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                aria-current={activeSection === id ? "location" : undefined}
                onClick={() => setActiveSection(id)}
                className={cx(
                  "inline-flex h-[30px] items-center rounded-full px-[11px] text-xs font-medium leading-4 transition",
                  activeSection === id
                    ? "bg-lime/[0.08] text-lime"
                    : "text-muted hover:text-ink",
                )}
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
            <TrustThemeToggle />
            <Link
              to="/"
              className={cx(
                BUTTON_BASE,
                "h-8 gap-[5px] border border-line bg-elevated px-2.5 text-[11px] leading-4 text-ink hover:bg-hover lg:h-[34px] lg:gap-1.5 lg:px-3 lg:text-xs",
              )}
            >
              <ArrowLeft
                className="size-3 lg:size-3.5"
                aria-hidden="true"
              />
              Open app
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[1440px] flex-col gap-[34px] px-4 pb-10 pt-[18px] lg:gap-14 lg:px-10 lg:pb-14 lg:pt-10 xl:px-[140px]"
      >
        {/* Hero */}
        <section className="grid items-start gap-[14px] xl:grid-cols-[minmax(0,1fr)_450px] xl:gap-10">
          <div className="flex min-w-0 flex-col items-start gap-[14px]">
            <div className="flex flex-col items-start gap-1.5 lg:flex-row lg:items-center lg:gap-2">
              <span className={cx(PILL_BASE, PILL_TONES.lime)}>
                <ShieldCheck
                  className="size-[11px] shrink-0 lg:size-3"
                  aria-hidden="true"
                />
                Transparency, not trust-me-bro
              </span>
              <span className={cx(PILL_BASE, PILL_TONES.muted)}>
                Unofficial student project
              </span>
            </div>

            <h1 className="text-[36px] font-semibold leading-[1.08] tracking-[-0.018em] text-ink sm:text-[42px] xl:max-w-[590px] xl:text-[46px] xl:tracking-[-0.022em]">
              Know where your PESU data goes.
            </h1>

            <p className="max-w-[660px] text-[13px] leading-[1.5] text-muted lg:text-[15px] lg:leading-[1.6]">
              PESU Pulse needs your PESU Academy login to sync attendance and
              study data. Here is exactly how it is protected, where it
              travels, how long it stays, and which code you can inspect.
            </p>

            <div className="flex items-center gap-[5px]">
              <Clock
                className="size-3 shrink-0 text-dim"
                aria-hidden="true"
              />
              <p className="text-[10px] leading-[14px] text-dim lg:text-[11px]">
                Production summary · 17 December 2026
              </p>
            </div>

            <div className="flex w-full flex-col gap-2 lg:w-auto lg:flex-row lg:flex-wrap lg:items-center lg:gap-2">
              <a
                href={sourceUrl}
                target="_blank"
                rel="noreferrer"
                className={cx(
                  BUTTON_BASE,
                  "h-[38px] w-full gap-[5px] bg-lime px-3.5 text-xs leading-4 text-on-primary hover:bg-primary-hover lg:w-auto lg:gap-1.5 lg:px-4",
                )}
              >
                <Github
                  className="size-[13px] shrink-0 lg:size-[14px]"
                  aria-hidden="true"
                />
                Privacy core source
                <ExternalLink
                  className="size-[11px] shrink-0 lg:size-3"
                  aria-hidden="true"
                />
                <span className="sr-only"> (opens in new tab)</span>
              </a>
              <div className="grid grid-cols-2 gap-2 lg:flex lg:items-center lg:gap-2">
                <a
                  href={docs.data_map}
                  target="_blank"
                  rel="noreferrer"
                  className={cx(
                    BUTTON_BASE,
                    "h-9 min-w-0 gap-[5px] border border-line bg-elevated px-2.5 text-[11px] leading-4 text-ink hover:bg-hover lg:h-[38px] lg:gap-1.5 lg:px-3.5 lg:text-xs",
                  )}
                >
                  <FileText
                    className="size-[13px] shrink-0 lg:size-[14px]"
                    aria-hidden="true"
                  />
                  <span className="truncate">Data map</span>
                  <ExternalLink
                    className="size-[11px] shrink-0 lg:size-3"
                    aria-hidden="true"
                  />
                  <span className="sr-only"> (opens in new tab)</span>
                </a>
                <a
                  href={docs.whitepaper}
                  target="_blank"
                  rel="noreferrer"
                  className={cx(
                    BUTTON_BASE,
                    "h-9 min-w-0 gap-[5px] border border-line bg-elevated px-2.5 text-[11px] leading-4 text-ink hover:bg-hover lg:h-[38px] lg:gap-1.5 lg:px-3.5 lg:text-xs",
                  )}
                >
                  <LockKeyhole
                    className="size-[13px] shrink-0 lg:size-[14px]"
                    aria-hidden="true"
                  />
                  <span className="truncate">Privacy whitepaper</span>
                  <ExternalLink
                    className="size-[11px] shrink-0 lg:size-3"
                    aria-hidden="true"
                  />
                  <span className="sr-only"> (opens in new tab)</span>
                </a>
              </div>
            </div>
          </div>

          <div className="w-full min-w-0 overflow-hidden rounded-[14px] border border-line bg-surface xl:max-w-[450px]">
            <div className="xl:p-4">
              <div className="flex flex-col gap-2 px-3 pb-2.5 pt-3 xl:flex-row xl:items-center xl:gap-2.5 xl:px-4 xl:pb-3 xl:pt-3.5">
                <div className="flex min-w-0 flex-1 items-center gap-[9px] xl:gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-success-bg text-lime xl:size-9">
                    <ShieldCheck
                      className="size-4 xl:size-[18px]"
                      aria-hidden="true"
                    />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold leading-5 tracking-[-0.005em] text-ink">
                      Live deployment check
                    </h2>
                    <p className="text-[10px] leading-[14px] text-dim lg:text-[11px]">
                      Read from this site&apos;s backend just now
                    </p>
                  </div>
                </div>
                <span
                  className={cx(
                    PILL_BASE,
                    "w-fit shrink-0",
                    liveVerified ? PILL_TONES.lime : PILL_TONES.amber,
                  )}
                >
                  {liveVerified ? "Live API responded" : "Live check unavailable"}
                </span>
              </div>

              <div className="h-px bg-line" />

              <div className="flex items-start justify-between gap-2 px-3 py-2 xl:px-4 xl:py-[9px]">
                <p className="shrink-0 text-[11px] leading-4 text-dim lg:text-xs">
                  Open privacy core
                </p>
                <p className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-1 text-right leading-4">
                  <span className="text-[11px] font-medium text-ink lg:text-xs">
                    {live.package}
                  </span>
                  <span className="text-[11px] font-semibold text-lime lg:text-xs">
                    {live.release_tag}
                  </span>
                </p>
              </div>

              <div className="h-px bg-line" />

              <div className="flex items-start justify-between gap-2 px-3 py-2 xl:px-4 xl:py-[9px]">
                <p className="shrink-0 text-[11px] leading-4 text-dim lg:text-xs">
                  Pinned source commit
                </p>
                <p className="min-w-0 flex-1 text-right text-[11px] font-medium leading-4 text-ink lg:text-xs">
                  {live.source_commit.slice(0, 12)}
                </p>
              </div>

              <div className="h-px bg-line" />

              <div className="flex items-start justify-between gap-2 px-3 py-2 xl:px-4 xl:py-[9px]">
                <p className="shrink-0 text-[11px] leading-4 text-dim lg:text-xs">
                  Credential keyring
                </p>
                <div className="flex min-w-0 flex-1 flex-col items-end gap-px text-right">
                  <p className="text-[11px] font-medium leading-4 text-ink lg:text-xs">
                    {live.credential_keyring_active_key_id
                      ? `Active key ${live.credential_keyring_active_key_id}`
                      : "Keyring not reported"}
                  </p>
                  <p className="max-w-[268px] text-[10px] leading-[1.4] text-dim lg:text-[11px]">
                    {live.purpose_binding ? "Purpose-bound · " : ""}
                    separate from session signing
                  </p>
                </div>
              </div>

              <div className="h-px bg-line" />

              <div className="flex items-start justify-between gap-2 px-3 py-2 xl:px-4 xl:py-[9px]">
                <p className="shrink-0 text-[11px] leading-4 text-dim lg:text-xs">Cipher</p>
                <p className="min-w-0 flex-1 break-words text-right text-[10px] leading-[1.4] text-ink lg:text-[11px]">
                  {live.credential_cipher}
                </p>
              </div>

              <div className="h-px bg-line" />

              <div className="flex flex-wrap items-center gap-1.5 px-3 pb-[11px] pt-[9px] xl:px-4 xl:pb-3 xl:pt-2.5">
                <a
                  href={releaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={cx(
                    BUTTON_BASE,
                    "h-[30px] gap-[5px] border border-line bg-elevated px-[9px] text-[11px] leading-4 text-ink hover:bg-hover xl:gap-1.5 xl:px-2.5",
                  )}
                >
                  Release
                  <ExternalLink
                    className="size-[11px] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="sr-only"> (opens in new tab)</span>
                </a>
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={cx(
                    BUTTON_BASE,
                    "h-[30px] gap-[5px] border border-line bg-elevated px-[9px] text-[11px] leading-4 text-ink hover:bg-hover xl:gap-1.5 xl:px-2.5",
                  )}
                >
                  Source at commit
                  <ExternalLink
                    className="size-[11px] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="sr-only"> (opens in new tab)</span>
                </a>
                {statusError ? (
                  <span className="text-[10px] leading-[14px] text-warning lg:text-[11px]">
                    Showing documented {live.release_tag} values.
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        {/* Mobile page jump nav */}
        <section
          aria-label="On this page"
          className={cx(PANEL, "flex flex-col gap-2 p-3 lg:hidden")}
        >
          <h2 className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
            ON THIS PAGE
          </h2>
          <div className="grid grid-cols-2 gap-1.5">
            {PAGE_NAV.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                className="flex h-8 min-w-0 items-center justify-between gap-1.5 rounded-lg border border-line bg-elevated px-2.5 text-[11px] font-medium leading-4 text-muted transition hover:text-ink"
              >
                <span className="truncate">{label}</span>
                <ChevronDown
                  className="size-3 shrink-0 text-dim"
                  aria-hidden="true"
                />
              </a>
            ))}
          </div>
        </section>

        {/* Six things */}
        <section
          id="summary"
          className="flex scroll-mt-24 flex-col gap-3.5 lg:gap-[18px]"
        >
          <SectionHeading
            eyebrow="THE SHORT VERSION"
            title="Six things to know before you link your PESU account"
          />
          <div className="grid gap-2 lg:grid-cols-2 lg:gap-3 xl:grid-cols-3">
            {trustFacts.map((item) => (
              <article
                key={item.title}
                className={cx(PANEL, "p-3 lg:flex lg:flex-col lg:gap-2 lg:p-4")}
              >
                <div className="flex items-start gap-2.5 lg:block">
                  <span
                    className={cx(
                      "flex size-[30px] shrink-0 items-center justify-center rounded-lg lg:size-8",
                      TILE_TONES[item.tone],
                    )}
                  >
                    <item.icon
                      className="size-[15px] lg:size-4"
                      aria-hidden="true"
                    />
                  </span>
                  <div className="min-w-0 flex-1 lg:mt-2">
                    <h3 className="text-[13px] font-semibold leading-5 text-ink lg:text-[15px] lg:leading-6">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-[11px] leading-[1.45] text-muted lg:mt-2 lg:text-[14px] lg:leading-[1.55]">
                      {item.body}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Zero knowledge */}
        <section
          id="zero-knowledge"
          className="flex scroll-mt-24 flex-col gap-3.5 lg:gap-[18px]"
        >
          <SectionHeading
            eyebrow="WHY NOT ZERO-KNOWLEDGE?"
            title="A custom client for PESU Academy — not a zero-knowledge service"
          />
          <div className="grid gap-3.5 xl:grid-cols-2 xl:gap-3">
            <article
              className={cx(
                PANEL,
                "flex flex-col gap-[7px] p-3 pb-[13px] pt-3 lg:gap-2 lg:p-4",
              )}
            >
              <div className="flex items-center gap-[7px] lg:gap-2">
                <Github
                  className="size-[15px] shrink-0 text-lime lg:size-4"
                  aria-hidden="true"
                />
                <h3 className="text-[13px] font-semibold leading-5 text-ink lg:text-[15px] lg:leading-6">
                  A different kind of PESU client
                </h3>
              </div>
              <p className="text-[11px] leading-[1.45] text-muted lg:text-[14px] lg:leading-[1.55]">
                PESU Pulse is a custom, upgraded PESU Academy client — the same
                broad idea as alternative clients used for extra features
                (WhatsApp Plus/GB WhatsApp, YouTube Vanced, or third-party
                Telegram, Facebook and Instagram clients), with attendance
                maths, briefs, materials, flashcards, AI help, chat and E-Clubs
                layered on top.
              </p>
              <p className="text-[11px] leading-[1.45] text-muted lg:text-[14px] lg:leading-[1.55]">
                Those names are comparisons only. PESU Pulse is not affiliated
                with PESU, PESU Academy or those services, does not modify
                PESU&apos;s app, and is not a replacement for official PESU
                systems. Use PESU Academy as the source of truth; if PESU
                changes its portal, PESU Pulse can break.
              </p>
            </article>

            <article
              className={cx(
                PANEL,
                "flex flex-col gap-[7px] p-3 pb-[13px] pt-3 lg:gap-2 lg:p-4",
              )}
            >
              <div className="flex items-center gap-[7px] lg:gap-2">
                <LockKeyhole
                  className="size-[15px] shrink-0 text-lime lg:size-4"
                  aria-hidden="true"
                />
                <h3 className="text-[13px] font-semibold leading-5 text-ink lg:text-[15px] lg:leading-6">
                  What “zero-knowledge” would mean here
                </h3>
              </div>
              <p className="text-[11px] leading-[1.45] text-muted lg:text-[14px] lg:leading-[1.55]">
                Strictly, zero-knowledge is a cryptography term. In privacy
                discussions, students usually mean the backend could sync
                attendance, marks, timetable and alerts without ever being able
                to read your PESU password or session token — even during a
                sync.
              </p>
              <p className="text-[14px] font-bold leading-[1.45] text-ink lg:text-[16px] lg:leading-[1.5]">
                That is what PESU Pulse cannot promise today. The rest of this
                section explains why.
              </p>
            </article>
          </div>

          <article
            className={cx(
              PANEL,
              "flex flex-col gap-3 p-3 pb-[13px] pt-3 lg:px-[18px] lg:pb-[18px] lg:pt-4",
            )}
          >
            <h3 className="text-[13px] font-semibold leading-5 text-ink lg:text-[15px] lg:leading-6">
              Why zero-knowledge is not possible with today&apos;s API,
              technology and trade-offs
            </h3>
            <ul className="grid gap-3 lg:grid-cols-2 lg:gap-x-5 lg:gap-y-3">
              {zkReasons.map((reason) => (
                <Bullet key={reason.title}>
                  <span className="block font-semibold leading-4 text-ink">
                    {reason.title}
                  </span>
                  <span className="mt-px block">{reason.body}</span>
                </Bullet>
              ))}
            </ul>
          </article>

          <Callout icon={ShieldCheck} title="What PESU Pulse does instead">
            Encrypts credentials at rest with a dedicated, versioned,
            purpose-bound keyring separate from the session-signing secret;
            decrypts them only in memory for link and sync; never includes them
            in AI, email, push, GIF or export; and provides unlink and account
            deletion.
          </Callout>
        </section>

        {/* PESU data */}
        <section
          id="pesu"
          className="flex scroll-mt-24 flex-col gap-3.5 lg:gap-[18px]"
        >
          <SectionHeading
            eyebrow="PESU ACADEMY DATA"
            title="What we collect and how it is protected"
            intro="PESU Pulse is an unofficial client. It signs in to PESU Academy on your behalf and caches the academic data needed for the dashboard, alerts and study tools."
          />
          <div className="grid gap-3.5 xl:grid-cols-3 xl:gap-3">
            {dataCards.map((card) => (
              <article
                key={card.title}
                className={cx(
                  PANEL,
                  "flex flex-col gap-[7px] px-3 pb-[13px] pt-3 lg:gap-2 lg:px-4 lg:pb-[18px] lg:pt-4",
                )}
              >
                <div className="flex items-center gap-[7px] lg:gap-2">
                  <card.icon
                    className="size-[15px] shrink-0 text-lime lg:size-4"
                    aria-hidden="true"
                  />
                  <h3 className="text-[13px] font-semibold leading-5 text-ink lg:text-[15px] lg:leading-6">
                    {card.title}
                  </h3>
                </div>
                <ul className="flex flex-col gap-[7px] lg:gap-2">
                  {card.bullets.map((bullet) => (
                    <Bullet key={bullet}>{bullet}</Bullet>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* Egress */}
        <section
          id="egress"
          className="flex scroll-mt-24 flex-col gap-3.5 lg:gap-[18px]"
        >
          <SectionHeading
            eyebrow="DATA FLOW"
            title="Who receives data, and why"
            intro="Credentials are never sent to email, push, GIF or AI providers. Edge providers carry API request bytes in transit when you submit them."
          />

          <div
            className={cx(PANEL, "hidden overflow-hidden lg:block")}
          >
            <div className="grid grid-cols-[170px_minmax(0,1.05fr)_minmax(0,1fr)] gap-x-3.5 bg-elevated px-5 py-[9px] text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim lg:text-[11px] lg:leading-4 xl:grid-cols-[190px_480px_minmax(0,1fr)]">
              <p>RECIPIENT</p>
              <p>WHAT IT RECEIVES</p>
              <p>WHY</p>
            </div>
            {EGRESS_ROWS.map(([who, what, why]) => (
              <div
                key={who}
                className="grid grid-cols-[170px_minmax(0,1.05fr)_minmax(0,1fr)] gap-x-3.5 border-t border-line px-5 py-2.5 xl:grid-cols-[190px_480px_minmax(0,1fr)]"
              >
                <p className="text-xs font-semibold leading-[1.45] text-ink lg:text-[13px]">
                  {who}
                </p>
                <p className="text-[11px] leading-[1.5] text-muted lg:text-[13px] lg:leading-[1.55]">{what}</p>
                <p className="text-[11px] leading-[1.5] text-muted lg:text-[13px] lg:leading-[1.55]">{why}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-3.5 lg:hidden">
            {EGRESS_ROWS.map(([who, what, why]) => (
              <article
                key={who}
                className={cx(
                  PANEL,
                  "flex flex-col gap-1 px-3 pb-[11px] pt-2.5",
                )}
              >
                <h3 className="text-xs font-semibold leading-4 text-ink lg:text-[14px] lg:leading-5">
                  {who}
                </h3>
                <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                  WHAT IT RECEIVES
                </p>
                <p className="text-[11px] leading-[1.45] text-muted">{what}</p>
                <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                  WHY
                </p>
                <p className="text-[11px] leading-[1.45] text-muted">{why}</p>
              </article>
            ))}
          </div>

          <Callout icon={Bot} padding="tight">
            AI is opt-in. AI Tutor sends your question, a few selected
            PDF-page/deck excerpts and — only when enabled in the chat — your
            private highlights, notes and drawings on the selected PDF (up to
            eight chunks total) to the configured provider. Flashcard AI review
            sends card drafts and selected source text. ISA theory grading runs
            only when you tap its Grade button and sends only your answered
            long answers plus the paper's model answer and key ideas.
            Attendance, chat, profile, email, TOTP and PESU credentials are not
            included.
          </Callout>
        </section>

        {/* Lifecycle */}
        <section
          id="retention"
          className="flex scroll-mt-24 flex-col gap-3.5 lg:gap-[18px]"
        >
          <SectionHeading
            eyebrow="LIFECYCLE"
            title="Retention, deletion and backups"
            intro="Production configuration as of 17 December 2026. Where deletion has limits, they are stated plainly."
          />

          <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1fr)_484px] xl:items-start xl:gap-4">
            <div className={cx(PANEL, "overflow-hidden")}>
              <div className="lg:hidden">
                <div className="bg-elevated px-3 py-2 text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                  RETENTION / DELETION
                </div>
                {RETENTION_ROWS.map(([data, rule]) => (
                  <div key={data} className="border-t border-line px-3 py-2">
                    <p className="text-xs font-semibold leading-4 text-ink lg:text-[14px] lg:leading-5">
                      {data}
                    </p>
                    <p className="mt-px text-[11px] leading-[1.45] text-muted">
                      {rule}
                    </p>
                  </div>
                ))}
              </div>
              <div className="hidden lg:block">
                <div className="flex items-start gap-3 bg-elevated px-4 py-[9px] text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim lg:text-[11px] lg:leading-4">
                  <span className="w-[190px] shrink-0">DATA</span>
                  <span className="min-w-0 flex-1">
                    RETENTION / DELETION
                  </span>
                </div>
                {RETENTION_ROWS.map(([data, rule]) => (
                  <div
                    key={data}
                    className="flex items-start gap-3 border-t border-line px-4 py-[9px]"
                  >
                    <p className="w-[190px] shrink-0 text-xs font-medium leading-[1.45] text-ink lg:text-[13px]">
                      {data}
                    </p>
                    <p className="min-w-0 flex-1 text-[11px] leading-[1.5] text-muted lg:text-[13px] lg:leading-[1.55]">
                      {rule}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <article
                className={cx(
                  PANEL,
                  "flex flex-col gap-[9px] p-3 pb-[13px] pt-3 lg:p-4",
                )}
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    className="size-4 shrink-0 text-lime"
                    aria-hidden="true"
                  />
                  <h3 className="text-[13px] font-semibold leading-5 text-ink lg:text-[15px] lg:leading-6">
                    Your controls right now
                  </h3>
                </div>
                <ul className="flex flex-col gap-[9px]">
                  {controls.map((control) => (
                    <Bullet key={control.title}>
                      <span className="block font-semibold leading-4 text-ink">
                        {control.title}
                      </span>
                      <span className="mt-px block">{control.body}</span>
                    </Bullet>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to="/settings"
                    className={cx(
                      BUTTON_BASE,
                      "h-8 gap-1.5 border border-line bg-elevated px-3 text-[11px] leading-4 text-ink hover:bg-hover lg:text-xs",
                    )}
                  >
                    Open Settings
                    <ArrowRight
                      className="size-3 shrink-0"
                      aria-hidden="true"
                    />
                  </Link>
                  <a
                    href="mailto:mandeeparora132@gmail.com?subject=PESU%20Pulse%20privacy%20request"
                    className={cx(
                      BUTTON_BASE,
                      "h-8 gap-1.5 px-2.5 text-[11px] leading-4 text-muted hover:bg-elevated hover:text-ink lg:px-[9px] lg:text-xs",
                    )}
                  >
                    <Mail className="size-3 shrink-0" aria-hidden="true" />
                    Contact operator
                  </a>
                </div>
              </article>

              <article
                className="flex flex-col gap-[7px] rounded-[14px] border border-warning-border bg-surface px-3 py-3 lg:px-4 lg:py-3.5"
              >
                <div className="flex items-center gap-2">
                  <Database
                    className="size-[15px] shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <h3 className="text-xs font-semibold leading-4 text-ink lg:text-[14px] lg:leading-5">
                    Backups
                  </h3>
                </div>
                <p className="text-[11px] leading-[1.45] text-muted lg:text-[14px] lg:leading-[1.55]">
                  A daily PostgreSQL dump stays on the database host for 14
                  days in a restricted directory. It is not copied off-host or
                  separately encrypted by PESU Pulse. Deleted data can remain
                  until those dumps expire, and the append-only admin audit log
                  is not automatically purged.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Verification */}
        <section
          id="verify"
          className="flex scroll-mt-24 flex-col gap-3.5 lg:gap-[18px]"
        >
          <SectionHeading
            eyebrow="VERIFICATION"
            title="What is open, what stays private, and what that proves"
            intro="Open-source privacy code is useful only if it is the code actually running. The backend imports the published package at a pinned commit; this page reports the version and commit from the live backend."
          />

          <div className="grid gap-3 xl:grid-cols-[minmax(0,591fr)_minmax(0,557fr)]">
            <article
              className={cx(
                PANEL,
                "flex flex-col gap-[7px] p-3 pb-[13px] pt-3 lg:gap-2 lg:p-4",
              )}
            >
              <div className="flex items-center gap-[7px] lg:gap-2">
                <Github
                  className="size-[15px] shrink-0 text-lime lg:size-4"
                  aria-hidden="true"
                />
                <h3 className="text-[13px] font-semibold leading-5 text-ink lg:text-[15px] lg:leading-6">
                  Open in pesu-pulse-privacy-core
                </h3>
              </div>
              <p className="text-[11px] leading-[1.45] text-muted lg:text-[14px] lg:leading-[1.55]">
                Apache-2.0 licensed package{" "}
                <a
                  href={releaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline decoration-line underline-offset-2 transition hover:text-ink"
                >
                  {live.release_tag}
                  <span className="sr-only"> (opens in new tab)</span>
                </a>{" "}
                at commit{" "}
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline decoration-line underline-offset-2 transition hover:text-ink"
                >
                  {live.source_commit.slice(0, 12)}
                  <span className="sr-only"> (opens in new tab)</span>
                </a>
                .
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {repoLinks.map(([label, href]) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-[30px] min-w-0 items-center justify-between gap-1 rounded-lg border border-line bg-elevated px-[9px] text-[11px] font-medium leading-4 text-muted transition hover:border-success-border hover:text-ink lg:gap-1.5 lg:px-2.5 lg:text-xs"
                  >
                    <span className="truncate">{label}</span>
                    <ExternalLink
                      className="size-[11px] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="sr-only"> (opens in new tab)</span>
                  </a>
                ))}
              </div>
            </article>

            <div className="grid gap-3 sm:grid-cols-2">
              <article
                className={cx(
                  PANEL,
                  "flex flex-col gap-[7px] p-[14px]",
                )}
              >
                <div className="flex items-center gap-[7px]">
                  <CheckCircle2
                    className="size-[14px] shrink-0 text-lime"
                    aria-hidden="true"
                  />
                  <h3 className="text-xs font-semibold leading-4 text-ink lg:text-[14px] lg:leading-5">
                    What it lets you verify
                  </h3>
                </div>
                <ul className="flex flex-col gap-[7px]">
                  {verifyBullets.map((bullet) => (
                    <Bullet key={bullet}>{bullet}</Bullet>
                  ))}
                </ul>
              </article>

              <article className="flex flex-col gap-[7px] rounded-[14px] border border-warning-border bg-surface p-[14px]">
                <div className="flex items-center gap-[7px]">
                  <TriangleAlert
                    className="size-[14px] shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <h3 className="text-xs font-semibold leading-4 text-ink lg:text-[14px] lg:leading-5">
                    What it does not prove
                  </h3>
                </div>
                <ul className="flex flex-col gap-[7px]">
                  {notProvedBullets.map((bullet) => (
                    <Bullet key={bullet} tone="amber">
                      {bullet}
                    </Bullet>
                  ))}
                </ul>
              </article>
            </div>
          </div>

          <article
            className={cx(
              PANEL,
              "flex flex-col gap-2.5 p-3 pb-[13px] pt-3 lg:p-4",
            )}
          >
            <div className="flex items-center gap-2">
              <LockKeyhole
                className="size-[15px] shrink-0 text-lime lg:size-4"
                aria-hidden="true"
              />
              <h3 className="text-[13px] font-semibold leading-5 text-ink lg:text-[15px] lg:leading-6">
                Kept private, and why
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-x-3.5 gap-y-3.5 lg:grid-cols-4 lg:gap-x-[18px] lg:gap-y-0">
              {privateItems.map((item) => (
                <div key={item.title} className="flex flex-col gap-1">
                  <h4 className="text-xs font-semibold leading-4 text-ink lg:text-[14px] lg:leading-5">
                    {item.title}
                  </h4>
                  <p className="text-[11px] leading-[1.45] text-muted lg:text-[14px] lg:leading-[1.55]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </article>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          className="flex scroll-mt-24 flex-col gap-3.5 lg:gap-[18px]"
        >
          <SectionHeading
            eyebrow="FAQ"
            title="Questions students actually ask"
            intro="Have a security or privacy concern? Email mandeeparora132@gmail.com with subject [SECURITY] PESU Pulse, or read the full FAQ in the repository."
          />

          <div className="grid gap-3 xl:grid-cols-2">
            <div className="flex flex-col gap-2.5 lg:gap-2">
              {FAQS.slice(0, 7).map((item, index) => (
                <FaqItem
                  key={item.q}
                  item={item}
                  defaultOpen={index === 0}
                />
              ))}
            </div>
            <div className="flex flex-col gap-2.5 lg:gap-2">
              {FAQS.slice(7).map((item) => (
                <FaqItem key={item.q} item={item} />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={docs.faq}
              target="_blank"
              rel="noreferrer"
              className={cx(
                BUTTON_BASE,
                "h-[34px] gap-1.5 border border-line bg-elevated px-3 text-[11px] leading-4 text-ink hover:bg-hover lg:text-xs",
              )}
            >
              <FileText
                className="size-[14px] shrink-0"
                aria-hidden="true"
              />
              Full FAQ in repo
              <ExternalLink
                className="size-3 shrink-0"
                aria-hidden="true"
              />
              <span className="sr-only"> (opens in new tab)</span>
            </a>
            <a
              href={securityUrl}
              target="_blank"
              rel="noreferrer"
              className={cx(
                BUTTON_BASE,
                "h-[34px] gap-1.5 border border-line bg-elevated px-3 text-[11px] leading-4 text-ink hover:bg-hover lg:text-xs",
              )}
            >
              <ShieldCheck
                className="size-[14px] shrink-0"
                aria-hidden="true"
              />
              Report a vulnerability
              <ExternalLink
                className="size-3 shrink-0"
                aria-hidden="true"
              />
              <span className="sr-only"> (opens in new tab)</span>
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2.5 px-4 pb-[22px] pt-[18px] lg:flex-row lg:items-start lg:justify-between lg:gap-6 lg:px-10 lg:pb-[22px] lg:pt-5 xl:px-[140px]">
          <div className="flex max-w-[760px] flex-col gap-[5px] text-[11px] leading-[1.45] text-dim lg:text-xs lg:leading-[1.6]">
            <p>
              Unofficial student project — not affiliated with or endorsed by
              PES University or PESU Academy. Production summary as of 17
              December 2026; repository documents are the detailed reference.
            </p>
            <p className="flex flex-wrap items-center gap-x-1 gap-y-0.5 leading-4">
              <span className="text-dim">Security contact:</span>
              <a
                href="mailto:mandeeparora132@gmail.com"
                className="text-sky transition hover:underline"
              >
                mandeeparora132@gmail.com
              </a>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium leading-4 text-muted lg:gap-x-3.5 lg:text-xs">
            <a
              href={docs.data_map}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-ink"
            >
              Data map
              <span className="sr-only"> (opens in new tab)</span>
            </a>
            <a
              href={docs.whitepaper}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-ink"
            >
              Whitepaper
              <span className="sr-only"> (opens in new tab)</span>
            </a>
            <a
              href={live.source_repository || REPO}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-ink"
            >
              GitHub
              <span className="sr-only"> (opens in new tab)</span>
            </a>
            <Link to="/" className="transition hover:text-ink">
              Open app
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
