import { describe, expect, it } from 'vitest'
import { newParam, newType, optional, toDefinitions, toValues } from 'app-pages/admin/departments/definitions/form-values'

const param = newParam().param
const definitions = {
  types: [{ ...newType(), code: 'SW', name: 'softwood', required: ['species', 'woodsize'] }],
  parameters: { species: param, woodsize: param },
}

describe('values of the definitions form', () => {
  it('give the same definitions back', () => {
    expect(toDefinitions(toValues(definitions))).toEqual(definitions)
  })

  it('keep the parameter of a type when its name changes', () => {
    const { types, parameters } = toValues(definitions)
    const renamed = parameters.map((item) => item.name === 'species' ? { ...item, name: 'kind' } : item)
    expect(toDefinitions({ types, parameters: renamed }).types[0].required).toEqual(['kind', 'woodsize'])
  })

  it('have an empty text for a parameter that does not exist', () => {
    const { types, parameters } = toValues(definitions)
    expect(toDefinitions({ types, parameters: parameters.slice(1) }).types[0].required).toEqual(['', 'woodsize'])
    expect(toValues({ ...definitions, parameters: {} }).types[0].required).toEqual(['', ''])
  })

  it('have a different id for each new parameter', () => {
    expect(newParam().id).not.toBe(newParam().id)
  })

  it('have null for a blank text', () => {
    expect(['', '  ', ' cm '].map(optional)).toEqual([null, null, 'cm'])
  })
})
