import { ArrowLeft, Download, EyeOff, Layers } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { Badge, Button, Card, ErrorState, Skeleton } from "../components/ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { useApi } from "../lib/useApi";

interface SharedCard {
  front: string;
  back: string;
  front_html: string;
  back_html: string;
  tags: string;
}

interface SharedDeckPayload {
  deck: {
    title: string;
    subject_code: string;
    subject_title: string;
    card_count: number;
    shared_at: string | null;
  };
  cards: SharedCard[];
  scope: "link";
}

function CardBody({
  html,
  text,
  className,
}: {
  html: string;
  text: string;
  className?: string;
}) {
  if (html) {
    return (
      <div
        className={`card-html ${className ?? ""}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }
  return <p className={`whitespace-pre-wrap break-words ${className ?? ""}`}>{text}</p>;
}

export function SharedDeckPage() {
  const { token = "" } = useParams();
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<SharedDeckPayload>(
    token ? `/flashcards/shared/${encodeURIComponent(token)}` : null,
  );
  const [importing, setImporting] = useState(false);
  const [importedId, setImportedId] = useState<number | null>(null);

  async function importDeck() {
    setImporting(true);
    try {
      const result = await api.post<{
        id: number;
        cards: number;
        already_imported: boolean;
      }>(`/flashcards/shared/${encodeURIComponent(token)}/copy`);
      setImportedId(result.id);
      toast.push(
        result.already_imported
          ? "This deck is already in your study decks."
          : `Imported ${result.cards} card${result.cards === 1 ? "" : "s"} to your study decks.`,
        "success",
      );
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not import this deck.",
        "error",
      );
    } finally {
      setImporting(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <Card>
        <ErrorState
          title="Shared deck not available"
          body={error ?? "This link may have been revoked or the deck was deleted."}
          onRetry={() => void refetch()}
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <header>
        <Link
          to="/study"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" /> Study
        </Link>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
          <EyeOff className="size-3.5" /> Unlisted shared deck
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          {data.deck.title}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {data.deck.subject_title || data.deck.subject_code || "Shared deck"} ·{" "}
          {data.deck.card_count} cards
        </p>
        <p className="mt-2 text-[11px] leading-relaxed text-dim">
          This link is unlisted. It is visible only to signed-in PESU Pulse
          students who have the link; it does not appear in search or a public
          library.
        </p>
      </header>

