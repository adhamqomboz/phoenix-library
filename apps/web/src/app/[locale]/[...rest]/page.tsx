import { notFound } from "next/navigation";

// Unknown paths under /ar or /en render app/[locale]/not-found.tsx inside the site layout.
export default function CatchAll() {
  notFound();
}
