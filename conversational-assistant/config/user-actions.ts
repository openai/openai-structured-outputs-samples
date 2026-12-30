// User actions that are used in custom components defined in the config/ui/components.tsx
// Use this to define user-triggered actions that impact the conversation history

import { sendMessage } from '@/lib/assistant'

export const selectOrder = (orderId: string) =>
  sendMessage(`User selected order ${orderId}.`, 'action')

export const addToCart = (productId: string) =>
  sendMessage(`User added product ${productId} to cart.`, 'action')
