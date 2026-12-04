import { cn } from "@/lib/utils"

// skills.sh 의 "TRY IT NOW" 같은 모노스페이스 대문자 섹션 라벨
export function SectionLabel({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <h2
      className={cn(
        "mb-4 font-mono text-sm tracking-wide uppercase",
        className
      )}
    >
      {children}
    </h2>
  )
}
