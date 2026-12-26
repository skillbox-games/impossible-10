import { Outlet, createRootRoute } from "@tanstack/react-router";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { NotFound } from "@/components/NotFound";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/AuthContext";
import { OfflineBanner } from "@/components/game/PwaPrompt";
import { ProfileProvider } from "@/lib/ProfileContext";
export const Route = createRootRoute({
  errorComponent: DefaultCatchBoundary,
  notFoundComponent: () => <NotFound />,
  component: () => (
    <AuthProvider><ProfileProvider><OfflineBanner /><Outlet /><Toaster position="top-center" /></ProfileProvider></AuthProvider>
  ),
});
