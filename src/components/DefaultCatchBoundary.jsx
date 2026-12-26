import { Link } from "@tanstack/react-router";

export function DefaultCatchBoundary() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
      <span className="animate-bounce-soft text-7xl">🦊💥</span>
      <h1 className="font-heading text-outline text-3xl font-extrabold text-white">Oops, a trap exploded!</h1>
      <p className="font-semibold text-white/85 text-outline-sm">
        Something went wrong on this screen. Your progress is saved — jump back in.
      </p>
      <div className="flex gap-3">
        <button onClick={() => window.location.reload()} className="btn-3d btn-green px-6 py-3 text-lg">↻ RELOAD</button>
        <Link to="/" className="btn-3d btn-blue px-6 py-3 text-lg">🏠 HOME</Link>
      </div>
    </div>
  );
}
