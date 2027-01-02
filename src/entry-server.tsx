import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

import {
  LANDING_JSON_LD,
  TRUST_DESCRIPTION,
  TRUST_TITLE,
  TRUST_URL,
} from "./lib/landingContent";
import { LandingPage } from "./pages/Landing";
import { TrustPage } from "./pages/Trust";

export function renderLanding(): { html: string; jsonLd: unknown } {
  const html = renderToString(
    <MemoryRouter initialEntries={["/"]}>
      <LandingPage />
    </MemoryRouter>,
  );
  return { html, jsonLd: LANDING_JSON_LD };
}

export function renderTrust(): {
  html: string;
  title: string;
  description: string;
  url: string;
} {
  const html = renderToString(
    <MemoryRouter initialEntries={["/trust"]}>
      <TrustPage />
    </MemoryRouter>,
  );
  return {
    html,
    title: TRUST_TITLE,
    description: TRUST_DESCRIPTION,
    url: TRUST_URL,
  };
}
