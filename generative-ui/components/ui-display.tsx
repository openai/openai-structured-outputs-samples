import { Braces, X } from 'lucide-react'
import React, { useEffect, useRef } from 'react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { coy } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { getComponent } from '@/lib/components-mapping'
import type { GenerateUIArguments } from '@/lib/handle-message'

const UIDisplay = ({ args }: { args?: GenerateUIArguments }) => {
  const [showJSON, setShowJSON] = React.useState(false)

  const toggleShowJSON = () => {
    setShowJSON(!showJSON)
  }

  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (args) endRef.current?.scrollIntoView({ behavior: 'instant' })
  }, [args])

  return (
    <div className="flex justify-center items-center overflow-y-scroll rounded-lg px-8 py-2 h-full w-full">
      {args && (
        <div className="w-full relative my-2 h-[70vh]">
          <button
            type="button"
            aria-label="Toggle JSON"
            aria-pressed={showJSON}
            className="absolute right-4 top-4 z-10"
            onClick={toggleShowJSON}
          >
            {showJSON ? (
              <X
                size={20}
                className="cursor-pointer text-neutral-900 hover:text-neutral-700"
              />
            ) : (
              <Braces
                size={20}
                className="cursor-pointer text-neutral-900 hover:text-neutral-700"
              />
            )}
          </button>
          {showJSON ? (
            <div className="text-xs max-h-[500px] font-mono overflow-auto h-full w-full rounded-xl">
              <SyntaxHighlighter
                language="json"
                style={coy}
                customStyle={{
                  borderRadius: '0.75rem',
                  paddingTop: '16px',
                  paddingBottom: '16px',
                  marginTop: 0
                }}
              >
                {JSON.stringify(args, null, 2)}
              </SyntaxHighlighter>
            </div>
          ) : (
            <div className="py-12 h-full w-full">
              {getComponent(args.component)}
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}
    </div>
  )
}

export default UIDisplay
