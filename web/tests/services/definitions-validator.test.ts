import { mapValues } from 'lodash'
import { describe, expect, it } from 'vitest'
import fixture from 'app-fixtures/definitions_validation.json'
import { DefinitionProblem, DefinitionsValidator } from 'app-services/definitions-validator'
import { ResourceParam, ResourceType } from 'app-services/resource-validator'

interface Case { name: string, problems: DefinitionProblem[] }
interface TypeCase extends Case { changes: Partial<ResourceType> }
interface ParamCase extends Case { param: string, changes: Partial<ResourceParam> }
interface DefinitionsCase extends Case { types: Partial<ResourceType>[], parameters: Record<string, Partial<ResourceParam>> }

// The API runs the same cases: tests/services/test_definitions_validator.py
// A case has only what differs from the correct type and parameter in "base".
const { base, type, param, definitions } = fixture as unknown as {
  base: { type: ResourceType, param: ResourceParam }
  type: TypeCase[]
  param: ParamCase[]
  definitions: DefinitionsCase[]
}

const validator = new DefinitionsValidator()

describe('DefinitionsValidator', () => {
  it.each(type)('type: $name', ({ changes, problems }) => {
    expect(validator.validateType({ ...base.type, ...changes })).toEqual(problems)
  })

  it.each(param)('parameter: $name', ({ param, changes, problems }) => {
    expect(validator.validateParam(param, { ...base.param, ...changes })).toEqual(problems)
  })

  it.each(definitions)('definitions: $name', ({ types, parameters, problems }) => {
    expect(validator.validate({
      types: types.map((changes) => ({ ...base.type, ...changes })),
      parameters: mapValues(parameters, (changes) => ({ ...base.param, ...changes })),
    })).toEqual(problems)
  })

  // the API rejects it before its validator, by the shape
  it('rejects fractions', () => {
    expect(validator.validateType({ ...base.type, minimalunit: 1.5 })).toEqual([{ path: 'minimalunit', rule: 'outOfRange' }])
    expect(validator.validateParam('species', { ...base.param, maxvaluelength: 5.5 })).toEqual([{ path: 'maxvaluelength', rule: 'outOfRange' }])
  })
  it('finds repeated names in a list of parameters', () => {
    expect(validator.validateParamNames(['species', 'woodsize', 'Species', 'species'])).toEqual([
      { path: '2', rule: 'duplicate' }, { path: '3', rule: 'duplicate' },
    ])
  })
})
