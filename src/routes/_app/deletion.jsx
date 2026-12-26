
import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPages";
export const Route = createFileRoute("/_app/deletion")({ head: () => ({ meta: [{ title: "Delete Account — TRAP TOWN 10" }] }), component: () => <LegalPage page="deletion" /> });
