import { describe, expect, it } from 'vitest'
import { apiErrors } from 'app-pages/admin/departments/definitions/api-errors'
import { newParam, newType } from 'app-pages/admin/departments/definitions/form-values'
import { RULE_TEXTS } from 'app-pages/admin/departments/definitions/rule-texts'
import { RequestError } from 'app-services/request-service'

const param = { ...newParam().param, values: ['CEDAR', 'OAK'] }
const definitions = { types: [newType()], parameters: { species: param, size: param } }
const rejected = (detail: unknown, status = 422) => apiErrors('definitions', new RequestError(status, { detail }, ''), definitions)

describe('errors of the API', () => {
  it('have the names of the inputs', () => {
    expect(rejected([
      { path: 'types.0.required.1', rule: 'duplicate' },
      { path: 'parameters.size', rule: 'reserved' },
      { path: 'parameters.size.maxvaluelength', rule: 'outOfRange' },
    ])).toEqual({
      'definitions.types.0.required.1': RULE_TEXTS.duplicate,
      'definitions.parameters.1.name': RULE_TEXTS.reserved,
      'definitions.parameters.1.maxvaluelength': RULE_TEXTS.outOfRange,
    })
  })

  it('name the first wrong value of a field', () => {
    const errors = rejected([{ path: 'parameters.species.values.1', rule: 'tooLong' }, { path: 'parameters.species.values.0', rule: 'tooLong' }])
    expect(Object.keys(errors)).toEqual(['definitions.parameters.0.values'])
    expect(errors['definitions.parameters.0.values'].values).toEqual({ value: 'OAK' })
  })

  it('are only problems of definitions', () => {
    expect(rejected([{ type: 'missing', loc: ['body', 'name'], msg: 'Field required' }])).toEqual({})
    expect(rejected('code CA already exists', 409)).toBeNull()
    expect(apiErrors('definitions', new Error('offline'), definitions)).toBeNull()
    expect(apiErrors('definitions', null, definitions)).toBeNull()
  })
})
