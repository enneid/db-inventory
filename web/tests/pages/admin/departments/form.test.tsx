import { fireEvent, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { change, input, setup } from 'app-web/tests/components/form/render-form'
import { DepartmentForm, DepartmentFormProps } from 'app-pages/admin/departments/form'
import { RequestError } from 'app-services/request-service'

const DEPARTMENT = {
  code: 'CA',
  name: 'CARPENTRY',
  definitions: {
    types: [{ code: 'SW', name: 'softwood', description: null, required: ['species'], unit: null, minimalunit: null, disposable: true }],
    parameters: { species: { description: null, strict: true, maxvaluelength: null, values: ['CEDAR'], disabledvalues: [] } },
  },
}

function setupPage(values: DepartmentFormProps['values']) {
  const onSave = vi.fn()
  const form = (error: Error | null) => (
    <MemoryRouter><DepartmentForm values={values} isSaving={false} error={error} onSave={onSave} cancelTo=".." /></MemoryRouter>
  )
  const { rerender } = setup(form(null))
  return { onSave, reject: (error: Error) => rerender(form(error)) }
}

const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }))

describe('DepartmentForm', () => {
  it('sends only the name and code when the definitions are the same', () => {
    const { onSave } = setupPage(DEPARTMENT)
    change('name', 'WOOD')
    save()
    expect(onSave).toHaveBeenCalledWith({ code: 'CA', name: 'WOOD' })
  })

  it('does not send texts that only the inputs changed', () => {
    const { definitions } = DEPARTMENT
    const types = [{ ...definitions.types[0], unit: '', description: 'two\nlines ' }]
    const { onSave } = setupPage({ ...DEPARTMENT, definitions: { ...definitions, types } })
    change('name', 'WOOD')
    save()
    expect(onSave).toHaveBeenCalledWith({ code: 'CA', name: 'WOOD' })
  })

  it('does not send a change that was taken back', () => {
    const { onSave } = setupPage(DEPARTMENT)
    change('definitions.types.0.name', 'wood')
    change('definitions.types.0.name', 'softwood')
    save()
    expect(onSave).toHaveBeenCalledWith({ code: 'CA', name: 'CARPENTRY' })
  })

  it('sends changed definitions, all of them', () => {
    const { onSave } = setupPage(DEPARTMENT)
    change('definitions.types.0.unit', 'cm')
    save()
    const { types, parameters } = DEPARTMENT.definitions
    expect(onSave).toHaveBeenCalledWith({ code: 'CA', name: 'CARPENTRY', definitions: { types: [{ ...types[0], unit: 'cm' }], parameters } })
  })

  it('starts a new department without definitions', () => {
    const { onSave } = setupPage({})
    expect(screen.getByText('No resource types')).toBeVisible()
    change('code', 'NE')
    change('name', 'new')
    save()
    expect(onSave).toHaveBeenCalledWith({ code: 'NE', name: 'new' })
  })

  it('shows problems found by the API under the inputs and opens their tab', () => {
    const { onSave, reject } = setupPage(DEPARTMENT)
    change('definitions.types.0.unit', 'cm')
    save()
    reject(new RequestError(422, { detail: [{ path: 'parameters.species.values.0', rule: 'tooLong' }] }, '422'))
    expect(screen.getByText('Could not save the department: 422')).toBeVisible()
    expect(screen.getByRole('tab', { name: /^Parameters/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('CEDAR: this value is too long')).toBeVisible()
    save()
    expect(onSave).toHaveBeenCalledTimes(2)
  })

  describe('with definitions that can not be read', () => {
    it('can change the name and leaves the definitions', () => {
      const { onSave } = setupPage({ ...DEPARTMENT, definitions: null })
      expect(screen.getByText(/can not be read/)).toBeVisible()
      expect(screen.queryByRole('tab')).toBeNull()
      change('name', 'WOOD')
      save()
      expect(onSave).toHaveBeenCalledWith({ code: 'CA', name: 'WOOD' })
    })

    it('sends the ones entered again, also empty', () => {
      const { onSave } = setupPage({ ...DEPARTMENT, definitions: null })
      fireEvent.click(screen.getByRole('button', { name: 'Enter again' }))
      save()
      expect(onSave).toHaveBeenCalledWith({ code: 'CA', name: 'CARPENTRY', definitions: { types: [], parameters: {} } })
      fireEvent.click(screen.getByRole('button', { name: 'Add type' }))
      expect(input('definitions.types.0.code')).toBeVisible()
    })
  })
})
