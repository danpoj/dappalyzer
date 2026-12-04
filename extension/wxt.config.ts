import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "wxt"

// https://wxt.dev/api/config.html
export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: "Dappalyzer",
    description:
      "See the frameworks, analytics, ads and CDNs behind the site you're on.",
    // activeTab: 툴바 아이콘을 누른 탭에만 잠깐 접근한다 (모든 사이트 권한을 요구하지 않는다)
    // scripting: 그 탭에서 페이지 정보를 모으는 함수를 실행한다
    permissions: ["activeTab", "scripting"],
    action: { default_title: "Analyze this page" },
  },
})
