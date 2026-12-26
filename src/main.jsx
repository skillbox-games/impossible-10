import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createRouter, createHashHistory } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import "./index.css";
// v11.3 cache recovery: kill any stale SW/caches from older builds
try { navigator.serviceWorker?.getRegistrations?.().then((rs) => rs.forEach((r) => r.unregister())); } catch {}
try { window.caches?.keys?.().then((ks) => ks.forEach((k) => caches.delete(k))); } catch {}
const queryClient = new QueryClient();
const router = createRouter({ routeTree, history: createHashHistory(), context: { queryClient }, defaultPreload: "intent" });
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode><QueryClientProvider client={queryClient}><RouterProvider router={router}/></QueryClientProvider></React.StrictMode>
);
