import type { FunctionTool } from 'openai/resources/responses/responses'
import { components } from '@/config/components-definition'

const componentsList = components.map(component => {
  return { $ref: `#/$defs/${component.name}` }
})

const componentsDefinitions = components.reduce<Record<string, unknown>>(
  (acc, component) => {
    acc[component.name] = {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          enum: [component.name]
        },
        ...component.parameters
      },
      required: ['name', ...Object.keys(component.parameters)],
      additionalProperties: false
    }
    return acc
  },
  {}
)

export const generateUITool = {
  type: 'function',
  name: 'generate_ui',
  description:
    'Generate UI components dynamically to display relevant information.',
  parameters: {
    type: 'object',
    properties: {
      component: {
        anyOf: componentsList
      }
    },
    required: ['component'],
    additionalProperties: false,
    $defs: {
      component: {
        anyOf: componentsList
      },
      ...componentsDefinitions
    }
  },
  strict: true
} satisfies FunctionTool
