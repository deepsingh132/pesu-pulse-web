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

export function SectionPolls() {
  const toast = useToast();
  const { data, loading, refetch } = useApi<{ polls: SectionPoll[] }>(
    "/section/polls",
    { pollMs: 60_000 },
  );
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [busy, setBusy] = useState(false);

  async function create() {
    const clean = options.map((value) => value.trim()).filter(Boolean);
    if (question.trim().length < 3 || clean.length < 2) {
      toast.push("Add a question and at least two options", "error");
      return;
    }
    setBusy(true);
    try {
      await api.post("/section/polls", {
        question: question.trim(),
        options: clean,
      });
      setQuestion("");
      setOptions(["", ""]);
      await refetch(true);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not create poll",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function vote(poll: SectionPoll, optionId: number) {
    try {
      await api.post(`/section/polls/${poll.id}/vote`, { option_id: optionId });
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not vote", "error");
    }
  }

  async function close(poll: SectionPoll) {
    try {
      await api.post(`/section/polls/${poll.id}/close`);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not close", "error");
    }
  }

  async function remove(poll: SectionPoll) {
    if (!window.confirm("Delete this poll?")) return;
    try {
      await api.del(`/section/polls/${poll.id}`);
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete", "error");
    }
  }

  const polls = data?.polls ?? [];
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <p className="mb-2 text-sm font-semibold text-ink">Ask your section</p>
        <Input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Which elective are you taking?"
          maxLength={240}
        />
        <div className="mt-2 space-y-2">
          {options.map((option, index) => (
            <div key={index} className="flex gap-2">
              <Input
                value={option}
                onChange={(event) =>
                  setOptions((prev) =>
                    prev.map((value, i) => (i === index ? event.target.value : value)),
                  )
                }
                placeholder={`Option ${index + 1}`}
                maxLength={120}
              />
              {options.length > 2 ? (
                <button
                  type="button"
                  onClick={() =>
                    setOptions((prev) => prev.filter((_, i) => i !== index))
                  }
                  className="rounded-lg px-2 text-dim hover:text-danger"
                  aria-label="Remove option"
                >
                  <Trash2 className="size-4" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setOptions((prev) => [...prev, ""])}
            disabled={options.length >= 8}
            className="inline-flex items-center gap-1 text-[11px] text-sky disabled:opacity-40"
          >
            <Plus className="size-3" /> Add option
          </button>
          <Button size="sm" onClick={() => void create()} loading={busy}>
            Create poll
          </Button>
        </div>
      </Card>

