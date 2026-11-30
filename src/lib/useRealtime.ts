import { useEffect, useRef, useState } from "react";

import { api } from "./api";

export interface RealtimeEvent {
  type: string;
  data: Record<string, unknown>;
}

interface WsTicket {
  ticket: string;
  expires_in: number;
  chat_url: string;
  duels_url: string;
}

/**
 * Optional realtime transport. The standalone demo has no backend, so it
 * reports offline and lets pages use their polling fallbacks.
 */
export function useRealtime(
  kind: "chat" | "duels",
  onEvent: (event: RealtimeEvent) => void,
  matchId?: number,
): boolean {
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (import.meta.env.VITE_DEMO_MODE !== "false") {
      setConnected(false);
      return;
    }
    let disposed = false;
    let socket: WebSocket | undefined;
    let retryTimer: number | undefined;
    let pingTimer: number | undefined;
    let attempt = 0;

    function schedule() {
      if (disposed) return;
      retryTimer = window.setTimeout(
        () => void connect(),
        Math.min(10000, 1500 * Math.pow(1.5, attempt++)),
      );
    }

    function connect() {
      if (disposed) return;
      void (async () => {
        let ticket: WsTicket;
        try {
          const response = await api.post<WsTicket>("/ws/ticket");
          ticket = response;
        } catch {
          setConnected(false);
          schedule();
          return;
        }
        if (disposed) return;

        const path =
          kind === "chat"
            ? "/api/ws/chat"
            : `/api/ws/duels?match_id=${encodeURIComponent(String(matchId ?? ""))}`;
        const separator = path.includes("?") ? "&" : "?";
        const query = `ticket=${encodeURIComponent(ticket.ticket)}`;
        const protocol = window.location.protocol === "https:" ? "wss" : "ws";
        const sameOrigin = `${protocol}://${window.location.host}${path}${separator}${query}`;
        const directBase =
          kind === "chat" ? ticket.chat_url : ticket.duels_url;
        // The ticket response returns bare endpoints, so the direct URL always
        // starts its own query string.
        const direct = directBase
          ? `${directBase}?${query}${
              kind === "duels"
                ? `&match_id=${encodeURIComponent(String(matchId ?? ""))}`
                : ""
            }`
          : "";
        // Direct WSS is canonical. Only probe same-origin if an older backend
        // did not provide direct URLs.
        const urls = [direct || sameOrigin];

        const tryAt = (index: number) => {
          if (disposed || index >= urls.length) {
            setConnected(false);
            schedule();
            return;
          }
          const ws = new WebSocket(urls[index]);
          let settled = false;

          const fail = () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(connectTimeout);
            try {
              ws.close();
            } catch {
              /* ignore */
            }
            tryAt(index + 1);
          };
          const connectTimeout = window.setTimeout(fail, 4000);

