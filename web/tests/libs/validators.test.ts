import { describe, expect, it } from 'vitest'
import { all, maxBytes, maxNumber, notBlank } from 'app-libs/validators'

describe('validators', () => {
  it.each([['', false], ['   ', false], [' a ', true]])('notBlank: "%s"', (value, isCorrect) => {
    expect(notBlank()(value) === undefined).toBe(isCorrect)
  })

  it.each([['aaaa', true], ['aaaaa', false], ['ąą', true], ['ąąa', false], ['', true]])('maxBytes counts bytes: "%s"', (value, isCorrect) => {
    expect(maxBytes(4)(value) === undefined).toBe(isCorrect)
  })

  it.each([[5, true], [6, false], [null, true]])('maxNumber: %s', (value, isCorrect) => {
    expect(maxNumber(5)(value) === undefined).toBe(isCorrect)
  })

  it('gives the limit to the text', () => {
    expect(maxNumber(5)(6).values).toEqual({ max: 5 })
  })

  it('all returns the first problem', () => {
    const validate = all(notBlank(), maxBytes(4))
    expect(validate(' ')).toEqual(notBlank()(' '))
    expect(validate('aaaaa')).toEqual(maxBytes(4)('aaaaa'))
    expect(validate('aaaa')).toBeUndefined()
  })
})
