import { Link } from "@tanstack/react-router";

export function NotFound({ children }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
      <span className="animate-bounce-soft text-7xl">🦊🕳️</span>
      <h1 className="font-heading text-outline text-4xl font-extrabold text-white">404 — Wrong trap!</h1>
      <p className="font-semibold text-white/85 text-outline-sm">
        {children ?? "This page fell into a trap. The game is back this way."}
      </p>
      <div className="flex gap-3">
        <button onClick={() => window.history.back()} className="btn-3d btn-pink px-6 py-3 text-lg">← BACK</button>
        <Link to="/" className="btn-3d btn-green px-6 py-3 text-lg">▶ PLAY</Link>
      </div>
    </div>
  );
}
