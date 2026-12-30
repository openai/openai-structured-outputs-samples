'use client'

import type React from 'react'
import { useRef, useState } from 'react'
import Chat from '@/components/chat'
import UIDisplay from '@/components/ui-display'
import { PROMPT_SUGGESTIONS } from '@/lib/constants'
import { type GenerateUIArguments, handleMessage } from '@/lib/handle-message'

const MainInterface: React.FC = () => {
  const [args, setArgs] = useState<GenerateUIArguments>()
  const [suggestion, setSuggestion] = useState<string>()
  const [error, setError] = useState(false)
  const activeRequest = useRef<AbortController | null>(null)

  const handleSendMessage = async (message: string) => {
    if (!message.trim()) return
    activeRequest.current?.abort()
    const controller = new AbortController()
    activeRequest.current = controller
    setError(false)
    setArgs(undefined)
    try {
      await handleMessage(message, setArgs, controller)
    } catch {
      if (activeRequest.current === controller) setError(true)
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null
        setSuggestion(undefined)
      }
    }
  }

  return (
    <div className="flex flex-col justify-between gap-4 w-full h-screen pt-4 px-24 items-center">
      <div className="w-full flex-1 md:w-2/3 flex flex-col items-center justify-center gap-2">
        <Chat onSendMessage={handleSendMessage} suggestion={suggestion} />
        <div className="flex items-center gap-2 py-2 px-4 text-sm overflow-x-scroll w-full pb-4">
          {PROMPT_SUGGESTIONS.map(sugg => (
            <button
              type="button"
              key={sugg}
              className="hover:bg-gray-100 cursor-pointer text-sm text-nowrap px-2 py-1 rounded-full border border-gray-300 text-gray-400"
              onClick={() => setSuggestion(sugg)}
            >
              {sugg}
            </button>
          ))}
        </div>
      </div>
      <div className="h-[75vh] w-full bg-gray-50 rounded-t-lg shadow-md md:w-2/3 flex justify-center items-center">
        {error ? (
          <p role="alert">Unable to generate UI. Please try again.</p>
        ) : (
          <UIDisplay args={args} />
        )}
      </div>
    </div>
  )
}

export default MainInterface
