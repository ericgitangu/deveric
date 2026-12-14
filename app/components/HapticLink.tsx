"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useHapticSnackbar } from "@/context/HapticSnackbarContext";

// Extra anchor attributes (aria-label, title, rel...) pass straight through,
// so icon-only links can carry an accessible name.
interface HapticLinkProps
  extends Omit<ComponentProps<"a">, "href" | "onClick" | "children"> {
  href: string;
  children: React.ReactNode;
  className?: string;
  external?: boolean;
  showToast?: boolean;
  toastMessage?: string;
}

export function HapticLink({
  href,
  children,
  className = "",
  external = false,
  showToast = false,
  toastMessage,
  ...rest
}: HapticLinkProps) {
  const { triggerHaptic, showSnackbar } = useHapticSnackbar();

  const handleClick = () => {
    triggerHaptic("navigation");
    if (showToast && toastMessage) {
      showSnackbar(toastMessage, "info");
    }
  };

  if (external) {
    return (
      <a
        {...rest}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        onClick={handleClick}
      >
        {children}
      </a>
    );
  }

  return (
    <Link {...rest} href={href} className={className} onClick={handleClick}>
      {children}
    </Link>
  );
}
