import { useEffect, useRef } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { Layout } from "@/components/chrome";
import { pageFor } from "@/config/pages";
import { usePageMeta } from "@/hooks/use-page-meta";
import { markHydrated } from "@/hooks/use-url-state";
import Explorer from "@/pages/Explorer";
import List from "@/pages/List";
import { BlockPage, FloorPage } from "@/pages/Building";
import ApartmentPage from "@/pages/ApartmentPage";
import Viewing from "@/pages/Viewing";
import { AboutDemo, NotFoundContent, Privacy } from "@/pages/static";

// Router-agnostic: the browser wraps this in BrowserRouter (entry-client.tsx), the prerender step in StaticRouter
// (entry-server.tsx). Each route must also be listed in src/config/pages.ts so it gets prerendered.
export default function AppRoutes() {
  const { pathname } = useLocation();
  usePageMeta(pageFor(pathname));

  useEffect(() => {
    markHydrated();
    // On <html>, outside the React root, so no hydration mismatch. End-to-end tests wait for it.
    document.documentElement.dataset.hydrated = "true";
  }, []);

  // After a client-side navigation to another page, start at the top. Query changes (filters, selection) don't scroll.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <Layout>
      <Routes>
        <Route index element={<Explorer />} />
        <Route path="/apartamente" element={<List />} />
        <Route path="/apartamente/:id" element={<ApartmentPage />} />
        <Route path="/bloc/:bloc" element={<BlockPage />} />
        <Route path="/bloc/:bloc/etaj/:etaj" element={<FloorPage />} />
        <Route path="/vizionare" element={<Viewing />} />
        <Route path="/despre-demo" element={<AboutDemo />} />
        <Route path="/confidentialitate" element={<Privacy />} />
        <Route path="*" element={<NotFoundContent />} />
      </Routes>
    </Layout>
  );
}
