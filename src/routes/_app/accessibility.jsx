import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPages";
export const Route = createFileRoute("/_app/accessibility")({ head: () => ({ meta: [{ title: "Accessibility Statement — TRAP TOWN 10" }] }), component: () => <LegalPage page="accessibility" /> });
