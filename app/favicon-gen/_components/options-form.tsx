"use client"

import { useId } from "react"

import { Input } from "@/components/ui/input"
import type { FaviconOptions } from "@/lib/favicon/bundle"

export function OptionsForm({
  options,
  onChange,
}: {
  options: FaviconOptions
  onChange: (patch: Partial<FaviconOptions>) => void
}) {
  const id = useId()

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="App name" htmlFor={`${id}-name`}>
          <Input
            id={`${id}-name`}
            value={options.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="My App"
          />
        </Field>
        <Field label="Short name" htmlFor={`${id}-short`}>
          <Input
            id={`${id}-short`}
            value={options.shortName}
            onChange={(e) => onChange({ shortName: e.target.value })}
            placeholder={options.name || "App"}
            maxLength={24}
          />
        </Field>
        <ColorField
          id={`${id}-bg`}
          label="Background"
          value={options.backgroundColor}
          onChange={(backgroundColor) => onChange({ backgroundColor })}
        />
        <ColorField
          id={`${id}-theme`}
          label="Theme color"
          value={options.themeColor}
          onChange={(themeColor) => onChange({ themeColor })}
        />
      </div>

      <Field
        label={`Padding · ${Math.round(options.padding * 100)}%`}
        htmlFor={`${id}-padding`}
      >
        <input
          id={`${id}-padding`}
          type="range"
          min={0}
          max={0.3}
          step={0.01}
          value={options.padding}
          onChange={(e) => onChange({ padding: Number(e.target.value) })}
          className="h-9 w-full accent-primary"
        />
      </Field>

      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={options.fillBackground}
          onChange={(e) => onChange({ fillBackground: e.target.checked })}
          className="mt-0.5 size-4 accent-primary"
        />
        <span>
          Fill background on every icon
          <span className="block text-muted-foreground">
            Apple touch and maskable icons are always filled; turn this on to
            fill the browser tab icons too.
          </span>
        </span>
      </label>
    </div>
  )
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={htmlFor}
        className="font-mono text-xs tracking-wide text-muted-foreground uppercase"
      >
        {label}
      </label>
      {children}
    </div>
  )
}

function ColorField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <Field label={label} htmlFor={id}>
      <div className="flex h-9 items-center gap-3 rounded-4xl border border-input bg-input/30 pr-3 pl-1.5 has-focus-visible:border-ring has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
        <input
          id={id}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="size-6 cursor-pointer rounded-full border-0 bg-transparent p-0 outline-none [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border [&::-webkit-color-swatch-wrapper]:p-0"
        />
        <span className="font-mono text-sm uppercase">{value}</span>
      </div>
    </Field>
  )
}
