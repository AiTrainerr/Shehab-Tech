import * as React from "react"

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: React.ElementType
}

export function Card({ as: Component = "div", className = "", children, ...props }: CardProps) {
  return (
    <Component
      className={`bg-white border border-[#e2e8f0] rounded-lg p-5 sm:p-6 shadow-sm ${className}`}
      {...props}
    >
      {children}
    </Component>
  )
}

export function CardHeader({ className = "", children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`space-y-1.5 mb-4 ${className}`} {...props}>{children}</div>
}

export function CardTitle({ className = "", children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={`text-lg font-semibold text-[#0f172a] ${className}`} {...props}>{children}</h3>
}

export function CardDescription({ className = "", children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={`text-sm text-[#475569] leading-relaxed ${className}`} {...props}>{children}</p>
}

export function CardContent({ className = "", children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={className} {...props}>{children}</div>
}
