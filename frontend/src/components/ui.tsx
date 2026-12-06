// import { forwardRef } from "react";
// import { cn } from "@/lib/utils";

// // --- Button ---
// export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
//   variant?: "primary" | "outline" | "ghost";
// }

// export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
//   ({ className, variant = "primary", ...props }, ref) => {
//     const variants = {
//       primary: "bg-blue-600 text-white hover:bg-blue-700",
//       outline: "border border-gray-300 bg-white hover:bg-gray-50 text-gray-700",
//       ghost: "hover:bg-gray-100 text-gray-700",
//     };
//     return (
//       <button
//         ref={ref}
//         className={cn(
//           "inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:pointer-events-none",
//           variants[variant],
//           className
//         )}
//         {...props}
//       />
//     );
//   }
// );
// Button.displayName = "Button";

// // --- Input ---
// export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

// export const Input = forwardRef<HTMLInputElement, InputProps>(
//   ({ className, ...props }, ref) => (
//     <input
//       ref={ref}
//       className={cn(
//         "flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50",
//         className
//       )}
//       {...props}
//     />
//   )
// );
// Input.displayName = "Input";

// // --- Label ---
// export const Label = ({ children, className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
//   <label className={cn("text-sm font-medium text-gray-700", className)} {...props}>
//     {children}
//   </label>
// );







import { forwardRef } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline" | "ghost";
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      asChild = false,
      ...props
    },
    ref
  ) => {
    const variants = {
      primary: "bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500",
      outline:
        "border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-700 dark:text-slate-200",
      ghost: "hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-700 dark:text-slate-200",
    };

    const Comp = asChild ? Slot : "button";

    return (
      <Comp
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:pointer-events-none",
          variants[variant],
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

// --- Input ---
export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex h-10 w-full rounded-md border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
);

Input.displayName = "Input";

// --- Label ---
export const Label = ({
  children,
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label
    className={cn("text-sm font-medium text-gray-700 dark:text-slate-200", className)}
    {...props}
  >
    {children}
  </label>
);
