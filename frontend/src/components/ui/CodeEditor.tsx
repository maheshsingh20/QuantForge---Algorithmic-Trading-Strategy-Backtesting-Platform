import { Suspense, lazy } from "react"
import { Skeleton } from "./skeleton"

const MonacoEditor = lazy(() =>
  import("@monaco-editor/react").then((m) => ({ default: m.default }))
)

interface CodeEditorProps {
  value: string
  onChange: (code: string) => void
  language?: "javascript" | "typescript"
  height?: string
  readOnly?: boolean
}

export function CodeEditor({
  value,
  onChange,
  language = "javascript",
  height = "400px",
  readOnly = false,
}: CodeEditorProps) {
  return (
    <Suspense fallback={<Skeleton style={{ height }} className="w-full" />}>
      <MonacoEditor
        height={height}
        language={language}
        value={value}
        onChange={(v) => onChange(v ?? "")}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 13,
          lineNumbers: "on",
          scrollBeyondLastLine: false,
          wordWrap: "on",
          tabSize: 2,
        }}
        theme="vs-light"
      />
    </Suspense>
  )
}
