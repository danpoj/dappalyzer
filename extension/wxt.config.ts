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
    // storage: 팝업을 닫았다 열어도 같은 페이지는 다시 분석하지 않도록 탭별 결과를 storage.session 에 둔다
    permissions: ["activeTab", "scripting", "storage"],
    action: { default_title: "Analyze this page" },
  },
})
