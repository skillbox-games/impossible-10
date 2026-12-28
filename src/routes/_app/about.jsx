import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPages";
export const Route = createFileRoute("/_app/about")({ head: () => ({ meta: [{ title: "About — TRAP TOWN 10" }, { name: "description", content: "About TRAP TOWN 10: an original free browser game with 10 maps, 100 trap levels, tournaments and regular updates." }] }), component: () => <LegalPage page="about" /> });
