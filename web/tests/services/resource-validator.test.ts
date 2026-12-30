import { describe, expect, it } from 'vitest'
import fixture from 'app-fixtures/resource_validation.json'
import { ResourceParams, ResourceProblem, ResourceValidator } from 'app-services/resource-validator'

interface ValidationCase {
  name: string
  params: ResourceParams
  problems: ResourceProblem[]
}

// The API runs the same cases: tests/services/test_resource_setup.py
const { definitions } = fixture
const groups = Object.entries(fixture.groups as unknown as Record<string, ValidationCase[]>)

const validator = new ResourceValidator()

describe('ResourceValidator', () => {
  describe.each(groups)('%s', (_, cases) => {
    it.each(cases)('$name', ({ params, problems }) => {
      expect(validator.validate(definitions, params)).toEqual(problems)
    })
  })

  // used by the form for a single field, so it is only in the client
  it('validates one parameter', () => {
    expect(validator.validateParam('species', definitions.parameters.species, 'oak')).toEqual([{ param: 'species', rule: 'notInValues' }])
    expect(validator.validateParam('species', definitions.parameters.species, 'cedar')).toEqual([])
  })
})
