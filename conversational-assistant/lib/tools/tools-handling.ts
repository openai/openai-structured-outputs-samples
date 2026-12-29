import { functionsMap } from '@/config/functions'

export async function handleTool(name: string, args: string) {
  // The Responses API has validated these arguments against the strict tool schema.
  if (name === 'generate_ui') return JSON.parse(args)
  if (!Object.hasOwn(functionsMap, name))
    throw new Error(`Unknown tool: ${name}`)
  const run = functionsMap[name as keyof typeof functionsMap]
  return run(JSON.parse(args))
}
