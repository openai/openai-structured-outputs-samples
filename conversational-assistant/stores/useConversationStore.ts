import type { ResponseInputItem } from 'openai/resources/responses/responses'
import { create } from 'zustand'
import { INITIAL_MESSAGE } from '@/config/constants'
import type { Item } from '@/lib/assistant'

interface ConversationState {
  // Items displayed in the chat
  chatMessages: Item[]
  // Items sent to the Responses API
  conversationItems: ResponseInputItem[]

  setConversationItems: (messages: ResponseInputItem[]) => void
  updateChatMessage: (item: Item) => void
  addConversationItem: (message: ResponseInputItem) => void
}

const useConversationStore = create<ConversationState>(set => ({
  chatMessages: [
    {
      type: 'message',
      id: 'welcome',
      role: 'assistant',
      content: INITIAL_MESSAGE
    }
  ],
  conversationItems: [],
  setConversationItems: messages => set({ conversationItems: messages }),
  updateChatMessage: item =>
    set(({ chatMessages }) => {
      const index = chatMessages.findIndex(message => message.id === item.id)
      if (index === -1) return { chatMessages: [...chatMessages, item] }
      const updated = [...chatMessages]
      updated[index] = item
      return { chatMessages: updated }
    }),
  addConversationItem: message =>
    set(state => ({ conversationItems: [...state.conversationItems, message] }))
}))

export default useConversationStore
