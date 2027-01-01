import { FormErrors } from "app-components/form";
import { DefinitionProblem } from "app-services/definitions-validator";
import { RequestError } from "app-services/request-service";
import { DepartmentDefinitions } from "app-services/resource-validator";
import { definitionErrors } from "./rule-texts";

// Problems found by the API, by the names of the inputs; definitions are the ones that were sent.
// Its 422 can also have the format of FastAPI, without path and rule.
export function apiErrors(name: string, error: Error | null, definitions: DepartmentDefinitions | undefined): FormErrors | null {
  const detail = error instanceof RequestError && error.status === 422 ? error.body?.detail : null
  if (!Array.isArray(detail) || !definitions) return null
  const problems: DefinitionProblem[] = detail.filter((problem) => typeof problem.path === "string" && problem.rule)
  return Object.fromEntries(Object.entries(definitionErrors(definitions, problems)).map(([inner, error]) => [`${name}.${inner}`, error]))
}
