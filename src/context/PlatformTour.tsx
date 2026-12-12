import {
  X,
  ArrowLeft,
  ArrowRight,
  Check,
  Sparkles,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";

import { Jago } from "../components/Jago";
import { Badge, Button } from "../components/ui";
import { api } from "../lib/api";
import { buildOnboardingSteps } from "../lib/onboarding";
import { clearPrefetchedApi, prefetchApi } from "../lib/useApi";
import { useAuth } from "./Auth";

interface PlatformTourValue {
  active: boolean;
  stepIndex: number;
  totalSteps: number;
  start: () => void;
  stop: () => void;
}

const PlatformTourContext = createContext<PlatformTourValue | null>(null);
const LOCAL_COMPLETE_PREFIX = "pesu-pulse:onboarding-complete:";

function localKey(userId: number | undefined): string {
  return userId ? `${LOCAL_COMPLETE_PREFIX}${userId}` : "";
}

function readLocal(key: string): boolean {
  if (!key) return false;
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeLocal(key: string) {
  if (!key) return;
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    /* private mode */
  }
}

function isVisible(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return false;
  const style = window.getComputedStyle(element);
  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    Number(style.opacity || "1") > 0
  );
}

function findTarget(selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    for (const element of Array.from(
      document.querySelectorAll<HTMLElement>(selector),
    )) {
      if (isVisible(element)) return element;
    }
  }
  return null;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const DEFAULT_SELECTORS = ["main header", "main h1", "main .panel"];

