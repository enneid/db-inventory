import { uniqBy } from "lodash";
import { singleton } from "tsyringe";
import type { DepartmentDefinitions, ResourceParam, ResourceType } from "./resource-validator";

export type DefinitionRule = "required" | "tooLong" | "invalidCharacters" | "outOfRange"
  // also when only the size of the letters differs
  | "duplicate"
  // a parameter named like the root one, "type"
  | "reserved"
  // strict, but no value can be chosen
  | "noValues"
  // required by a type, but missing in the parameters
  | "undefinedParam"

// Only a code, not a text: Lingui macros do not work in a file with a tsyringe class.
export interface DefinitionProblem {
  // "types.0.code", "parameters.species.values.1"; "parameters.species" is the name of the parameter
  path: string
  rule: DefinitionRule
}

// limits of the API
export const MAX_TYPE_CODE_LENGTH = 10
// of a type and of a parameter
export const MAX_DEFINITION_NAME_LENGTH = 30
// of the code of a resource, so no value can be longer
export const MAX_VALUE_LENGTH = 50
const ROOT_PARAM = "type"

// "/" separates the parts of the code of a resource, "#" and a space the parts of its params
const IDENTIFIER = /^[A-Za-z0-9_-]+$/
const PARAM_NAME = /^[A-Za-z][A-Za-z0-9_-]*$/
const VALUE = /^[^/#]+$/
// trim() and strip() of the API do not agree about the characters added to \s
const BLANK = /^[\s\x1c-\x1f\x85\ufeff]*$/

// Checks the definitions of a department: all of them, or one type or parameter.
// A path is relative to what is checked, and has only its first problem. The API has the final word: keep the rules
// the same as in DefinitionsValidator (app/services/definitions_validator.py). Both are tested with
// tests/fixtures/definitions_validation.json.
@singleton()
export class DefinitionsValidator {

  // empty when the definitions are correct
  validate({ types, parameters }: DepartmentDefinitions): DefinitionProblem[] {
    return firstOfEachPath([
      ...types.flatMap((type, index) => within(`types.${index}`, this.validateType(type))),
      ...Object.entries(parameters).flatMap(([name, param]) => within(`parameters.${name}`, this.validateParam(name, param))),
      ...duplicates(types.map(({ code }, index) => [`types.${index}.code`, code])),
      ...duplicates(types.map(({ name }, index) => [`types.${index}.name`, name])),
      ...duplicates(Object.keys(parameters).map((name) => [`parameters.${name}`, name])),
      ...types.flatMap(({ required }, index) => required.flatMap((name, position) =>
        problem(`types.${index}.required.${position}`, Object.hasOwn(parameters, name) ? null : "undefinedParam"))),
    ])
  }

  // without the rules that need the other types or the parameters
  validateType({ code, name, minimalunit, required }: ResourceType): DefinitionProblem[] {
    const names = required.map((name, index): PathText => [`required.${index}`, name])
    return firstOfEachPath([
      // the API reads codes and values in upper case
      ...problem("code", brokenTextRule(code.toUpperCase(), IDENTIFIER, MAX_TYPE_CODE_LENGTH)),
      ...problem("name", brokenTextRule(name, IDENTIFIER, MAX_DEFINITION_NAME_LENGTH)),
      ...problem("minimalunit", brokenRangeRule(minimalunit)),
      ...names.flatMap(([path, name]) => problem(path, BLANK.test(name) ? "required" : null)),
      ...duplicates(names),
    ])
  }

  // Only the repeated ones, with paths like "1". A Record can not have the same name twice, so check a list of
  // parameters with this before making the definitions of it.
  validateParamNames(names: string[]): DefinitionProblem[] {
    return duplicates(names.map((name, index) => [String(index), name]))
  }

  // the path of a problem with the name is empty
  validateParam(name: string, param: ResourceParam): DefinitionProblem[] {
    return firstOfEachPath([
      ...problem("", brokenNameRule(name)),
      ...problem("maxvaluelength", brokenRangeRule(param.maxvaluelength, MAX_VALUE_LENGTH)),
      ...problem("values", brokenChoiceRule(param)),
      ...valueProblems("values", param.values, param.maxvaluelength),
      ...valueProblems("disabledvalues", param.disabledvalues, param.maxvaluelength),
    ])
  }
}

type PathText = [path: string, text: string]

const problem = (path: string, rule: DefinitionRule | null): DefinitionProblem[] => rule ? [{ path, rule }] : []

const within = (prefix: string, problems: DefinitionProblem[]): DefinitionProblem[] =>
  problems.map(({ path, rule }) => ({ path: path ? `${prefix}.${path}` : prefix, rule }))

const firstOfEachPath = (problems: DefinitionProblem[]) => uniqBy(problems, "path")

// the first one of the same texts is correct
function duplicates(texts: PathText[]): DefinitionProblem[] {
  const seen = new Set<string>()
  return texts.flatMap(([path, text]) => {
    const upper = text.toUpperCase()
    const isRepeated = seen.has(upper)
    seen.add(upper)
    return problem(path, isRepeated ? "duplicate" : null)
  })
}

function valueProblems(field: string, values: string[], maxLength: number | null): DefinitionProblem[] {
  const texts = values.map((value, index): PathText => [`${field}.${index}`, value.toUpperCase()])
  return [
    ...texts.flatMap(([path, value]) => problem(path, brokenTextRule(value, VALUE, maxLength))),
    ...duplicates(texts),
  ]
}

function brokenNameRule(name: string): DefinitionRule | null {
  if (name.toLowerCase() === ROOT_PARAM) return "reserved"
  return brokenTextRule(name, PARAM_NAME, MAX_DEFINITION_NAME_LENGTH)
}

function brokenTextRule(value: string, allowed: RegExp, maxLength: number | null): DefinitionRule | null {
  if (BLANK.test(value)) return "required"
  if (!allowed.test(value)) return "invalidCharacters"
  // characters like in Python: an emoji has length 2
  if (maxLength != null && Array.from(value).length > maxLength) return "tooLong"
  return null
}

function brokenRangeRule(value: number | null, highest = Infinity): DefinitionRule | null {
  if (value == null) return null
  // the API rejects a fraction already by the shape
  return !Number.isInteger(value) || value < 1 || value > highest ? "outOfRange" : null
}

function brokenChoiceRule({ strict, values, disabledvalues }: ResourceParam): DefinitionRule | null {
  const disabled = disabledvalues.map((value) => value.toUpperCase())
  return strict && values.every((value) => disabled.includes(value.toUpperCase())) ? "noValues" : null
}
