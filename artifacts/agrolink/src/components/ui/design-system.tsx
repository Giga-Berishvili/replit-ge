import React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { motion, HTMLMotionProps } from "framer-motion";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "destructive";
  size?: "sm" | "md" | "lg" | "icon";
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", isLoading, children, disabled, ...props }, ref) => {
    const base = "inline-flex items-center justify-center rounded-xl font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-4 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.97] select-none";

    const variants = {
      primary:     "bg-primary text-primary-foreground shadow-md shadow-primary/20 hover:bg-primary/90 hover:-translate-y-px focus-visible:ring-primary/25",
      secondary:   "bg-secondary text-secondary-foreground hover:bg-secondary/80 focus-visible:ring-secondary/30",
      outline:     "border border-border bg-card text-foreground hover:border-primary/50 hover:text-primary focus-visible:ring-primary/20",
      ghost:       "bg-transparent hover:bg-muted text-foreground focus-visible:ring-muted",
      destructive: "bg-destructive text-destructive-foreground shadow-md shadow-destructive/20 hover:bg-destructive/90 hover:-translate-y-px focus-visible:ring-destructive/25",
    };

    const sizes = {
      sm:   "h-9 px-3.5 text-sm gap-1.5",
      md:   "h-10 px-5 text-sm gap-2",
      lg:   "h-12 px-7 text-base gap-2",
      icon: "h-10 w-10",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading && (
          <span className="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "interactive" | "flat" | "elevated";
}

export const Card = ({ className, variant = "default", ...props }: CardProps) => {
  const variants = {
    default:     "bg-card border border-card-border rounded-2xl shadow-sm",
    interactive: "bg-card border border-card-border rounded-2xl shadow-sm hover:shadow-md hover:border-primary/25 transition-all duration-200 cursor-pointer",
    flat:        "bg-muted/40 border border-border/60 rounded-2xl",
    elevated:    "bg-card border border-card-border rounded-2xl shadow-md",
  };
  return <div className={cn(variants[variant], className)} {...props} />;
};

export const Badge = ({
  children,
  variant = "default",
  className,
}: {
  children: React.ReactNode;
  variant?: "default" | "success" | "warning" | "danger" | "outline" | "neutral";
  className?: string;
}) => {
  const variants = {
    default: "bg-secondary text-secondary-foreground",
    success: "bg-primary/10 text-primary border border-primary/20",
    warning: "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800",
    danger:  "bg-destructive/10 text-destructive border border-destructive/20",
    outline: "bg-transparent border border-border text-muted-foreground",
    neutral: "bg-muted text-muted-foreground",
  };
  return (
    <span className={cn("inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-wide", variants[variant], className)}>
      {children}
    </span>
  );
};

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      className={cn(
        "flex h-11 w-full rounded-xl border border-input bg-card px-4 py-2 text-sm placeholder:text-muted-foreground",
        "focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15",
        "disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-150",
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = "Input";

export const Label = React.forwardRef<HTMLLabelElement, React.LabelHTMLAttributes<HTMLLabelElement>>(
  ({ className, ...props }, ref) => (
    <label
      ref={ref}
      className={cn("text-sm font-semibold leading-none text-foreground mb-2 block peer-disabled:cursor-not-allowed peer-disabled:opacity-70", className)}
      {...props}
    />
  )
);
Label.displayName = "Label";

export const PageTransition = ({ children, className, ...props }: HTMLMotionProps<"div">) => (
  <motion.div
    initial={{ opacity: 0, y: 6 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -6 }}
    transition={{ duration: 0.22, ease: "easeOut" }}
    className={className}
    {...props}
  >
    {children}
  </motion.div>
);

export const Divider = ({ className }: { className?: string }) => (
  <div className={cn("border-t border-border/60 my-4", className)} />
);

export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn("animate-pulse bg-muted rounded-lg", className)} />
);
