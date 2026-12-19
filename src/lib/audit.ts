export interface AuditEntrySummary {
  action: string;
  detail: Record<string, unknown>;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function playerRows(value: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === "object",
  );
}

/**
 * Human-readable summary for durable Pulse Duel lifecycle entries.
 * Returns null for every other audit action so the generic renderer handles it.
 */
export function duelAuditSummary(entry: AuditEntrySummary): string | null {
  if (
    entry.action !== "duel.match.started" &&
    entry.action !== "duel.match.finished"
  ) {
    return null;
  }
  const detail = entry.detail;
  const mode =
    text(detail.mode_label) ||
    (text(detail.mode) === "multi" ? "Multi-versus" : "1v1");
  const deck = text(detail.deck_title) || "Untitled deck";
  const matchLabel =
    detail.match_id !== undefined && detail.match_id !== null
      ? `Match #${String(detail.match_id)}`
      : "Match";
  const players = playerRows(detail.players);
  const roster = players
    .map((player) => {
      const name = text(player.name) || "Student";
      const label = text(player.role) === "host" ? `${name} (host)` : name;
      if (
        entry.action === "duel.match.finished" &&
        typeof player.score === "number"
      ) {
        return `${label} ${player.score}`;
      }
      return label;
    })
    .join(" vs ");
  if (entry.action === "duel.match.started") {
    return `${matchLabel} · ${mode} · ${deck}${roster ? ` · ${roster}` : ""}`;
  }
  const winner = text(detail.winner_name);
  const outcome = winner ? `Winner: ${winner}` : "Draw";
  const reason = text(detail.end_reason).replace(/_/g, " ") || "finished";
  return `${matchLabel} · ${mode} · ${deck} · ${outcome} (${reason})${
    roster ? ` · ${roster}` : ""
  }`;
}
