import { Sparkles, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";

import { Jago } from "../components/Jago";
import { Button, Modal } from "../components/ui";
import { JagoCompanion } from "../components/JagoCompanion";
import { api } from "../lib/api";
import { FEATURES, featureByKey, type FeatureTour } from "../lib/features";
import { useJagoFocusMode } from "../lib/focusMode";
import { useAuth } from "./Auth";
import { usePlatformTour } from "./PlatformTour";

interface DiscoveryState {
  feature_key: string;
  seen_at: string | null;
  dismissed_at: string | null;
  completed_at: string | null;
}

interface Surface {
  feature: FeatureTour;
  method: "nudge" | "modal";
  reason?: string;
}

export interface DiscoveryContext {
  flashcard_due: number;
  at_risk_subjects: number;
  shared_items: number;
  indexed_pdfs: number;
  ai_configured: boolean;
}

const EMPTY_CONTEXT: DiscoveryContext = {
  flashcard_due: 0,
  at_risk_subjects: 0,
  shared_items: 0,
  indexed_pdfs: 0,
  ai_configured: false,
};

interface DiscoveryValue {
  features: FeatureTour[];
  states: Record<string, DiscoveryState>;
  startTour: (feature: FeatureTour) => void;
  markDismissed: (feature: FeatureTour) => void;
  markCompleted: (feature: FeatureTour) => void;
}

const DiscoveryContext = createContext<DiscoveryValue | null>(null);
const PENDING_KEY = "pesu-pulse-pending-tour";
const DAY_MS = 24 * 60 * 60 * 1000;

function hash(value: string): number {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function seeded(seed: number): () => number {
  let value = seed;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function readTime(key: string): number {
  try {
    return Number(window.localStorage.getItem(key) || 0);
  } catch {
    return 0;
  }
}

function writeTime(key: string, value: number) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    /* private mode */
  }
}

