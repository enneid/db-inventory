import { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import { FormErrors } from "app-components/form";
import { DefinitionProblem, DefinitionRule } from "app-services/definitions-validator";
import { DepartmentDefinitions, ResourceParam } from "app-services/resource-validator";

// The rules come from DefinitionsValidator and from the API.
export const RULE_TEXTS: Record<DefinitionRule, MessageDescriptor> = {
  required: msg`This value is required`,
  tooLong: msg`This value is too long`,
  invalidCharacters: msg`This value has characters that are not allowed`,
  outOfRange: msg`This number is out of range`,
  duplicate: msg`This value is repeated`,
  reserved: msg`This name is reserved`,
  noValues: msg`Add a value that is not disabled, or allow values outside the list`,
  undefinedParam: msg`This parameter is not defined in the department`,
}

// Errors by the paths of the problems, when they are the names of the inputs.
export const problemErrors = (problems: DefinitionProblem[]): FormErrors =>
  Object.fromEntries(problems.map(({ path, rule }) => [path, RULE_TEXTS[rule]]))

// One field has many values, so the text says which one is wrong.
function valueText(value: string, rule: DefinitionRule): MessageDescriptor {
  switch (rule) {
    case "tooLong": return msg`${value}: this value is too long`
    case "invalidCharacters": return msg`${value}: this value has characters that are not allowed`
    case "duplicate": return msg`${value}: this value is repeated`
    default: return RULE_TEXTS[rule]
  }
}

// Of one parameter. "" is its name, and "values.1" one of the tags, which are one field. The first problem of a field is shown.
export function paramErrors(param: ResourceParam, problems: DefinitionProblem[]): FormErrors {
  const errors: FormErrors = {}
  for (const { path, rule } of problems) {
    const [field, index] = path.split(".")
    errors[field || "name"] ??= index ? valueText(param[field][index], rule) : RULE_TEXTS[rule]
  }
  return errors
}

// Of all definitions, also from the API. A path has the name of a parameter, and the form its position: "parameters.species" -> "parameters.0.name".
export function definitionErrors({ parameters }: DepartmentDefinitions, problems: DefinitionProblem[]): FormErrors {
  const ofParams = Object.entries(parameters).flatMap(([name, param], index) => {
    const path = `parameters.${name}`
    const own = problems.filter((problem) => problem.path === path || problem.path.startsWith(`${path}.`))
      .map((problem) => ({ ...problem, path: problem.path.slice(path.length + 1) }))
    return Object.entries(paramErrors(param, own)).map(([field, error]) => [`parameters.${index}.${field}`, error])
  })
  return { ...problemErrors(problems.filter(({ path }) => !path.startsWith("parameters."))), ...Object.fromEntries(ofParams) }
}
