import type { FunctionTool } from 'openai/resources/responses/responses'
import { toolsList } from '@/config/tools-list'
import { generateUITool } from './generate-ui-tool'

export const tools: FunctionTool[] = [
  generateUITool,
  ...toolsList.map(
    (tool): FunctionTool => ({
      type: 'function',
      name: tool.name,
      description: tool.description,
      parameters: {
        type: 'object',
        properties: tool.parameters,
        required: Object.keys(tool.parameters),
        additionalProperties: false
      },
      strict: true
    })
  )
]
