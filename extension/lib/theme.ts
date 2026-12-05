// 팝업 테마. 사용자가 고르기 전에는 브라우저(시스템) 테마를 따른다.
// localStorage 는 동기로 읽을 수 있어 팝업이 열릴 때 테마가 깜빡이지 않는다
export type Theme = "light" | "dark"

const KEY = "theme"

const systemTheme = (): Theme =>
  matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"

export function readTheme(): Theme {
  const saved = localStorage.getItem(KEY)
  return saved === "light" || saved === "dark" ? saved : systemTheme()
}

export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark")
}

export function saveTheme(theme: Theme) {
  localStorage.setItem(KEY, theme)
  applyTheme(theme)
}
