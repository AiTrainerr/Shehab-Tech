import Link from "next/link"

const sizes = {
  sm: "text-base",
  md: "text-xl",
  lg: "text-2xl",
} as const

// One logo for the whole site. The wordmark is always "SHEHAB TECH", Latin
// script left to right, whatever language the surrounding page is in.
export function Logo({
  size = "sm",
  href = "/",
  className = "",
}: {
  size?: keyof typeof sizes
  href?: string | null
  className?: string
}) {
  const mark = (
    <span dir="ltr" className={`font-bold tracking-tight text-foreground ${sizes[size]} ${className}`}>
      SHEHAB <span className="text-primary-text">TECH</span>
    </span>
  )
  if (!href) return mark
  return (
    <Link href={href} className="inline-flex items-center">
      {mark}
    </Link>
  )
}
