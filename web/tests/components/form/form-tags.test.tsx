import { useState } from 'react'
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormGroup, FormTags, FormText } from 'app-components/form'
import { input, send, setupForm, WRONG } from './render-form'

const text = () => screen.getByLabelText<HTMLInputElement>(/^Values/)
const tags = () => Array.from(document.querySelectorAll('[data-part=item-text]'), (tag) => tag.textContent)
// Chakra moves the focus and handles pasting in the next frame
const frame = () => act(() => new Promise((resolve) => setTimeout(resolve, 40)))

async function type(value: string) {
  await act(async () => text().focus())
  fireEvent.input(text(), { target: { value } })
  await frame()
}

async function add(value: string) {
  await type(value)
  fireEvent.keyDown(text(), { key: 'Enter' })
  await frame()
}

async function paste(value: string) {
  await act(async () => text().focus())
  text().value = value
  fireEvent(text(), new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }))
  await frame()
}

async function remove(tag: string) {
  fireEvent.click(screen.getByLabelText(`Remove ${tag}`))
  await frame()
}

describe('value', () => {
  it('is an array of texts, empty without tags', () => {
    const { onSubmit } = setupForm(<><FormTags name="values" label="Values" defaultValue={['A', '2,5']} /><FormTags name="none" label="None" /></>)
    expect(tags()).toEqual(['A', '2,5'])
    send()
    expect(onSubmit).toHaveBeenCalledWith({ values: ['A', '2,5'], none: [] })
  })

  it('changes after adding and removing, with onChange', async () => {
    const onChange = vi.fn()
    const { onSubmit } = setupForm(<FormTags name="values" label="Values" defaultValue={['A']} onChange={onChange} />)
    await add(' b ')
    await remove('A')
    expect(onChange.mock.calls).toEqual([[['A', 'b']], [['b']]])
    expect(text().value).toBe('')
    send()
    expect(onSubmit).toHaveBeenCalledWith({ values: ['b'] })
  })

  it('has no empty or repeated texts after sanitize', async () => {
    const onChange = vi.fn()
    setupForm(<FormTags name="values" label="Values" defaultValue={['A']} sanitize={(text) => text.trim().toUpperCase()} onChange={onChange} />)
    await add('a')
    await add('  ')
    expect(onChange).not.toHaveBeenCalled()
    await paste('b; a;;C;')
    expect(tags()).toEqual(['A', 'B', 'C'])
  })

  it('gets a new tag from a semicolon, not from a comma', async () => {
    setupForm(<FormTags name="values" label="Values" />)
    await type('2,5')
    expect(tags()).toEqual([])
    await type('2,5;')
    expect(tags()).toEqual(['2,5'])
  })

  it('gets the text that was not confirmed when the user leaves the input', async () => {
    const { onSubmit } = setupForm(<FormTags name="values" label="Values" />)
    await type('A')
    fireEvent.pointerDown(screen.getByText('Send'))
    await frame()
    send()
    expect(onSubmit).toHaveBeenCalledWith({ values: ['A'] })
  })

  it('is the result of transform', () => {
    const { onSubmit } = setupForm(<FormTags name="values" label="Values" defaultValue={['A', 'B']} transform={(values) => values.length} />)
    send()
    expect(onSubmit).toHaveBeenCalledWith({ values: 2 })
  })

  it('comes from the parent when controlled', async () => {
    function Controlled() {
      const [values, setValues] = useState(['A'])
      return <><FormTags name="values" label="Values" value={values} onChange={setValues} /><button type="button" onClick={() => setValues(['X'])}>set</button></>
    }
    const { onSubmit } = setupForm(<Controlled />)
    await add('B')
    expect(tags()).toEqual(['A', 'B'])
    fireEvent.click(screen.getByText('set'))
    expect(tags()).toEqual(['X'])
    send()
    expect(onSubmit).toHaveBeenCalledWith({ values: ['X'] })
  })

  it('comes back after form.reset()', async () => {
    setupForm(<FormTags name="values" label="Values" defaultValue={['A']} />)
    await add('B')
    act(() => text().form.reset())
    expect(tags()).toEqual(['A'])
  })
})

it('works in a group, also in a disabled one', () => {
  const group = (disabled: boolean) => <FormGroup name="param" disabled={disabled}><FormTags name="values" label="Values" defaultValue={['A']} /></FormGroup>
  const { onSubmit, rerender } = setupForm(group(false))
  send()
  rerender(group(true))
  expect(text()).toBeDisabled()
  send()
  expect(onSubmit.mock.calls).toEqual([[{ param: { values: ['A'] } }], [{ param: { values: ['A'] } }]])
})

it('does not send the form with Enter', async () => {
  const { onSubmit } = setupForm(<FormTags name="values" label="Values" />)
  await type('A')
  // false: the default action is prevented
  expect(fireEvent.keyDown(text(), { key: 'Enter' })).toBe(false)
  expect(onSubmit).not.toHaveBeenCalled()
})

describe('errors', () => {
  it('required and validate stop the form', async () => {
    const { onSubmit } = setupForm(<FormTags required name="values" label="Values" validate={(values) => values.includes('LONG') ? WRONG : undefined} />)
    send()
    expect(onSubmit).not.toHaveBeenCalled()

    await add('LONG')
    send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Wrong value')).toBeInTheDocument()
    expect(text()).toHaveAttribute('aria-invalid', 'true')

    await add('A')
    await remove('LONG')
    expect(screen.queryByText('Wrong value')).toBeNull()
    send()
    expect(onSubmit).toHaveBeenCalledWith({ values: ['A'] })
  })

  it('shows the one of validate only after the user leaves the input', async () => {
    setupForm(<><FormTags name="values" label="Values" validate={() => WRONG} /><FormText name="other" label="Other" /></>)
    await add('A')
    expect(screen.queryByText('Wrong value')).toBeNull()
    await act(async () => input('other').focus())
    await waitFor(() => expect(screen.getByText('Wrong value')).toBeInTheDocument())
  })

  it('moves the focus from the anchor to the text input', async () => {
    setupForm(<FormTags required name="values" label="Values" />)
    await act(async () => input('values').focus())
    expect(text()).toHaveFocus()
  })
})
