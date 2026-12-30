import { ReactNode } from 'react'
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { setupI18n } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { I18nProvider } from '@lingui/react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { Form } from 'app-components/form'

export const WRONG = msg`Wrong value`
export const OTHER = msg`Other error`

export function setup(children: ReactNode) {
  const i18n = setupI18n({ locale: 'en', messages: { en: {}, pl: { [WRONG.id]: 'Zła wartość' } } })
  const wrap = (content: ReactNode) => (
    <ChakraProvider value={defaultSystem}><I18nProvider i18n={i18n}>{content}</I18nProvider></ChakraProvider>
  )
  const { rerender } = render(wrap(children))
  return { i18n, rerender: (content: ReactNode) => rerender(wrap(content)) }
}

// the inputs in a Form with a button; onSubmit gets only the values
export function setupForm(inputs: ReactNode) {
  const onSubmit = vi.fn()
  const form = (content: ReactNode) => <Form onSubmit={(values) => onSubmit(values)}>{content}<button>Send</button></Form>
  const { rerender, ...rest } = setup(form(inputs))
  return { onSubmit, rerender: (content: ReactNode) => rerender(form(content)), ...rest }
}

export const input = (name: string) => document.querySelector<HTMLInputElement>(`[name="${name}"]`)
export const change = (name: string, value: string) => fireEvent.change(input(name), { target: { value } })
export const send = () => fireEvent.click(screen.getByText('Send'))

// the checkbox of Chakra updates its state after the event
export async function toggle(name: string) {
  fireEvent.click(input(name))
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
}
