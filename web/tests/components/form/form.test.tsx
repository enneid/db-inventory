import { act, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Form, FormCheckbox, type FormErrors, FormNumber, FormSelect, FormText } from 'app-components/form'
import { change, input, OTHER, send, setup, setupForm, toggle, WRONG } from './render-form'

describe('values given to onSubmit', () => {
  it('come from the inputs of the module with their types', async () => {
    const { onSubmit } = setupForm(
      <>
        <FormText name="text" label="Text" defaultValue="a" />
        <FormNumber name="number" label="Number" defaultValue={0} />
        <FormNumber name="noNumber" label="No number" />
        <FormSelect name="select" label="Select" options={[{ value: 7, label: 'seven' }]} />
        <FormSelect name="noSelect" label="No select" placeholder="Select" options={[{ value: 7, label: 'seven' }]} />
        <FormCheckbox name="checkbox" label="Checkbox" />
        <FormCheckbox name="noCheckbox" label="No checkbox" />
      </>
    )
    await toggle('checkbox')
    send()
    expect(onSubmit).toHaveBeenCalledWith({
      text: 'a', number: 0, noNumber: null, select: 7, noSelect: null, checkbox: true, noCheckbox: false
    })
  })

  it('come from plain inputs', () => {
    const { onSubmit } = setupForm(
      <>
        <input name="text" defaultValue="a" />
        <input name="number" type="number" defaultValue="0" />
        <input name="noNumber" type="number" />
        <input name="checkbox" type="checkbox" defaultChecked />
        <input name="noCheckbox" type="checkbox" />
        <input name="radio" type="radio" value="1" />
        <input name="radio" type="radio" value="2" defaultChecked />
        <input name="radio" type="radio" value="3" />
        <input name="noRadio" type="radio" value="1" />
        <input name="files" type="file" />
        <select name="select"><option value="x">X</option></select>
        <select name="multiple" multiple defaultValue={['1', '3']}><option>1</option><option>2</option><option>3</option></select>
        <textarea name="textarea" defaultValue="b" />
      </>
    )
    send()
    expect(onSubmit).toHaveBeenCalledWith({
      text: 'a', number: 0, noNumber: null, checkbox: true, noCheckbox: false, radio: '2', noRadio: null,
      files: [], select: 'x', multiple: ['1', '3'], textarea: 'b'
    })
  })

  it('skip buttons and inputs that are disabled or have no name', () => {
    const { onSubmit } = setupForm(
      <>
        <input name="disabled" disabled />
        <fieldset name="fieldset" disabled><input name="inFieldset" /></fieldset>
        <input defaultValue="no name" />
        <input name="submit" type="submit" />
        <button name="button" value="1" />
        <input name="kept" defaultValue="a" />
      </>
    )
    send()
    expect(onSubmit).toHaveBeenCalledWith({ kept: 'a' })
  })

  it('are nested by the names, not by the elements', () => {
    const { onSubmit } = setupForm(
      <>
        <div><div><FormText name="address.city" label="City" defaultValue="Cracow" /></div></div>
        <input name="address.geo.lat" type="number" defaultValue="50" />
        <FormText name="items.0.name" label="Item" defaultValue="first" />
      </>
    )
    send()
    expect(onSubmit).toHaveBeenCalledWith({ address: { city: 'Cracow', geo: { lat: 50 } }, items: [{ name: 'first' }] })
  })

  it('are changed by transform of the input, always the last one', () => {
    const field = (factor: number) => <FormNumber name="amount" label="Amount" defaultValue={2} transform={(value) => value * factor} />
    const { onSubmit, rerender } = setupForm(field(10))
    rerender(field(100))
    send()
    expect(onSubmit).toHaveBeenCalledWith({ amount: 200 })
  })

  it('come with the event, which knows the pressed button', () => {
    const pressed = vi.fn()
    setup(
      <Form onSubmit={(_, event) => pressed((event.nativeEvent.submitter as HTMLButtonElement).value)}>
        <button value="push">Add</button>
        <button value="pop">Send</button>
      </Form>
    )
    send()
    expect(pressed).toHaveBeenCalledWith('pop')
  })
})

it('does not send the form when a required input is empty', () => {
  const { onSubmit } = setupForm(<FormText required name="text" label="Text" />)
  send()
  expect(onSubmit).not.toHaveBeenCalled()
})

describe('transform', () => {
  it('changes the object before validate and onSubmit', () => {
    const validate = vi.fn()
    const onSubmit = vi.fn()
    setup(
      <Form transform={({ first, last }: { first: string, last: string }) => `${first} ${last}`} validate={validate} onSubmit={(name) => onSubmit(name)}>
        <FormText name="first" label="First" defaultValue="Jan" />
        <FormText name="last" label="Last" defaultValue="Nowak" />
        <button>Send</button>
      </Form>
    )
    send()
    expect(validate).toHaveBeenCalledWith('Jan Nowak')
    expect(onSubmit).toHaveBeenCalledWith('Jan Nowak')
  })
})

describe('validate', () => {
  interface Values { address: { city: string }, plain: string }

  function setupValidated() {
    const onSubmit = vi.fn()
    const form = (key: string) => (
      <Form
        validate={(values: Values) => ({
          'address.city': values.address.city ? undefined : WRONG,
          plain: values.plain ? undefined : OTHER,
        })}
        onSubmit={(values: Values) => onSubmit(values)}
      >
        <FormText key={key} name="address.city" label="City" />
        <input name="plain" />
        <button>Send</button>
      </Form>
    )
    const { rerender } = setup(form('a'))
    return { onSubmit, replaceField: () => rerender(form('b')) }
  }

  it('stops the form and shows an error under its input', () => {
    const { onSubmit } = setupValidated()
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(input('address.city')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Wrong value')).toBeInTheDocument()
  })

  it('shows the error of a plain input above the form', () => {
    setupValidated()
    send()
    expect(screen.getByRole('alert')).toHaveTextContent('Other error')
  })

  it('sends the form when the errors are undefined', () => {
    const { onSubmit } = setupValidated()
    change('address.city', 'Cracow')
    change('plain', 'a')
    send()
    expect(onSubmit).toHaveBeenCalledWith({ address: { city: 'Cracow' }, plain: 'a' })
  })

  it('keeps an error until its input changes', () => {
    setupValidated()
    send()
    change('plain', 'a')
    expect(screen.queryByText('Other error')).toBeNull()
    expect(screen.getByText('Wrong value')).toBeInTheDocument()

    change('address.city', 'C')
    expect(screen.queryByText('Wrong value')).toBeNull()
  })

  it('does not pass an error to a new input with the same name', () => {
    const { replaceField } = setupValidated()
    send()
    replaceField()
    expect(screen.queryByText('Wrong value')).toBeNull()
  })

  it('hides the errors after form.reset()', () => {
    setupValidated()
    send()
    act(() => input('plain').form.reset())
    expect(screen.queryByText('Wrong value')).toBeNull()
    expect(screen.queryByText('Other error')).toBeNull()
  })
})

describe('errors given by the page', () => {
  const form = (errors: FormErrors | null, onSubmit = vi.fn()) => (
    <Form errors={errors} onSubmit={onSubmit}><FormText name="a" label="A" /><FormText name="b" label="B" /><button>Send</button></Form>
  )

  it('are shown under their inputs until these change', () => {
    const { rerender } = setup(form(null))
    rerender(form({ a: WRONG, b: OTHER }))
    expect(screen.getAllByText(/Wrong value|Other error/)).toHaveLength(2)
    change('a', 'x')
    expect(screen.queryByText('Wrong value')).toBeNull()
    expect(screen.getByText('Other error')).toBeVisible()
  })

  it('are shown above the form when there is no such input', () => {
    setup(form({ c: WRONG }))
    expect(screen.getByRole('alert')).toHaveTextContent('Wrong value')
  })

  it('do not stop the form from being sent again', () => {
    const onSubmit = vi.fn()
    setup(form({ a: WRONG }, onSubmit))
    send()
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(screen.queryByText('Wrong value')).toBeNull()
  })
})

// checked by tsc, not by vitest
it('has typed values', () => {
  const forms = [
    // @ts-expect-error validate gets the same type as onSubmit
    <Form validate={(values: number) => null} onSubmit={(values: string) => values} />,
    // @ts-expect-error transform gives a number
    <Form transform={(values: { a: string }) => 5} onSubmit={(values: string) => values} />,
  ]
  expect(forms).toHaveLength(2)
})
