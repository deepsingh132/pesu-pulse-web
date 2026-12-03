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

      <Card className="flex flex-wrap items-center justify-between gap-3 border-lime/25 bg-lime/[0.04] p-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">Study this deck</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
            Import a private copy with your own schedule. The original deck is
            not changed.
          </p>
        </div>
        {importedId ? (
          <Link to={`/study/${importedId}`}>
            <Button size="sm">
              <Layers className="size-3.5" /> Open imported deck
            </Button>
          </Link>
        ) : (
          <Button size="sm" loading={importing} onClick={() => void importDeck()}>
            <Download className="size-3.5" /> Import to my decks
          </Button>
        )}
      </Card>

      <div className="space-y-3">
        {data.cards.map((card, index) => (
          <Card key={`${index}-${card.front.slice(0, 24)}`} className="p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-dim">Card {index + 1}</span>
              {card.tags
                .split(" ")
                .filter((tag) => tag.startsWith("type::"))
                .map((tag) => (
                  <Badge key={tag} tone="muted">
                    {tag.replace("type::", "")}
                  </Badge>
                ))}
            </div>
            <CardBody
              html={card.front_html}
              text={card.front}
              className="text-sm font-medium text-ink"
            />
            <div className="mt-3 border-t border-line/70 pt-3">
              <p className="text-[10px] uppercase tracking-[0.16em] text-dim">
                Answer
              </p>
              <CardBody
                html={card.back_html}
                text={card.back}
                className="mt-1 text-xs leading-relaxed text-muted"
              />
            </div>
          </Card>
        ))}
      </div>

      <p className="flex items-center gap-1.5 text-[10px] text-dim">
        <Layers className="size-3" /> Shared by a PESU Pulse student. Only share
        decks you have permission to distribute.
      </p>
    </div>
  );
}
