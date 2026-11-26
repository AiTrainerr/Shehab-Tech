import * as React from "react"

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  helperText?: string
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = "", label, error, helperText, id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined)

    return (
      <div className="w-full space-y-1.5 text-start">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-semibold text-[#475569]">
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          className={`w-full min-h-[44px] px-3.5 py-2 text-sm text-[#0f172a] bg-white border ${
            error ? "border-[#b91c1c] focus:ring-[#b91c1c]/20" : "border-[#e2e8f0] focus:border-[#0B6B63] focus:ring-[#0B6B63]/15"
          } rounded-md outline-none transition-colors focus:ring-3 ${className}`}
          {...props}
        />
        {error && <p className="text-xs text-[#b91c1c] font-medium">{error}</p>}
        {!error && helperText && <p className="text-xs text-[#475569]">{helperText}</p>}
      </div>
    )
  }
)

Input.displayName = "Input"
