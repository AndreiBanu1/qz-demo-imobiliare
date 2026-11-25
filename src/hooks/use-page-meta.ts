import { useEffect } from "react";
import type { PageMeta } from "@/config/pages";

const setMeta = (attr: "name" | "property", key: string, value: string) => {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = value;
};

// Each page is prerendered with its own head (src/seo/head.ts); this keeps it right after client-side navigation.
export const usePageMeta = (page: PageMeta) => {
  useEffect(() => {
    document.title = page.title;
    setMeta("name", "description", page.description);
    setMeta("name", "robots", "noindex, nofollow");
    setMeta("property", "og:title", page.title);
    setMeta("property", "og:description", page.description);
  }, [page]);
};
