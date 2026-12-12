import { Slot } from "@radix-ui/react-slot";
import { type VariantProps, cva } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

// shadcn/ui Button with the Contact board's tokens.
const buttonVariants = cva(
	"inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-[0.8rem] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:shrink-0",
	{
		variants: {
			variant: {
				default: "bg-[color:var(--accent)] text-white hover:opacity-90",
				outline:
					"border border-[color:var(--line)] bg-transparent text-[color:var(--text-dim)] hover:border-[color:var(--line-strong)] hover:bg-[color:var(--surface-hover)] hover:text-[color:var(--text)]",
				ghost: "text-[color:var(--text-dim)] hover:bg-[color:var(--surface-hover)] hover:text-[color:var(--text)]",
			},
			size: {
				default: "h-8 px-3",
				sm: "h-7 px-2.5",
				icon: "size-8",
			},
		},
		defaultVariants: { variant: "outline", size: "default" },
	},
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
	VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
	const Comp = asChild ? Slot : "button";
	return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };
