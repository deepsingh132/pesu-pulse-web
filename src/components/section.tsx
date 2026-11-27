import {
  CalendarClock,
  Check,
  Layers,
  Megaphone,
  MessageCircle,
  Plus,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { useState } from "react";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  Skeleton,
  cx,
} from "./ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { pct, relativeTime, shortDate } from "../lib/format";
import type {
  SectionDoubt,
  SectionPoll,
  SectionPost,
  SectionPulse,
  SharedDeck,
} from "../lib/types";
import { useApi } from "../lib/useApi";

function Composer({
  placeholder,
  value,
  onChange,
  onSubmit,
  busy,
  action = "Post",
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  busy: boolean;
  action?: string;
}) {
  return (
    <div className="flex items-end gap-2">
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={2}
        maxLength={1200}
        className="min-h-10 flex-1 resize-none rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink placeholder:text-dim outline-none focus:border-lime/60"
      />
      <Button
        size="sm"
        onClick={onSubmit}
        loading={busy}
        disabled={!value.trim()}
      >
        {action}
      </Button>
    </div>
  );
}

