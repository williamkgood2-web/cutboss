import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-40",
  {
    variants: {
      variant: {
        default:
          "bg-accent text-accent-fg transition-[transform,background-color,color,opacity,box-shadow] duration-[var(--motion-quick)] ease-[var(--ease-out)] active:not-disabled:scale-[0.96]",
        secondary:
          "bg-surface text-fg shadow-[var(--shadow-border)] transition-[transform,background-color,color,opacity,box-shadow] duration-[var(--motion-quick)] ease-[var(--ease-out)] active:not-disabled:scale-[0.96]",
        ghost:
          "bg-transparent text-fg hover:bg-surface transition-[transform,background-color,color,opacity,box-shadow] duration-[var(--motion-quick)] ease-[var(--ease-out)] active:not-disabled:scale-[0.96]",
        outline:
          "bg-transparent text-fg shadow-[var(--shadow-border)] transition-[transform,background-color,color,opacity,box-shadow] duration-[var(--motion-quick)] ease-[var(--ease-out)] active:not-disabled:scale-[0.96]",
        danger:
          "bg-danger text-danger-fg transition-[transform,background-color,color,opacity,box-shadow] duration-[var(--motion-quick)] ease-[var(--ease-out)] active:not-disabled:scale-[0.96]",
        /** Hardwood calculator key. Face, depth and press travel come from .cb-key in styles.css. */
        key: "cb-key",
      },
      size: {
        default: "h-11 min-h-11 rounded-md px-4 text-base",
        lg: "h-14 min-h-14 rounded-md px-5 text-lg",
        icon: "size-11 min-h-11 rounded-md p-0",
        keypad: "h-full min-h-9 text-xl font-semibold",
        keypadSm: "h-full min-h-8 px-0.5 text-sm font-semibold",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
