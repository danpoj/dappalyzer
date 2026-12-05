import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import { applyTheme, readTheme } from "@/lib/theme"

import { App } from "./App"
import "./style.css"

// 첫 렌더 전에 테마를 걸어 깜빡임을 막는다
applyTheme(readTheme())

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
