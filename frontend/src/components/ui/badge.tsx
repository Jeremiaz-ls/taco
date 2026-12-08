// AI-IMPLEMENTED
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", {
  variants: {
    variant: {
      neutral: "bg-muted text-muted-foreground",
      success: "bg-success-bg text-success-fg ring-1 ring-inset ring-success-ring",
      warning: "bg-warning-bg text-warning-fg ring-1 ring-inset ring-warning-ring",
      danger: "bg-danger-bg text-danger-fg ring-1 ring-inset ring-danger-ring",
      info: "bg-accent text-accent-foreground ring-1 ring-inset ring-info-ring",
    },
  },
  defaultVariants: { variant: "neutral" },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
