
import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPages";
export const Route = createFileRoute("/_app/privacy")({ head: () => ({ meta: [{ title: "Privacy Policy — TRAP TOWN 10" }] }), component: () => <LegalPage page="privacy" /> });
