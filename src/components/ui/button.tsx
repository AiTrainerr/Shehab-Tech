import * as React from "react"

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger"
  size?: "sm" | "md" | "lg"
  isLoading?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = "", variant = "primary", size = "md", isLoading = false, disabled, children, ...props }, ref) => {
    const baseStyles = "inline-flex items-center justify-center font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6B63] focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"

    const variants = {
      primary: "bg-[#1e293b] text-white hover:bg-[#0f172a] active:bg-[#020617] border border-[#1e293b]",
      secondary: "bg-[#f8fafc] text-[#0f172a] hover:bg-[#f1f5f9] border border-[#e2e8f0]",
      outline: "bg-transparent text-[#0f172a] hover:bg-[#f8fafc] border border-[#cbd5e1]",
      ghost: "bg-transparent text-[#475569] hover:text-[#0f172a] hover:bg-[#f1f5f9]",
      danger: "bg-[#b91c1c] text-white hover:bg-[#991b1b] border border-[#b91c1c]",
    }

    const sizes = {
      sm: "h-9 px-3 text-xs gap-1.5",
      md: "min-h-[44px] px-4 py-2 text-sm gap-2",
      lg: "min-h-[48px] px-6 py-2.5 text-base gap-2.5",
    }

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
        {...props}
      >
        {isLoading && (
          <svg className="animate-spin -ms-1 me-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
          </svg>
        )}
        {children}
      </button>
    )
  }
)

Button.displayName = "Button"
