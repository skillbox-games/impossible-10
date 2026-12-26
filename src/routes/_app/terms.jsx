
import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPages";
export const Route = createFileRoute("/_app/terms")({ head: () => ({ meta: [{ title: "Terms of Use — TRAP TOWN 10" }] }), component: () => <LegalPage page="terms" /> });
