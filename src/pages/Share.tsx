import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  FileText,
  Inbox,
  Link2,
  Loader2,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { Button, Card, CardHeader, EmptyState, ErrorState, Skeleton } from "../components/ui";
import { JagoCoach } from "../components/JagoCoach";
import { ApiError, api } from "../lib/api";
import type { SharedItem } from "../lib/types";
import { useApi } from "../lib/useApi";

const DB_NAME = "pesu-pulse-share";
const STORE = "shares";

interface LocalShare {
  id: string;
  title: string;
  text: string;
  url: string;
  files: { name: string; type: string; size: number; blob: Blob }[];
  createdAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readShares(): Promise<LocalShare[]> {
  const db = await openDb();
  const rows = await new Promise<LocalShare[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result as LocalShare[]);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

async function removeShare(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

function sizeLabel(bytes: number): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function uploadShare(entry: LocalShare): Promise<number> {
  let saved = 0;
  if (entry.files.length) {
    for (const file of entry.files) {
      const body = new FormData();
      body.append("title", entry.title || file.name.replace(/\.[^.]+$/, ""));
      body.append("file", file.blob, file.name);
      const response = await fetch("/api/share/file", {
        method: "POST",
        credentials: "include",
        body,
      });
      if (!response.ok) {
        let message = "Could not save the file.";
        try {
          const data = await response.json();
          if (typeof data?.detail === "string") message = data.detail;
        } catch {
          /* ignore */
        }
        throw new ApiError(response.status, message);
      }
      saved += 1;
    }
    return saved;
  }
  await api.post("/share/link", {
    title: entry.title,
    url: entry.url,
    text: entry.text,
  });
  return 1;
}

