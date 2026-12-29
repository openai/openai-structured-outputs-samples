'use client'
import { componentsMap } from '@/config/ui/components'

// While the model is streaming, even the component name can be incomplete.
export interface UIComponent {
  name?: string
  children?: UIComponent[]
  [key: string]: unknown
}

export const getComponent = (component?: UIComponent) => {
  if (!component?.name || !Object.hasOwn(componentsMap, component.name))
    return null
  const ComponentToRender =
    componentsMap[component.name as keyof typeof componentsMap]
  return <ComponentToRender {...component} />
}
