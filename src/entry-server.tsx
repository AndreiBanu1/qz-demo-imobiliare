// Server entry used only at build time by scripts/prerender.mjs to write static HTML for each route.
import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import AppRoutes from "./AppRoutes";

export const render = (url: string): string =>
  renderToString(
    <StrictMode>
      <StaticRouter location={url} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AppRoutes />
      </StaticRouter>
    </StrictMode>,
  );

export { pages, notFoundPage } from "./config/pages";
export { renderHead } from "./seo/head";
