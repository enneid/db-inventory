import { uniqueId } from "lodash";
import { DepartmentDefinitions, ResourceParam, ResourceType } from "app-services/resource-validator";

// A parameter in the form. The id does not change, so a type still points to it when the user changes its name.
export interface ParamItem {
  id: string
  name: string
  param: ResourceParam
}

export interface DefinitionsValues {
  // required has ids of the parameters, not names; "" is a parameter that does not exist
  types: ResourceType[]
  parameters: ParamItem[]
}

const newId = () => uniqueId("param-")

export const newType = (): ResourceType =>
  ({ code: "", name: "", description: null, required: [], unit: null, minimalunit: null, disposable: true })

export const newParam = (): ParamItem =>
  ({ id: newId(), name: "", param: { description: null, strict: true, maxvaluelength: null, values: [], disabledvalues: [] } })

export function toValues({ types, parameters }: DepartmentDefinitions): DefinitionsValues {
  const items = Object.entries(parameters).map(([name, param]) => ({ id: newId(), name, param }))
  const idOf = (name: string) => items.find((item) => item.name === name)?.id ?? ""
  return { types: types.map((type) => ({ ...type, required: type.required.map(idOf) })), parameters: items }
}

export function toDefinitions({ types, parameters }: DefinitionsValues): DepartmentDefinitions {
  const nameOf = (id: string) => parameters.find((item) => item.id === id)?.name ?? ""
  return {
    types: types.map((type) => ({ ...type, required: type.required.map(nameOf) })),
    parameters: Object.fromEntries(parameters.map(({ name, param }) => [name, param])),
  }
}

// null for an empty text: the API has it for what is not set
export const optional = (text: string) => text.trim() || null
