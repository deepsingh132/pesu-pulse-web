import { ArrowLeft, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Skeleton,
} from "../components/ui";
import { AiTutorChat } from "../components/AiTutorChat";
import { ByokManager, ByokModal } from "../components/ByokManager";
import { ApiError, api } from "../lib/api";
import type {
  AiTutorStatus,
  Flashcard,
  FlashcardDeck,
  MaterialDocumentContext,
  MaterialSubject,
} from "../lib/types";
import { useApi } from "../lib/useApi";

export function AiTutorPage() {
  const { data: status, loading, error, refetch } = useApi<AiTutorStatus>(
    "/ai/status",
  );
  const { data: materialData } = useApi<{ subjects: MaterialSubject[] }>(
    "/materials",
  );
  const [params, setParams] = useSearchParams();
  const docId = params.get("doc_id") || "";
  const page = Math.max(0, Number(params.get("page")) || 0);
  const source = params.get("source") || "";
  const deckId = Math.max(0, Number(params.get("deck_id")) || 0);
  const cardId = Math.max(0, Number(params.get("card_id")) || 0);
  const documentContextQuery = docId
    ? `/materials/document-context?doc_id=${encodeURIComponent(docId)}${
        source ? `&source=${encodeURIComponent(source)}` : ""
      }`
    : null;
  const { data: documentContext } = useApi<MaterialDocumentContext>(
    documentContextQuery,
  );
  const { data: deckData } = useApi<{
    deck: FlashcardDeck;
    cards: Flashcard[];
  }>(deckId ? `/flashcards/decks/${deckId}` : null);
  const contextTitle =
    params.get("title") ||
    documentContext?.title ||
    deckData?.deck.title ||
    (cardId ? "Selected card" : "");
  const [enabling, setEnabling] = useState(false);
  const [enableError, setEnableError] = useState<string | null>(null);
  const [byokOpen, setByokOpen] = useState(false);

  const paramSubjectId = Math.max(0, Number(params.get("subject_id")) || 0);
  const inferredSubjectId =
    documentContext?.subject_id ||
    paramSubjectId ||
    deckData?.deck.subject_id ||
    0;
  const baseSubjects = materialData?.subjects ?? [];
  const inferredSubject: MaterialSubject | null =
    inferredSubjectId > 0 &&
    !baseSubjects.some((subject) => subject.subject_id === inferredSubjectId)
      ? {
          subject_id: inferredSubjectId,
          code:
            documentContext?.subject_code ||
            params.get("subject_code") ||
            deckData?.deck.subject_code ||
            "",
          title:
            documentContext?.subject_title ||
            params.get("subject_title") ||
            deckData?.deck.subject_title ||
            `Subject ${inferredSubjectId}`,
          type: "",
          status: "",
        }
      : null;
  const subjects = inferredSubject ? [...baseSubjects, inferredSubject] : baseSubjects;

  async function enable() {
    setEnabling(true);
    setEnableError(null);
    try {
      await api.patch("/settings", { ai_tutor_enabled: true });
      await refetch(true);
    } catch (err) {
      setEnableError(
        err instanceof ApiError ? err.message : "Could not enable AI Tutor.",
      );
    } finally {
      setEnabling(false);
    }
  }

  if (loading && !status) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-52" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (error && !status) {
    return (
      <Card>
        <ErrorState
          title="Could not load AI Tutor"
          body={error}
          onRetry={() => void refetch()}
        />
      </Card>
    );
  }

  if (!status) return null;

  return (
    <div className="space-y-2.5 lg:space-y-4">
      <header>
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/study"
              className="inline-flex items-center gap-1 text-[11px] leading-4 text-dim transition hover:text-ink"
            >
              <ArrowLeft className="size-3" aria-hidden="true" /> Study
            </Link>
            <span
              className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase leading-3 tracking-[0.12em] text-dim"
            >
              <Sparkles className="size-3 text-sky" aria-hidden="true" /> AI
              Tutor
            </span>
          </div>
          <button
            type="button"
            onClick={() => setByokOpen(true)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-muted transition hover:text-ink lg:hidden"
          >
            <KeyRound className="size-3.5" aria-hidden="true" /> API key
          </button>
        </div>
        <h1 className="mt-1 text-[30px] font-semibold leading-9 tracking-[-0.02em] text-ink lg:mt-1.5">
          Ask your course material
        </h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-4 text-muted lg:leading-5">
          <span className="hidden sm:inline">
            Cited answers from your PDFs and decks — grounded in your material,
            never previous turns.
          </span>
          <span className="sm:hidden">
            Cited answers from your PDFs and decks.
          </span>
        </p>
      </header>

      {!status.configured ? (
        <Card>
          <EmptyState
            title="AI Tutor is not configured"
            body="The server has no AI provider key. Add GEMINI_API_KEY, GROQ_API_KEY or OPENROUTER_API_KEY to the backend environment, then restart the service."
            action={
              <Link to="/settings">
                <Button variant="secondary">Open settings</Button>
              </Link>
            }
          />
        </Card>
      ) : !status.opted_in ? (
        <div className="grid gap-4 lg:grid-cols-[272px_minmax(0,1fr)] lg:items-start">
          <div className="hidden lg:block">
            <ByokManager status={status} onChanged={() => void refetch(true)} />
          </div>
          <Card>
            <CardHeader
              title="Enable AI Tutor?"
              subtitle="Optional, off by default"
              icon={<ShieldCheck className="size-4" />}
            />
            <div className="space-y-3 p-5 text-xs leading-relaxed text-muted">
              <p>
                When you ask a question, PESU Pulse sends only the most relevant
                course excerpts (usually 2–8 pages), plus your private notes,
                highlights and drawings on the selected PDF when you choose to
                include them, to{" "}
                <strong className="text-ink">
                  {status.providers.length
                    ? status.providers.join(", ")
                    : status.byok_keys
                        .map((item) => item.provider)
                        .join(", ") || "the configured provider"}
                </strong>
                , along with your current question. It does not send your PESU
                password, attendance, chat or profile.
              </p>
              <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-amber">
                Free AI tiers may use submitted content to improve their
                products. Do not ask about confidential material you are not
                allowed to share.
              </p>
              {enableError ? (
                <p role="alert" className="text-[11px] text-danger">
                  {enableError}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => void enable()} loading={enabling}>
                  Enable AI Tutor
                </Button>
                <span className="text-[11px] text-dim">
                  You can turn it off again in Settings.
                </span>
              </div>
            </div>
          </Card>
        </div>
      ) : (
        <AiTutorChat
          status={status}
          subjects={subjects}
          docId={docId}
          page={page}
          source={source}
          deckId={deckId}
          cardId={cardId}
          contextTitle={contextTitle}
          inferredSubjectId={inferredSubjectId}
          annotationCount={documentContext?.annotation_count ?? 0}
          onClearContext={() => setParams({}, { replace: true })}
          onStatus={() => void refetch(true)}
        />
      )}

      <ByokModal
        open={byokOpen}
        onClose={() => setByokOpen(false)}
        status={status}
        onChanged={() => void refetch(true)}
      />
    </div>
  );
}
