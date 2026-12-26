import { cn } from "@/lib/utils";

const VARIANTS = {
  primary: "btn-3d btn-green",
  accent: "btn-3d btn-pink",
  ghost: "btn-3d btn-blue",
  danger: "btn-3d btn-orange",
};

const SIZES = {
  lg: "h-16 px-8 text-xl",
  md: "px-6 text-base py-3.5",
  sm: "h-11 px-4 text-sm",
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