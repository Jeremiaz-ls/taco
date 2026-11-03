// AI-IMPLEMENTED
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", {
  variants: {
    variant: {
      neutral: "bg-muted text-muted-foreground",
      success: "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200",
      warning: "bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-300",
      danger: "bg-red-50 text-red-800 ring-1 ring-inset ring-red-200",
      info: "bg-accent text-accent-foreground ring-1 ring-inset ring-indigo-200",
    },
  },
  defaultVariants: { variant: "neutral" },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
