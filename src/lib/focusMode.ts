import { useLocation } from "react-router-dom";

/**
 * Routes where Jago must not interrupt an answer or a timed paper.
 *
 * The duel room, ISA practice/mock and flashcard review all hide the floating
 * companion and every discovery nudge/modal. The list/setup pages keep him.
 */
export function isJagoFocusPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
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
