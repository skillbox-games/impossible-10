
import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPages";
export const Route = createFileRoute("/_app/cookies")({ head: () => ({ meta: [{ title: "Cookie Policy — TRAP TOWN 10" }] }), component: () => <LegalPage page="cookies" /> });
