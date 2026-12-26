import { cn } from "@/lib/utils";

const VARIANTS = {
  primary:
    "bg-emerald-400 text-[#0a0714] hover:bg-emerald-300 shadow-[0_0_40px_-6px_rgba(0,255,190,0.85)]",
  accent:
    "bg-fuchsia-500 text-white hover:bg-fuchsia-400 shadow-[0_0_40px_-8px_rgba(232,64,255,0.85)]",
  ghost:
    "bg-white/[0.04] text-white border border-white/15 hover:bg-white/[0.09] backdrop-blur",
  danger:
    "bg-rose-500 text-white hover:bg-rose-400 shadow-[0_0_40px_-8px_rgba(255,59,92,0.85)]",
};

const SIZES = {
  lg: "h-16 px-8 text-lg rounded-2xl",
  md: "px-6 text-base rounded-xl py-3.5",
  sm: "h-11 px-4 text-sm rounded-lg",
};

export function NeonButton({
  children,
  variant = "primary",
  size = "md",
  className,
  as: Tag = "button",
  ...props
}) {
  return (
    <Tag
      className={cn(
        "font-heading inline-flex items-center justify-center gap-2 transition-all duration-200",
        "active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0714]",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}

export default NeonButton;