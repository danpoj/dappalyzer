import type { ComponentProps } from "react"

// app/icon.svg 의 D 마크. 배경 없이 currentColor 로 칠해서 버튼 글자색을 따라간다
export function BrandMark(props: ComponentProps<"svg">) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden="true"
      {...props}
    >
      <path
        fillRule="evenodd"
        d="M7 6H19L26 13V19L19 26H7ZM11 10V22H17.5L22 17.5V14.5L17.5 10Z"
      />
    </svg>
  )
}
