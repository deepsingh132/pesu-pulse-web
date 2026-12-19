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
 * Connect to the chat/duel WebSocket with a short-lived ticket.
 * Uses the direct API host from the ticket response; same-origin is only a
 * fallback for older servers that omit the direct URLs. Vercel/Cloudflare
 * frontends do not proxy WebSocket upgrades, so probing same-origin only
 * produced a failed WS request in the console.
 * Returns whether a socket is currently connected; callers keep a polling
 * fallback when it is false.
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

          ws.onopen = () => {
            if (settled || disposed) {
              ws.close();
              return;
            }
            settled = true;
            window.clearTimeout(connectTimeout);
            socket = ws;
            attempt = 0;
            setConnected(true);
            pingTimer = window.setInterval(() => {
              try {
                ws.send(JSON.stringify({ type: "ping" }));
              } catch {
                /* ignore */
              }
            }, 25_000);
          };
          ws.onmessage = (message) => {
            try {
              const parsed = JSON.parse(String(message.data));
              if (parsed && typeof parsed.type === "string") {
                handlerRef.current(parsed as RealtimeEvent);
              }
            } catch {
              /* ignore malformed frame */
            }
          };
          ws.onerror = () => fail();
          ws.onclose = () => {
            if (!settled) {
              fail();
              return;
            }
            if (socket === ws) {
              socket = undefined;
              if (pingTimer !== undefined) {
                window.clearInterval(pingTimer);
                pingTimer = undefined;
              }
              setConnected(false);
              schedule();
            }
          };
        };

        tryAt(0);
      })();
    }

    void connect();
    return () => {
      disposed = true;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      if (pingTimer !== undefined) window.clearInterval(pingTimer);
      if (socket) {
        try {
          socket.close();
        } catch {
          /* ignore */
        }
      }
    };
  }, [kind, matchId]);

  return connected;
}
