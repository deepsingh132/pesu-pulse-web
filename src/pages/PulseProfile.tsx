import {
  ArrowLeft,
  Crown,
  Flame,
  Lock,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { BadgeMedal } from "../components/BadgeArt";
import { ProfileFrame } from "../components/ProfileFrame";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Skeleton,
} from "../components/ui";
import { useAuth } from "../context/Auth";
import { initials } from "../lib/format";
import type { PulseProfile } from "../lib/types";
import { useApi } from "../lib/useApi";
import type { ProfileFrameKey } from "../lib/profileFrame";

function joined(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

export function PulseProfilePage() {
  const { userId } = useParams();
  const id = Number(userId);
  const { user } = useAuth();
  const [photoBroken, setPhotoBroken] = useState(false);
  const { data, loading, error, refetch } = useApi<PulseProfile>(
    Number.isFinite(id) && id > 0 ? `/profile/${id}` : null,
  );

  if (!Number.isFinite(id) || id <= 0) {
    return (
      <Card className="p-6">
        <EmptyState
          icon={<Lock className="size-4" />}
          title="Profile link not valid"
          body="Open a student from the section directory to see their Pulse profile."
        />
      </Card>
    );
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-52 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card className="p-6">
        <EmptyState
          icon={<Lock className="size-4" />}
          title="This profile is not available"
          body="It may be private, limited to another section or course, or the student has hidden it."
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  }

  if (!data) return null;

  const frame = data.frame as ProfileFrameKey;
  const exclusiveTitles = new Set(data.exclusive_titles ?? []);
  const secondary =
    data.display_name && data.display_name !== data.name
      ? data.display_name
      : null;
  const classLine = [
    data.class_name,
    data.program,
    data.branch,
    data.section,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-5">
      <header>
        <Link
          to="/section"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" /> Section
        </Link>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
          <Sparkles className="size-3.5" /> Pulse profile
        </p>
      </header>

