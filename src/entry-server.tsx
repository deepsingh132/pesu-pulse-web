import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

import { LANDING_JSON_LD } from "./lib/landingContent";
import { LandingPage } from "./pages/Landing";

export function renderLanding(): { html: string; jsonLd: unknown } {
  const html = renderToString(
    <MemoryRouter initialEntries={["/"]}>
      <LandingPage />
    </MemoryRouter>,
  );
  return { html, jsonLd: LANDING_JSON_LD };
}
