import { Suspense } from "react"

import { detect, type Detected } from "@/lib/detect"

// webappanalyzer 아이콘은 app/icons/[name]/route.ts 가 GitHub 에서 받아 내보낸다
const iconUrl = (icon = "default.svg") => `/icons/${encodeURIComponent(icon)}`

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto max-w-2xl p-6 text-sm">
      <h1 className="mb-4 text-lg font-medium">Dappalyzer</h1>
      <form className="mb-6 flex gap-2">
        <input
          name="url"
          placeholder="example.com"
          className="flex-1 border px-2 py-1"
          required
        />
        <button className="border px-3 py-1">분석</button>
      </form>

      <pre className="absolute top-0 left-0 font-[family-name:'Fira_Mono'] text-[12px] leading-[125%] tracking-[-1px] whitespace-pre text-foreground select-none lg:text-[15px]">
        ███████ ██ ██ ██ ██ ██ ███████ ██ ██ ██ ██ ██ ██ ██ ███████ █████ ██ ██
        ██ ███████ ██ ██ ██ ██ ██ ██ ██ ███████ ██ ██ ██ ███████ ███████ ███████
      </pre>
      <Suspense fallback={<p>분석 중...</p>}>
        <Result searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Result({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const { url } = await searchParams
  if (typeof url !== "string" || !url) return null

  let techs
  try {
    techs = await detect(url)
  } catch (e) {
    return <p className="text-red-600">요청 실패: {String(e)}</p>
  }

  if (techs.length === 0) return <p>감지된 기술이 없습니다.</p>

  const site = techs.filter((t) => !t.dnsOnly)
  const dns = techs.filter((t) => t.dnsOnly)

  return (
    <>
      {site.length > 0 ? (
        <TechTable techs={site} />
      ) : (
        <p>감지된 기술이 없습니다.</p>
      )}
      {dns.length > 0 && (
        <>
          <h2 className="mt-8 mb-1 font-medium">DNS 레코드로 확인된 서비스</h2>
          <p className="mb-2 text-xs text-muted-foreground">
            MX·TXT 등 도메인 설정에서 찾은 것으로, 사이트 자체보다는 이 조직이
            쓰는 서비스일 수 있습니다.
          </p>
          <TechTable techs={dns} />
        </>
      )}
    </>
  )
}

function TechTable({ techs }: { techs: Detected[] }) {
  return (
    <table className="w-full">
      <thead>
        <tr className="text-left">
          <th>Category</th>
          <th>Tech</th>
          <th>Evidence</th>
        </tr>
      </thead>
      <tbody>
        {techs.map((t) => (
          <tr key={t.name} className="border-t align-top">
            <td className="py-1">{t.categories.join(", ")}</td>
            <td>
              {/* SVG 는 next/image 로도 최적화되지 않으므로 그냥 img 를 쓴다 */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={iconUrl(t.icon)}
                alt=""
                width={16}
                height={16}
                loading="lazy"
                className="mr-1.5 inline-block size-4 object-contain align-[-3px]"
              />
              {t.website ? (
                <a
                  href={t.website}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  {t.name}
                </a>
              ) : (
                t.name
              )}{" "}
              {t.version}
              {t.confidence < 100 && (
                <span className="text-xs text-muted-foreground">
                  {" "}
                  ({t.confidence}%)
                </span>
              )}
            </td>
            <td className="font-mono text-xs break-all text-muted-foreground">
              {t.evidence}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
