
import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPages";
export const Route = createFileRoute("/_app/deletion")({ component: () => <LegalPage page="deletion" /> });
