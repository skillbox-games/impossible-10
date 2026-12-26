
import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPages";
export const Route = createFileRoute("/_app/terms")({ component: () => <LegalPage page="terms" /> });
