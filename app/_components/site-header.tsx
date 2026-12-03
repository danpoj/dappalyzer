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
      <a
        href={REPO_URL}
        target="_blank"
        rel="noreferrer"
        aria-label="GitHub repository"
        className={buttonVariants({ variant: "ghost", size: "icon" })}
      >
        <IconBrandGithub className="size-5" />
      </a>
    </header>
  )
}
