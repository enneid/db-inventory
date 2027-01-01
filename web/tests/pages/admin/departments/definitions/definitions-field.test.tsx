import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import yaml from 'yaml-env-defaults'
import { change, input, send, setupForm } from 'app-web/tests/components/form/render-form'
import { DefinitionsField } from 'app-pages/admin/departments/definitions/definitions-field'
import { newParam, newType } from 'app-pages/admin/departments/definitions/form-values'
import { DepartmentDefinitions } from 'app-services/resource-validator'

const PARAM = { ...newParam().param, values: ['X'] }
const type = (code: string, name: string, required: string[] = []) => ({ ...newType(), code, name, required })
const DEFINITIONS: DepartmentDefinitions = {
  types: [type('SW', 'softwood', ['species', 'woodsize']), type('GL', 'glue')],
  parameters: { species: PARAM, woodsize: PARAM },
}

function setup(definitions = DEFINITIONS) {
  const onChange = vi.fn()
  const { onSubmit } = setupForm(<DefinitionsField name="definitions" defaultValue={definitions} onChange={onChange} />)
  const sent = (): DepartmentDefinitions => onSubmit.mock.lastCall[0].definitions
  return { onChange, onSubmit, sent }
}

const tab = (name: RegExp) => screen.getByRole('tab', { name })
const isOpen = (name: RegExp) => tab(name).getAttribute('aria-selected') === 'true'
const open = (name: RegExp) => act(async () => { fireEvent.click(tab(name)) })
const buttons = (name: string) => screen.getAllByRole('button', { name, hidden: true })
const TYPES = /^Resource types/
const PARAMS = /^Parameters/

// what GET /departments/{id}/definitions gives for the departments from the seed
function seedDefinitions(): [string, DepartmentDefinitions][] {
  const { departments } = yaml.readYamlEnvSync('config/seed.yml').inventory
  return departments.filter(({ definitions }) => definitions).map(({ code, definitions: { types, parameters } }) => [code, {
    types: types.map((saved) => ({ ...newType(), ...saved })),
    parameters: Object.fromEntries(Object.entries<object>(parameters).map(([name, saved]) => [name, { ...newParam().param, ...saved }])),
  }])
}

describe('DefinitionsField', () => {
  it.each(seedDefinitions())('gives the definitions of %s back', (_code, definitions) => {
    const { sent } = setup(definitions)
    send()
    expect(sent()).toEqual(definitions)
  })

  it('gives back disabled values, texts, and the order of the parameters', () => {
    const definitions: DepartmentDefinitions = {
      types: [{ ...type('B', 'second', ['zinc', 'alloy']), description: 'Two', unit: 'cm', minimalunit: 5, disposable: false }, type('A', 'first')],
      parameters: {
        zinc: { ...PARAM, description: 'Z', maxvaluelength: 4, values: ['2', '1,5', 'A B'], disabledvalues: ['OLD', '1,5'] },
        alloy: { ...PARAM, strict: false, values: [], disabledvalues: ['X'] },
      },
    }
    const { sent } = setup(definitions)
    send()
    expect(sent()).toEqual(definitions)
    expect(Object.keys(sent().parameters)).toEqual(['zinc', 'alloy'])
  })

  it('gives empty definitions', () => {
    const { sent } = setup({ types: [], parameters: {} })
    expect(screen.getByText('No resource types')).toBeVisible()
    send()
    expect(sent()).toEqual({ types: [], parameters: {} })
  })

  it('sends the changes from both tabs', async () => {
    const { sent } = setup()
    change('definitions.types.1.name', 'resin')
    await open(PARAMS)
    change('definitions.parameters.1.description', 'Size')
    send()
    expect(sent().types[1].name).toBe('resin')
    expect(sent().parameters.woodsize.description).toBe('Size')
  })

  it('shows the counts and the titles of what is typed', async () => {
    setup()
    expect(tab(TYPES)).toHaveTextContent('Resource types (2)')
    change('definitions.types.1.code', 'rs')
    expect(screen.getByRole('heading', { name: 'RS · glue' })).toBeVisible()
    await act(async () => { fireEvent.click(buttons('Remove type')[0]) })
    expect(tab(TYPES)).toHaveTextContent('Resource types (1)')
    expect(screen.queryByRole('heading', { name: /softwood/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Add type' }))
    expect(screen.getByRole('heading', { name: 'New type' })).toBeVisible()
    expect(document.activeElement).toBe(input('definitions.types.1.code'))
  })

  it('changes the name of a parameter also in the types', () => {
    const { onChange, sent } = setup()
    change('definitions.parameters.0.name', 'kind')
    expect(within(input('definitions.types.0.required.0')).getByText('kind')).toBeInTheDocument()
    expect(onChange.mock.lastCall[0].types[0].required).toEqual(['kind', 'woodsize'])
    send()
    expect(sent().types[0].required).toEqual(['kind', 'woodsize'])
    expect(Object.keys(sent().parameters)).toEqual(['kind', 'woodsize'])
  })

  it('needs another parameter in place of a removed one', async () => {
    const { onSubmit, sent } = setup()
    await open(PARAMS)
    await act(async () => { fireEvent.click(buttons('Remove parameter')[0]) })
    expect(input('definitions.types.0.required.0').value).toBe('')
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(isOpen(TYPES)).toBe(true)
    fireEvent.click(buttons('Remove parameter 1')[0])
    send()
    expect(sent().types[0].required).toEqual(['woodsize'])
  })

  it('opens the tab with an empty required input', async () => {
    const { onSubmit } = setup()
    change('definitions.parameters.1.name', '')
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(isOpen(PARAMS)).toBe(true)
    expect(tab(PARAMS)).toHaveTextContent('1 error')
    change('definitions.parameters.1.name', 'woodsize')
    expect(tab(PARAMS)).not.toHaveTextContent('error')
  })

  it('stays on the tab that has an error too', () => {
    setup()
    change('definitions.types.0.code', '')
    change('definitions.types.1.code', '')
    change('definitions.parameters.1.name', '')
    send()
    expect(isOpen(TYPES)).toBe(true)
    expect(tab(TYPES)).toHaveTextContent('2 errors')
    expect(tab(PARAMS)).toHaveTextContent('1 error')
  })

  it('opens the tab with an error from the service, each time', async () => {
    const { onSubmit } = setup()
    change('definitions.parameters.1.name', 'a b')
    send()
    await waitFor(() => expect(document.activeElement).toBe(input('definitions.parameters.1.name')))
    expect(isOpen(PARAMS)).toBe(true)
    expect(tab(PARAMS)).toHaveTextContent('1 error')
    await open(TYPES)
    send()
    expect(isOpen(PARAMS)).toBe(true)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it.each(['species', 'SPECIES'])('does not lose a parameter with a repeated name: %s', (name) => {
    const { onSubmit } = setup()
    change('definitions.parameters.1.name', name)
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('This value is repeated')).toBeVisible()
    expect(isOpen(PARAMS)).toBe(true)
  })

  it('finds repeated codes and names of the types', () => {
    const { onSubmit } = setup()
    change('definitions.types.1.code', 'sw')
    change('definitions.types.1.name', 'Softwood')
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getAllByText('This value is repeated')).toHaveLength(2)
    expect(document.activeElement).toBe(input('definitions.types.1.code'))
  })
})
