import { singleton } from "tsyringe";

// response of GET /departments/{id}/definitions
export interface ResourceType {
  code: string
  name: string
  description: string | null
  // names of the parameters, in the order of the resource's code
  required: string[]
  unit: string | null
  minimalunit: number | null
  disposable: boolean
}

export interface ResourceParam {
  description: string | null
  strict: boolean
  maxvaluelength: number | null
  values: string[]
  disabledvalues: string[]
}

export interface DepartmentDefinitions {
  types: ResourceType[]
  parameters: Record<string, ResourceParam>
}

// "type" and the parameters required by that type
export type ResourceParams = Record<string, string>

export type ResourceRule = "required" | "unknownType" | "undefinedParam" | "disabled" | "notInValues" | "tooLong" | "notAllowed"
  // only from the API: the code of the resource, and a department that does not exist
  | "codeTooLong" | "notFound"

// Only a code, not a text: Lingui macros do not work in a file with a tsyringe class.
// The component that shows the problem translates it.
// The API answers with a list of the same problems in detail (422).
export interface ResourceProblem {
  param: string
  rule: ResourceRule
}

// Checks a new resource before it is sent. The API has the final word: keep the rules
// the same as in ResourceSetup (app/services/resource_setup.py). Both are tested with
// tests/fixtures/resource_validation.json.
@singleton()
export class ResourceValidator {

  // empty when the resource is correct
  validate(definitions: DepartmentDefinitions, params: ResourceParams): ResourceProblem[] {
    const type = this.findType(definitions, params.type)
    if (!type) return [{ param: "type", rule: params.type ? "unknownType" : "required" }]
    return [
      ...type.required.flatMap((name) => this.validateParam(name, definitions.parameters[name], params[name])),
      ...this.validateRemaining(type, params),
    ]
  }

  // types are looked up by name ("softwood"), not by code ("SW")
  findType(definitions: DepartmentDefinitions, name?: string): ResourceType | undefined {
    return definitions.types.find((type) => type.name === name)
  }

  // one parameter; also for checking a single field of the form
  validateParam(name: string, definition: ResourceParam | undefined, value?: string): ResourceProblem[] {
    const rule = this.findBrokenRule(definition, value)
    return rule ? [{ param: name, rule }] : []
  }

  // only the first broken rule, in the same order as in the API
  protected findBrokenRule(definition: ResourceParam | undefined, value?: string): ResourceRule | null {
    if (!definition) return "undefinedParam"
    if (!value) return "required"
    // the API saves and compares values in upper case
    const upper = value.toUpperCase()
    if (definition.disabledvalues.includes(upper)) return "disabled"
    if (definition.strict && !definition.values.includes(upper)) return "notInValues"
    if (definition.maxvaluelength != null && upper.length > definition.maxvaluelength) return "tooLong"
    return null
  }

  // parameters the type does not have
  protected validateRemaining(type: ResourceType, params: ResourceParams): ResourceProblem[] {
    return Object.keys(params)
      .filter((name) => name !== "type" && !type.required.includes(name))
      .map((param) => ({ param, rule: "notAllowed" }))
  }
}
