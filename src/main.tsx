import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AuthProvider } from "./context/Auth";
import { ToastProvider } from "./context/Toast";
import { installDemoApi } from "./demo/mockApi";
import { applyA11yPreferences } from "./lib/a11y";
import "./index.css";

applyA11yPreferences();
installDemoApi();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorBoundary>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("message", (event) => {
    const data = event.data;
    if (data?.type === "open-url" && typeof data.url === "string") {
      try {
        const target = new URL(data.url, window.location.origin);
        if (target.origin !== window.location.origin) return;
        const next = `${target.pathname}${target.search}${target.hash}`;
        if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== next) {
          window.location.assign(next);
        }
      } catch {
        /* ignore malformed notification URLs */
      }
    }
    if (data?.type === "open-chat" && window.location.pathname !== "/chat") {
      window.location.assign("/chat");
    }
  });
  if (import.meta.env.PROD) {
    window.addEventListener("load", () => {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    });
  }
}
