import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

// shadcn/ui Card, themed with the Contact board's tokens (--surface, --line,
// --radius, --text) so it sits beside the board's tiles without a seam.

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
	return (
		<div
			className={cn(
				"rounded-[var(--radius)] border border-[color:var(--line)] bg-[color:var(--surface)] text-[color:var(--text)]",
				className,
			)}
			{...props}
		/>
	);
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
	return <div className={cn("flex flex-col gap-1 p-5 pb-2", className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
	return (
		<h3
			className={cn("text-[0.95rem] font-semibold tracking-tight text-[color:var(--text)]", className)}
			{...props}
		/>
	);
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
	return <p className={cn("text-[0.82rem] text-[color:var(--text-faint)]", className)} {...props} />;
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
	return <div className={cn("p-5 pt-2", className)} {...props} />;
}
