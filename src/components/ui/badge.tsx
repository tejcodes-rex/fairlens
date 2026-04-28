"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default:
          "bg-indigo-500/20 text-indigo-300 border border-indigo-400/20",
        secondary:
          "bg-white/10 text-white/70 border border-white/10",
        destructive:
          "bg-red-500/20 text-red-300 border border-red-400/20",
        outline:
          "bg-transparent text-white/70 border border-white/20",
        success:
          "bg-emerald-500/20 text-emerald-300 border border-emerald-400/20",
        warning:
          "bg-amber-500/20 text-amber-300 border border-amber-400/20",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
);
Badge.displayName = "Badge";

export { Badge, badgeVariants };
