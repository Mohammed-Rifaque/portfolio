import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

/**
 * shadcn-style Button: one component, variants via cva, `asChild` to render a link (or any element)
 * with button styling. The looks live in globals.css (.btn, .btn-primary, …) so plain HTML can share them.
 */
export const buttonVariants = cva("btn", {
  variants: {
    variant: {
      primary: "btn-primary",
      outline: "btn-outline",
      ghost: "btn-ghost",
    },
    size: {
      md: "",
      sm: "btn-sm",
      icon: "icon-btn",
    },
  },
  compoundVariants: [{ size: "icon", class: "!px-0" }],
  defaultVariants: { variant: "primary", size: "md" },
});

export type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  const cls = size === "icon" ? "icon-btn" : buttonVariants({ variant, size });
  return <Comp className={className ? `${cls} ${className}` : cls} {...props} />;
}
