import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Copy,
  Link2,
  Loader2,
  Pause,
  RefreshCw,
  ShieldCheck,
  Swords,
  Timer,
  Trophy,
  UserPlus,
  XCircle,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  ProgressBar,
  Skeleton,
  cx,
} from "../components/ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { initials, relativeTime } from "../lib/format";
import type {
  DuelDeck,
  DuelDecksPayload,
  DuelListPayload,
  DuelPreview,
  DuelState,
  DuelSummary,
  SectionPayload,
} from "../lib/types";
import { useApi } from "../lib/useApi";
import { useRealtime } from "../lib/useRealtime";

const RESULT_TONE = {
  win: { label: "Win", tone: "lime" as const },
  loss: { label: "Loss", tone: "danger" as const },
  draw: { label: "Draw", tone: "muted" as const },
};

function PlayerAvatar({
  name,
  photo,
  className = "size-10",
}: {
  name: string;
  photo: string | null;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  if (photo && !broken) {
    return (
      <img
        src={photo}
        alt=""
        onError={() => setBroken(true)}
        className={cx("shrink-0 rounded-full object-cover", className)}
      />
    );
  }
  return (
    <span
      className={cx(
        "flex shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-semibold text-ink",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

function DuelStatusBadge({ status }: { status: DuelSummary["status"] }) {
  if (status === "active") return <Badge tone="lime">Live</Badge>;
  if (status === "pending") return <Badge tone="amber">Waiting</Badge>;
  if (status === "finished") return <Badge tone="muted">Finished</Badge>;
  return <Badge tone="muted">{status}</Badge>;
}

function ResultBadge({ result }: { result: DuelSummary["result"] }) {
  if (!result) return <Badge tone="muted">—</Badge>;
  const meta = RESULT_TONE[result];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

function endReasonLabel(reason: string): string {
  switch (reason) {
    case "completed":
      return "All ten questions completed.";
    case "forfeit":
      return "Opponent did not reconnect within 30 seconds.";
    case "abandoned":
      return "Both players left the duel.";
    case "declined":
      return "The invite was declined.";
    case "cancelled":
      return "The invite was cancelled.";
    case "expired":
      return "The invite expired.";
    default:
      return reason || "Duel ended.";
  }
}

function joinUrl(summary: DuelSummary): string {
  if (summary.join_url) return summary.join_url;
  if (typeof window === "undefined") return "";
  return `${window.location.origin}/duels/join/${summary.code}`;
}

