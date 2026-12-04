// /api/* 요청을 전부 Hono 앱(lib/api.ts)으로 넘긴다
import { app } from "@/lib/api"

const handler = (req: Request) => app.fetch(req)

export const GET = handler
export const POST = handler
export const OPTIONS = handler
