import Link from "next/link"
import { IconBrandGithub } from "@tabler/icons-react"

import { buttonVariants } from "@/components/ui/button"

const REPO_URL = "https://github.com/danpoj/dappalyzer"

export function SiteHeader() {
  return (
    <header className="flex h-16 items-center justify-between px-6">
      <Link
        href="/"
        className="font-mono text-sm font-semibold tracking-wide uppercase"
      >
        Dappalyzer
      </Link>
      <nav className="flex items-center gap-1">
        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="GitHub repository"
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <IconBrandGithub className="size-5" />
        </a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- /api/* 는 Hono 라우트라 Link 로 클라이언트 이동하면 안 된다 */}
        <a
          href="/api/docs"
          className={buttonVariants({
            variant: "ghost",
            className: "font-mono tracking-wide uppercase",
          })}
        >
          API
        </a>
      </nav>
    </header>
  )
}
