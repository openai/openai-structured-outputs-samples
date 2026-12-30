'use client'
import type React from 'react'
import { sendMessage } from '@/lib/assistant'
import useConversationStore from '@/stores/useConversationStore'
import Chat from './chat'

const Assistant: React.FC = () => {
  const { chatMessages, isResponding } = useConversationStore()

  return (
    <div className="h-full p-4 w-full rounded-t-2xl shadow-lg bg-gray-100">
      <Chat
        items={chatMessages}
        onSendMessage={sendMessage}
        isResponding={isResponding}
      />
    </div>
  )
}

export default Assistant
