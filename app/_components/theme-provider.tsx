"use client"

import { ThemeProvider as NextThemesProvider } from "next-themes"

// html 의 .dark 클래스와 color-scheme 을 사용자가 고른 테마에 맞춰 바꾼다
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  )
}
