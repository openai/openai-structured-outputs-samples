'use client'
import type { ResponseInputItem } from 'openai/resources/responses/responses'
import type React from 'react'
import { type Item, processMessages } from '@/lib/assistant'
import useConversationStore from '@/stores/useConversationStore'
import Chat from './chat'

const Assistant: React.FC = () => {
  const { chatMessages, addConversationItem, updateChatMessage } =
    useConversationStore()

  const handleSendMessage = async (message: string) => {
    if (!message.trim()) return

    const userItem: Item = {
      type: 'message',
      id: crypto.randomUUID(),
      role: 'user',
      content: message.trim()
    }
    const userMessage: ResponseInputItem = {
      role: 'user',
      content: message.trim()
    }

    try {
      addConversationItem(userMessage)
      updateChatMessage(userItem)

      await processMessages()
    } catch (error) {
      console.error('Error processing message:', error)
    }
  }

  return (
    <div className="h-full p-4 w-full rounded-t-2xl shadow-lg bg-gray-100">
      <Chat items={chatMessages} onSendMessage={handleSendMessage} />
    </div>
  )
}

export default Assistant
