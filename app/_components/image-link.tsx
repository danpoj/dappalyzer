"use client"

import { useState } from "react"

import { cn } from "@/lib/utils"

// 메타데이터의 이미지 URL(파비콘, og:image 등)을 이미지로 보여주고, 클릭하면 원본으로 이동한다.
// 외부 이미지를 불러오지 못하면(핫링크 차단, 404 등) 원래처럼 URL 텍스트 링크로 대신한다
export function ImageLink({
  href,
  variant,
}: {
  href: string
  variant: "icon" | "cover"
}) {
  const [failed, setFailed] = useState(false)

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={href}
      className={cn(
        failed
          ? "break-all underline-offset-4 hover:underline"
          : "inline-block rounded-md border bg-muted/40 transition-opacity hover:opacity-80"
      )}
    >
      {failed ? (
        href
      ) : (
        // 외부 사이트 이미지라 next/image 최적화 대상이 아니다
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={href}
          alt={href}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className={cn(
            "block rounded-md object-contain",
            variant === "icon" ? "size-10 p-1" : "max-h-40 w-auto max-w-full"
          )}
        />
      )}
    </a>
  )
}
