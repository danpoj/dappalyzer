"use client"

import { useEffect, useState } from "react"
import { IconPhotoUp } from "@tabler/icons-react"

import { ACCEPTED_TYPES } from "@/lib/favicon/source"
import { cn } from "@/lib/utils"

// 파일 선택, 드래그 앤 드롭, 클립보드 붙여넣기(⌘V) 세 가지로 이미지를 받는다
export function Dropzone({
  onFile,
  compact,
}: {
  onFile: (file: File) => void
  compact?: boolean
}) {
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) =>
        f.type.startsWith("image/")
      )
      if (file) {
        e.preventDefault()
        onFile(file)
      }
    }
    window.addEventListener("paste", onPaste)
    return () => window.removeEventListener("paste", onPaste)
  }, [onFile])

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        const file = e.dataTransfer.files[0]
        if (file) onFile(file)
      }}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed text-center transition-colors hover:bg-muted/50 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
        compact ? "px-4 py-5" : "px-6 py-16",
        dragging && "border-foreground bg-muted/50"
      )}
    >
      <input
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          // 같은 파일을 다시 골라도 change 가 일어나도록 비운다
          e.target.value = ""
        }}
      />
      {!compact && (
        <span className="flex size-10 items-center justify-center rounded-lg bg-muted">
          <IconPhotoUp className="size-5" />
        </span>
      )}
      <span className="text-sm">
        <span className="font-semibold">
          {compact ? "Replace image" : "Drop an image"}
        </span>
        <span className="text-muted-foreground">
          {" "}
          or click to browse · paste with ⌘V
        </span>
      </span>
      {!compact && (
        <span className="font-mono text-xs text-muted-foreground uppercase">
          PNG · JPG · WebP · SVG · square, 512px or larger works best
        </span>
      )}
    </label>
  )
}
