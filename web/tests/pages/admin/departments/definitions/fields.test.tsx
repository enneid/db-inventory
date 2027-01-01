import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { change, input, send, setupForm, toggle } from 'app-web/tests/components/form/render-form'
import { newParam, newType } from 'app-pages/admin/departments/definitions/form-values'
import { ParamField } from 'app-pages/admin/departments/definitions/param-field'
import { TypeField } from 'app-pages/admin/departments/definitions/type-field'

const TYPE = { ...newType(), code: 'SW', name: 'softwood', unit: 'cm', minimalunit: 100, required: ['p1', 'p2'] }
const PARAMS = [{ value: 'p1', label: 'species' }, { value: 'p2', label: 'woodsize' }]
const ITEM = { id: 'p1', name: 'species', param: { ...newParam().param, values: ['CEDAR', 'BEECH'] } }

// the error under the input
const errorOf = (name: string) => input(name).closest('[data-part=root]:not([data-scope=tags-input])').querySelector('[data-part=error-text]')?.textContent

describe('TypeField', () => {
  const setupType = (type = TYPE) => {
    const onChange = vi.fn()
    return { onChange, ...setupForm(<TypeField name="type" defaultValue={type} params={PARAMS} onChange={onChange} />) }
  }

  it('gives the same type back', () => {
    const { onSubmit } = setupType()
    send()
    expect(onSubmit).toHaveBeenCalledWith({ type: TYPE })
  })

  it('gives trimmed texts, a code in upper case and null for the empty ones', () => {
    const { onSubmit, onChange } = setupType()
    change('type.code', ' hw ')
    change('type.name', ' hardwood ')
    change('type.unit', ' ')
    change('type.minimalunit', '')
    const expected = { ...TYPE, code: 'HW', name: 'hardwood', unit: null, minimalunit: null }
    expect(onChange).toHaveBeenLastCalledWith(expected)
    send()
    expect(onSubmit).toHaveBeenCalledWith({ type: expected })
  })

  it('shows the errors of the service under the fields', () => {
    const { onSubmit } = setupType()
    change('type.code', 'S/W')
    change('type.required.1', 'p1')
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(errorOf('type.code')).toBe('This value has characters that are not allowed')
    expect(errorOf('type.required.1')).toBe('This value is repeated')
    expect(errorOf('type.name')).toBeUndefined()
  })

  it('changes the order of the parameters and keeps the focus on the button', () => {
    const { onSubmit } = setupType()
    // the element of this row is the one that moves, and not the other one
    const down = screen.getByRole('button', { name: 'Move parameter 1 down' })
    down.focus()
    fireEvent.click(down)
    expect(document.activeElement).toBe(down)
    send()
    expect(onSubmit.mock.calls[0][0].type.required).toEqual(['p2', 'p1'])
  })

  it('adds and removes a parameter and moves the focus', () => {
    const { onSubmit } = setupType()
    fireEvent.click(screen.getByRole('button', { name: 'Remove parameter 1' }))
    expect(document.activeElement).toHaveTextContent('Add parameter')
    fireEvent.click(screen.getByRole('button', { name: 'Add parameter' }))
    expect(document.activeElement).toBe(input('type.required.1'))
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    change('type.required.1', 'p1')
    send()
    expect(onSubmit.mock.calls[0][0].type.required).toEqual(['p2', 'p1'])
  })
})

describe('ParamField', () => {
  const setupParam = (item = ITEM) => {
    const onChange = vi.fn()
    return { onChange, ...setupForm(<ParamField name="param" defaultValue={item} onChange={onChange} />) }
  }

  it('gives the same parameter back, with its id', () => {
    const { onSubmit } = setupParam()
    send()
    expect(onSubmit).toHaveBeenCalledWith({ param: ITEM })
  })

  it('gives the changes', () => {
    const { onChange } = setupParam()
    change('param.name', ' kind ')
    change('param.maxvaluelength', '5')
    expect(onChange).toHaveBeenLastCalledWith({ ...ITEM, name: 'kind', param: { ...ITEM.param, maxvaluelength: 5 } })
  })

  it('shows a wrong name under the name', () => {
    const { onSubmit } = setupParam()
    change('param.name', 'Type')
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(errorOf('param.name')).toBe('This name is reserved')
  })

  it('says which value is wrong', () => {
    setupParam({ ...ITEM, param: { ...ITEM.param, disabledvalues: ['OAK/2'] } })
    change('param.maxvaluelength', '4')
    send()
    expect(errorOf('param.values')).toBe('CEDAR: this value is too long')
    expect(errorOf('param.disabledvalues')).toBe('OAK/2: this value has characters that are not allowed')
  })

  it('hides an error corrected in another field, and only that one', () => {
    setupParam({ ...ITEM, param: { ...ITEM.param, disabledvalues: ['A/B'] } })
    change('param.maxvaluelength', '4')
    send()
    expect(errorOf('param.values')).toBe('CEDAR: this value is too long')
    change('param.description', 'x')
    expect(errorOf('param.values')).toBe('CEDAR: this value is too long')
    change('param.maxvaluelength', '5')
    expect(errorOf('param.values')).toBeUndefined()
    expect(errorOf('param.disabledvalues')).toMatch(/^A\/B/)
  })

  it('needs a value when only values from the list are allowed', async () => {
    const { onSubmit } = setupParam({ ...ITEM, param: { ...ITEM.param, values: [] } })
    send()
    expect(errorOf('param.values')).toMatch(/^Add a value/)
    await toggle('param.strict')
    expect(errorOf('param.values')).toBeUndefined()
    send()
    expect(onSubmit.mock.calls[0][0].param.param.strict).toBe(false)
  })
})
