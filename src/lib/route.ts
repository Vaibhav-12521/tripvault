import { useSyncExternalStore } from "react";

// Pages live after the # in the address, so Back, refresh and bookmarks work without a server.
const read = () => location.hash.replace(/^#\/?/, "");

export function useRoute() {
  const path = useSyncExternalStore((f) => { addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, read);
  const [page = "", id = ""] = path.split("/");
  return { page: page || "dashboard", id };
}
export const go = (path: string) => { location.hash = "/" + path; };
