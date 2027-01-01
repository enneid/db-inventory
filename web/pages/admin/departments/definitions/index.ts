// Editing the definitions of a department: its resource types and their parameters.
// The only file to import from outside, also from the pages of departments around it.

// All definitions as one value of a form. They are checked by DefinitionsValidator (app-services/definitions-validator).
//
//   <DefinitionsField name="definitions" defaultValue={definitions} />     // { definitions: { types, parameters } }
//
// apiErrors changes the problems found by the API to errors of the inputs, for the ones that were sent:
//
//   const errors = useMemo(() => apiErrors("definitions", error, sent), [error])
//   <Form errors={errors} onSubmit={save}>
//
// Inside: DefinitionsField (tabs) > TypeField and ParamField > their inputs. Each of the three is a FormGroup with its own
// transform and validate. form-values.ts changes the definitions to what the form keeps, and back.
export { DefinitionsField } from "./definitions-field";
export { apiErrors } from "./api-errors";
