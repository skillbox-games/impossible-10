
import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPages";
export const Route = createFileRoute("/_app/contact")({ head: () => ({ meta: [{ title: "Contact — TRAP TOWN 10" }] }), component: () => <LegalPage page="contact" /> });
