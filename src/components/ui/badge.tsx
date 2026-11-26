import * as React from "react"

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "neutral" | "success" | "warning" | "danger" | "accent"
}

export function Badge({ className = "", variant = "neutral", children, ...props }: BadgeProps) {
  const variants = {
    neutral: "bg-[#f1f5f9] text-[#475569] border-[#e2e8f0]",
    success: "bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]",
    warning: "bg-[#fffbeb] text-[#b45309] border-[#fde68a]",
    danger: "bg-[#fef2f2] text-[#b91c1c] border-[#fecaca]",
    accent: "bg-[#f0fdfa] text-[#0B6B63] border-[#99f6e4]",
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded border ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  )
}
