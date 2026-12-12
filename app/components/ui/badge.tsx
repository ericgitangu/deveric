import { type VariantProps, cva } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

// shadcn/ui Badge with the Contact board's tokens.
const badgeVariants = cva(
	"inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[0.7rem] [&_svg]:size-3",
	{
		variants: {
			variant: {
				default: "border-[color:var(--line)] text-[color:var(--text-faint)]",
				live: "border-emerald-500/30 text-emerald-600 dark:text-emerald-400",
				stale: "border-amber-500/30 text-amber-600 dark:text-amber-400",
			},
		},
		defaultVariants: { variant: "default" },
	},
);

export function Badge({
	className,
	variant,
	...props
}: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
	return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
