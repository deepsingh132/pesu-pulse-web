import { useLocation } from "react-router-dom";

/**
 * Routes where Jago must not interrupt an answer, a timed paper or the chat
 * composer.
 *
 * The duel room, ISA practice/mock, flashcard review and chat hide the floating
 * companion (and discovery nudges/modals) so he can never sit over the chat
 * send button on phones, PWA installs or desktop. List/setup pages keep him.
 */
export function isJagoFocusPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/chat" || path.startsWith("/chat/")) {
    return true;
  }
  if (path === "/study-buddy" || path.startsWith("/study-buddy/")) {
    return true;
  }
  if (path === "/study/review" || path.startsWith("/study/review/")) {
    return true;
  }
  if (/^\/study\/[^/]+\/review$/.test(path)) {
    return true;
  }
  if (/^\/duels\/\d+$/.test(path)) {
    return true;
  }
  return false;
}

export function useJagoFocusMode(): boolean {
  const { pathname } = useLocation();
  return isJagoFocusPath(pathname);
}
