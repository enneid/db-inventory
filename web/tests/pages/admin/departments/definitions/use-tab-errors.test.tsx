import { useState } from 'react'
import { fireEvent, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { FormText } from 'app-components/form'
import { useTabErrors } from 'app-pages/admin/departments/definitions/use-tab-errors'
import { change, send, setupForm, WRONG } from 'app-web/tests/components/form/render-form'

function Tabs() {
  const [text, setText] = useState('')
  const { panelProps, showInvalid, counts } = useTabErrors([text])
  const { value: _types, ...types } = panelProps('types')
  const { value: _parameters, ...parameters } = panelProps('parameters')
  return (
    <div onInvalidCapture={showInvalid}>
      <output>{`${counts.types} ${counts.parameters}`}</output>
      <div {...types}><FormText required name="types.a" label="A" onChange={setText} /></div>
      <div {...parameters}><FormText disabled name="parameters.b" label="B" validate={() => WRONG} /></div>
    </div>
  )
}

it('counts a wrong disabled input once: when the form checks it, not when the browser does', () => {
  setupForm(<Tabs />)
  const counts = () => screen.getByRole('status').textContent
  fireEvent.invalid(document.querySelector('[name="types.a"]'))
  expect(counts()).toBe('1 0')
  change('types.a', 'x')
  send()
  expect(counts()).toBe('0 1')
})
