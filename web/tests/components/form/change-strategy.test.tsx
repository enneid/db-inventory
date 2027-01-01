import { ReactNode, useState } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  afterPause, ChangeStrategy, FieldAnchor, FormArray, FormCheckbox, FormField, FormGroup, FormNumber, FormSelect, FormTags, FormText,
  immediately, onLeave, useChangeStrategy, useCustomValue,
} from 'app-components/form'
import { change, input, send, setup, setupForm, WRONG } from './render-form'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

// its checkbox and tags change their state after the event
const waitForChakra = () => act(async () => { await vi.advanceTimersByTimeAsync(20) })
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const focus = (name: string) => act(() => input(name).focus())
const leave = () => act(() => (document.activeElement as HTMLElement).blur())
const enter = (name: string) => fireEvent.keyDown(input(name), { key: 'Enter' })
const type = (name: string, value: string) => {
  focus(name)
  change(name, value)
}

const OPTIONS = [{ value: 1, label: 'one' }, { value: 2, label: 'two' }, { value: 3, label: 'three' }]

// a list where arrows choose
function Arrows({ name, changeOn, onChange }: { name: string, changeOn?: ChangeStrategy, onChange?: (value: number) => void }) {
  const option = useCustomValue({ name, initial: 1, changeOn, onChange })
  return (
    <FormField label="Options">
      <div tabIndex={0} role="listbox" onBlur={option.touch} onKeyDown={({ key }) => key === 'Enter' ? option.enter() : option.change(option.value + 1)}>{option.value}</div>
      <FieldAnchor {...option.anchorProps} />
    </FormField>
  )
}
const arrow = () => {
  act(() => screen.getByRole('listbox').focus())
  fireEvent.keyDown(screen.getByRole('listbox'), { key: 'ArrowDown' })
}

interface Props { changeOn?: ChangeStrategy, onChange: (value: unknown) => void }
const INPUTS: [string, (props: Props) => ReactNode, () => void, () => void, unknown[]][] = [
  ['text', (props) => <FormText name="a" label="A" {...props} />, () => type('a', 'x'), () => type('a', 'xy'), ['x', 'xy']],
  ['number', (props) => <FormNumber name="a" label="A" {...props} />, () => type('a', '1'), () => type('a', '12'), [1, 12]],
  ['select', (props) => <FormSelect name="a" label="A" options={OPTIONS} {...props} />, () => type('a', '2'), () => type('a', '3'), [2, 3]],
  ['own control', (props) => <Arrows name="a" {...props} />, arrow, arrow, [2, 3]],
]

describe.each(INPUTS)('%s', (_type, field, first, second, [one, two]) => {
  const setupField = (changeOn?: ChangeStrategy) => {
    const onChange = vi.fn()
    const { onSubmit } = setupForm(field({ changeOn, onChange }))
    return { onChange, onSubmit, values: () => onChange.mock.calls.map(([value]) => value) }
  }

  it.each([['default', undefined], ['immediately', immediately]])('gives each change: %s', (_name, strategy) => {
    const { values } = setupField(strategy)
    first()
    second()
    leave()
    expect(values()).toEqual([one, two])
  })

  it('waits until it is left', () => {
    const { values } = setupField(onLeave)
    first()
    second()
    pass(10_000)
    expect(values()).toEqual([])
    leave()
    expect(values()).toEqual([two])
  })

  it('waits for a pause, counted from the last change', () => {
    const { values } = setupField(afterPause(300))
    first()
    pass(200)
    second()
    pass(200)
    expect(values()).toEqual([])
    pass(100)
    expect(values()).toEqual([two])
    leave()
    expect(values()).toEqual([two])
  })

  it('does not wait for the pause after it is left', () => {
    const { values } = setupField(afterPause(300))
    first()
    leave()
    pass(300)
    expect(values()).toEqual([one])
  })

  it('gives what waits before the form is sent, and the form has the present value', () => {
    const { values, onSubmit } = setupField(onLeave)
    first()
    send()
    expect(values()).toEqual([one])
    expect(onSubmit).toHaveBeenCalledWith({ a: one })
  })

  it('forgets what waits after reset', () => {
    const { values } = setupField(afterPause(300))
    first()
    act(() => input('a').form.reset())
    pass(300)
    leave()
    expect(values()).toEqual([])
  })
})

it('calls nothing when nothing was changed', () => {
  const onChange = vi.fn()
  setupForm(<FormGroup name="g" changeOn={onLeave} onChange={onChange}><FormText name="a" label="A" changeOn={onLeave} onChange={onChange} /></FormGroup>)
  focus('g.a')
  enter('g.a')
  leave()
  expect(onChange).not.toHaveBeenCalled()
})

it('takes Enter as the end, but not the one of a composed character', () => {
  const onChange = vi.fn()
  setupForm(<><FormText name="a" label="A" changeOn={onLeave} onChange={onChange} /><Arrows name="b" changeOn={onLeave} onChange={onChange} /></>)
  type('a', 'x')
  fireEvent.keyDown(input('a'), { key: 'Enter', isComposing: true })
  expect(onChange).not.toHaveBeenCalled()
  enter('a')
  arrow()
  fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Enter' })
  expect(onChange.mock.calls).toEqual([['x'], [2]])
})

it('does not wait for leaving an input without the focus', async () => {
  const onChange = vi.fn()
  setupForm(<FormCheckbox name="a" label="A" changeOn={onLeave} onChange={onChange} />)
  fireEvent.click(input('a'))
  await waitForChakra()
  expect(onChange.mock.calls).toEqual([[true]])
})

it('waits with a checkbox that has the focus', async () => {
  const onChange = vi.fn()
  setupForm(<FormCheckbox name="a" label="A" changeOn={onLeave} onChange={onChange} />)
  focus('a')
  fireEvent.click(input('a'))
  await waitForChakra()
  expect(onChange).not.toHaveBeenCalled()
  leave()
  expect(onChange.mock.calls).toEqual([[true]])
})

it('forgets what waits when the input disappears', () => {
  const onChange = vi.fn()
  const { rerender } = setupForm(<FormText key="1" name="a" label="A" changeOn={afterPause(300)} onChange={onChange} />)
  type('a', 'x')
  rerender(<FormText key="2" name="a" label="A" changeOn={afterPause(300)} onChange={onChange} />)
  pass(300)
  expect(onChange).not.toHaveBeenCalled()
})

it('calls onChange from the last render, with its transform', () => {
  const [first, second] = [vi.fn(), vi.fn()]
  const { rerender } = setupForm(<FormText name="a" label="A" changeOn={afterPause(300)} onChange={first} />)
  type('a', 'x')
  rerender(<FormText name="a" label="A" changeOn={afterPause(300)} transform={(text) => text.toUpperCase()} onChange={second} />)
  pass(300)
  expect(first).not.toHaveBeenCalled()
  expect(second).toHaveBeenCalledWith('X')
})

it('shows the errors without waiting', () => {
  setupForm(<FormText name="a" label="A" changeOn={afterPause(300)} validate={(text) => text === 'x' ? WRONG : undefined} />)
  type('a', 'x')
  leave()
  expect(screen.getByText('Wrong value')).toBeVisible()
  type('a', 'y')
  expect(screen.queryByText('Wrong value')).toBeNull()
})

describe('a controlled input', () => {
  const setupControlled = (correct: (value: number) => number = (value) => value) => {
    const { onSubmit } = setupForm(<Controlled correct={correct} />)
    return { onSubmit, page: () => screen.getByRole('status').textContent }
  }
  function Controlled({ correct }: { correct: (value: number) => number }) {
    const [amount, setAmount] = useState(1)
    return (
      <>
        <FormNumber name="a" label="A" value={amount} changeOn={onLeave} onChange={(value) => setAmount(correct(value))} />
        <output>{amount}</output>
        <button type="button" onClick={() => setAmount(7)}>From outside</button>
      </>
    )
  }

  it('shows what is typed before the page knows it', () => {
    const { page } = setupControlled()
    type('a', '12')
    expect(input('a')).toHaveValue(12)
    expect(page()).toBe('1')
    leave()
    expect(page()).toBe('12')
    expect(input('a')).toHaveValue(12)
  })

  it('shows the value that the page corrected, or did not accept', () => {
    setupControlled((value) => value > 100 ? 100 : 1)
    type('a', '150')
    leave()
    expect(input('a')).toHaveValue(100)
    type('a', '5')
    leave()
    expect(input('a')).toHaveValue(1)
  })

  it('takes a newer value from the page, and forgets what was typed', () => {
    const { page, onSubmit } = setupControlled()
    type('a', '12')
    fireEvent.click(screen.getByText('From outside'))
    expect(input('a')).toHaveValue(7)
    leave()
    expect(page()).toBe('7')
    send()
    expect(onSubmit).toHaveBeenCalledWith({ a: 7 })
  })

  it('keeps what is typed when the page gives the same value as another object', async () => {
    const tags = (onChange = vi.fn()) => <FormTags name="a" label="Tags" value={['x']} changeOn={afterPause(300)} onChange={onChange} />
    const { rerender } = setupForm(tags())
    fireEvent.click(screen.getByLabelText('Remove x'))
    await waitForChakra()
    const onChange = vi.fn()
    rerender(tags(onChange))
    expect(screen.queryByText('x')).toBeNull()
    pass(300)
    expect(onChange).toHaveBeenCalledWith([])
  })
})

describe('a group', () => {
  it('waits for a pause in all its inputs, and gives the whole value', () => {
    const onChange = vi.fn()
    setupForm(<FormGroup name="g" changeOn={afterPause(300)} onChange={onChange}><FormText name="a" label="A" /><FormNumber name="b" label="B" /></FormGroup>)
    type('g.a', 'x')
    pass(200)
    change('g.b', '5')
    pass(200)
    expect(onChange).not.toHaveBeenCalled()
    pass(100)
    expect(onChange.mock.calls).toEqual([[{ a: 'x', b: 5 }]])
  })

  it('waits until an input inside is left or Enter, in its own way at each level', () => {
    const calls: string[] = []
    const log = (name: string) => (value: object) => calls.push(`${name} ${JSON.stringify(value)}`)
    setupForm(
      <FormGroup name="outer" changeOn={onLeave} onChange={log('outer')}>
        <FormGroup name="inner" onChange={log('inner')}><FormText name="a" label="A" changeOn={afterPause(50)} onChange={() => calls.push('input')} /></FormGroup>
        <input name="outer.plain" defaultValue="" />
      </FormGroup>
    )
    type('outer.inner.a', 'x')
    expect(calls).toEqual(['inner {"a":"x"}'])
    leave()
    expect(calls.slice(1)).toEqual(['input', 'outer {"inner":{"a":"x"},"plain":""}'])
    type('outer.plain', 'y')
    enter('outer.plain')
    expect(calls.slice(3)).toEqual(['outer {"inner":{"a":"x"},"plain":"y"}'])
  })

  it('forgets what waits after reset and when it disappears', () => {
    const onChange = vi.fn()
    const { rerender } = setupForm(<FormGroup name="g" changeOn={afterPause(300)} onChange={onChange}><FormText name="a" label="A" /></FormGroup>)
    type('g.a', 'x')
    act(() => input('g.a').form.reset())
    pass(300)
    change('g.a', 'y')
    rerender(null)
    pass(300)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('gives what waits before the form is sent', () => {
    const calls: string[] = []
    setupForm(<FormGroup name="g" changeOn={onLeave} onChange={() => calls.push('group')}><FormText name="a" label="A" changeOn={onLeave} onChange={() => calls.push('input')} /></FormGroup>)
    type('g.a', 'x')
    send()
    expect(calls).toEqual(['input', 'group'])
  })

  it('does not take typing of a new tag as a change', () => {
    const onChange = vi.fn()
    setupForm(<FormGroup name="g" onChange={onChange}><FormTags name="tags" label="Tags" /></FormGroup>)
    fireEvent.change(screen.getByLabelText('Tags'), { target: { value: 'x' } })
    expect(onChange).not.toHaveBeenCalled()
  })
})

it('takes a value set by the page just after reset', () => {
  const onChange = vi.fn()
  function Days() {
    const days = useCustomValue<string[]>({ name: 'days', initial: ['mon'], onChange })
    const restart = () => {
      days.anchorProps.ref.current.form.reset()
      days.change(['fri'])
    }
    return <><p>{days.value.join()}</p><button type="button" onClick={restart}>Restart</button><FieldAnchor {...days.anchorProps} /></>
  }
  const { onSubmit } = setupForm(<Days />)
  fireEvent.click(screen.getByText('Restart'))
  expect(screen.getByText('fri')).toBeVisible()
  expect(onChange.mock.calls).toEqual([[['fri']]])
  send()
  expect(onSubmit).toHaveBeenCalledWith({ days: ['fri'] })
})

describe('onlyValid', () => {
  const setupGroup = (inputs: ReactNode, validate?: (value: any) => any) => {
    const onChange = vi.fn()
    setupForm(<FormGroup onlyValid name="g" validate={validate} onChange={onChange}>{inputs}</FormGroup>)
    return () => onChange.mock.calls.map(([value]) => value)
  }

  it('leaves out wrong inputs, and gives the first correct value at once', () => {
    const values = setupGroup(<><FormNumber required name="a" label="A" min={2} /><FormText name="b" label="B" validate={(text) => text === 'bad' ? WRONG : null} /></>)
    change('g.a', '1')
    change('g.a', '2')
    change('g.b', 'bad')
    change('g.b', 'good')
    change('g.a', '')
    expect(values()).toEqual([{ a: 2, b: '' }, { a: 2, b: 'good' }])
  })

  it('works with plain inputs, disabled ones and required controls', async () => {
    const values = setupGroup(<><input required name="g.plain" /><FormTags required name="tags" label="Tags" defaultValue={['x']} /><FormText disabled required name="off" label="Off" defaultValue="1" /></>)
    change('g.plain', 'a')
    fireEvent.click(screen.getByLabelText('Remove x'))
    await waitForChakra()
    change('g.plain', 'b')
    expect(values()).toEqual([{ plain: 'a', tags: ['x'], off: '1' }])
  })

  it('asks validate of the group and of the groups inside, only about correct values', () => {
    const validate = vi.fn(({ inner }: { inner: { a: number } }) => ({ '': inner.a > 10 ? WRONG : undefined }))
    const inner = vi.fn(({ a }: { a: number }) => ({ a: a === 3 ? WRONG : undefined }))
    const values = setupGroup(<FormGroup name="inner" validate={inner}><FormNumber required name="a" label="A" /></FormGroup>, validate)
    for (const text of ['3', '11', '', '4']) change('g.inner.a', text)
    expect(values()).toEqual([{ inner: { a: 4 } }])
    expect(inner.mock.calls.map(([value]) => value.a)).not.toContain(null)
    expect(validate.mock.calls.map(([value]) => value.inner.a)).not.toContain(3)
    expect(screen.queryByText('Wrong value')).toBeNull()
  })
})

describe('a change stopped by onlyValid', () => {
  // it renders alone, so the group does not notice that the input is not required any more
  function Optional() {
    const [required, setRequired] = useState(true)
    return <><FormText required={required} name="a" label="A" defaultValue="1" /><button type="button" onClick={() => setRequired(false)}>optional</button></>
  }
  const setupGroup = () => {
    const onChange = vi.fn()
    const group = () => <FormGroup onlyValid name="g" onChange={onChange}><Optional /></FormGroup>
    const { onSubmit, rerender } = setupForm(group())
    change('g.a', '')
    return { onChange, onSubmit, render: () => rerender(group()) }
  }

  it('is given at the latest before the form is sent', () => {
    const { onChange, onSubmit } = setupGroup()
    fireEvent.click(screen.getByText('optional'))
    send()
    expect(onChange.mock.calls).toEqual([[{ a: '' }]])
    expect(onChange).toHaveBeenCalledBefore(onSubmit)
  })

  it('is forgotten after reset', () => {
    const { onChange, render } = setupGroup()
    act(() => input('g.a').form.reset())
    render()
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('an array', () => {
  const setupItems = (props: { changeOn?: ChangeStrategy, onlyValid?: boolean }) => {
    const onChange = vi.fn()
    setupForm(
      <FormArray<string> name="items" defaultValue={['a', 'b']} onChange={onChange} {...props}>
        {({ rows, add, remove }) => (
          <>
            {rows.map(({ key, name }) => <FormText required key={key} name={name} label="Item" />)}
            <button type="button" onClick={() => add('')}>Add</button>
            <button type="button" onClick={() => remove(1)}>Remove</button>
          </>
        )}
      </FormArray>
    )
    return () => onChange.mock.calls.map(([value]) => value)
  }

  it('gives a removed row at once, with the text that waits', () => {
    const values = setupItems({ changeOn: onLeave })
    type('items.0', 'x')
    expect(values()).toEqual([])
    fireEvent.click(screen.getByText('Remove'))
    expect(values()).toEqual([['x']])
  })

  it('waits for a pause also after a change of the rows', () => {
    const values = setupItems({ changeOn: afterPause(300) })
    fireEvent.click(screen.getByText('Remove'))
    expect(values()).toEqual([])
    pass(300)
    expect(values()).toEqual([['a']])
  })

  it('leaves out a new empty row until it is correct', () => {
    const values = setupItems({ onlyValid: true })
    fireEvent.click(screen.getByText('Add'))
    expect(values()).toEqual([])
    change('items.2', 'c')
    expect(values()).toEqual([['a', 'b', 'c']])
  })

  it('gives a removed wrong row once, in its own time', () => {
    const values = setupItems({ onlyValid: true, changeOn: afterPause(300) })
    change('items.1', '')
    pass(300)
    fireEvent.click(screen.getByText('Remove'))
    expect(values()).toEqual([])
    pass(300)
    expect(values()).toEqual([['a']])
  })

  it('calls onChange of the group around from the same render', () => {
    const onChange = vi.fn()
    function Counted() {
      const [count, setCount] = useState(0)
      return (
        <FormGroup name="g" onChange={() => onChange(count)}>
          <FormArray<string> name="items">
            {({ rows, add }) => (
              <>
                {rows.map(({ key, name }) => <FormText key={key} name={name} label="Item" />)}
                <button type="button" onClick={() => { add(''); setCount(count + 1) }}>Add</button>
              </>
            )}
          </FormArray>
        </FormGroup>
      )
    }
    setupForm(<Counted />)
    fireEvent.click(screen.getByText('Add'))
    expect(onChange.mock.calls).toEqual([[1]])
  })
})

it('takes a strategy of the page', () => {
  const afterEnter: ChangeStrategy = (signal, { emit, wait }) => signal === 'enter' ? wait(1000) : signal === 'leave' && emit()
  const onChange = vi.fn()
  setupForm(<FormText name="a" label="A" changeOn={afterEnter} onChange={onChange} />)
  type('a', 'x')
  enter('a')
  pass(999)
  expect(onChange).not.toHaveBeenCalled()
  pass(1)
  expect(onChange).toHaveBeenCalledWith('x')
})

describe('useChangeStrategy', () => {
  function Preview({ onPreview }: { onPreview: (option: string, index: number) => void }) {
    const preview = useChangeStrategy(onPreview, afterPause(150))
    return <ul onBlur={preview.leave} tabIndex={0}>{['a', 'b', 'c'].map((option, index) => <li key={option} onMouseEnter={() => preview.change(option, index)}>{option}</li>)}</ul>
  }

  it('works outside of a form, with any arguments', () => {
    const onPreview = vi.fn()
    const { unmount } = render(<Preview onPreview={onPreview} />)
    for (const option of ['a', 'b', 'c']) fireEvent.mouseEnter(screen.getByText(option))
    pass(150)
    expect(onPreview.mock.calls).toEqual([['c', 2]])
    fireEvent.mouseEnter(screen.getByText('a'))
    unmount()
    pass(150)
    expect(onPreview).toHaveBeenCalledTimes(1)
  })
})

it('works outside of Form', () => {
  const onChange = vi.fn()
  setup(<FormText name="a" label="A" changeOn={onLeave} onChange={onChange} />)
  type('a', 'x')
  leave()
  expect(onChange.mock.calls).toEqual([['x']])
})
