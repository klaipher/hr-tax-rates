import { describe, expect, it } from 'vitest'
import { ZAKON_O_DOPRINOSIMA } from '../legal.ts'
import { assertMatchesHok, checkAgainstHok } from './compare.ts'
import type { ValueDivergence } from './divergences.ts'

const PREGLED = 'PREGLED MOGUĆNOSTI '
// Місячні doprinosi паушального обрту (osnovica 0,4: 2180 × 0,4 × 36,5 % = 318,28).
// HOK зберігає це як 318.27999999999997.
const CELL = { scenario: 'announced-2027', sheet: PREGLED, cell: 'C5' } as const

const registered = (over: Partial<ValueDivergence> = {}): ValueDivergence => ({
  kind: 'value',
  id: 'test-only',
  scenarios: ['announced-2027'],
  sheet: PREGLED,
  cell: 'C5',
  hokValue: '318.28',
  ourValue: '300.00',
  reason: 'запис лише для тесту',
  reference: { ...ZAKON_O_DOPRINOSIMA, article: 'čl. 7', checkedOn: '2026-12-20' },
  ...over,
})

describe('checkAgainstHok', () => {
  it('визнає збіг, коли числа сходяться до цента', () => {
    expect(checkAgainstHok({ ...CELL, actual: '318.28' })).toEqual({
      status: 'match',
      hok: '318.28',
      actual: '318.28',
    })
  })

  it('не вважає дрейф float у джерелі розбіжністю', () => {
    // 318.27999999999997 і 318.28 — те саме число з точністю до цента.
    expect(checkAgainstHok({ ...CELL, actual: '318.2800' }).status).toBe('match')
  })

  it('позначає незареєстровану розбіжність', () => {
    expect(checkAgainstHok({ ...CELL, actual: '300.00' })).toEqual({
      status: 'unregistered-divergence',
      hok: '318.28',
      actual: '300.00',
    })
  })

  it('пропускає розбіжність, яка є в реєстрі', () => {
    expect(checkAgainstHok({ ...CELL, actual: '300.00' }, [registered()]).status).toBe(
      'registered-divergence',
    )
  })

  it('не приймає запис реєстру, який описує інше число', () => {
    const stale = registered({ hokValue: '111.11' })

    expect(checkAgainstHok({ ...CELL, actual: '300.00' }, [stale]).status).toBe(
      'unregistered-divergence',
    )
  })

  it('відмовляється порівнювати нечислову комірку', () => {
    expect(() =>
      checkAgainstHok({ scenario: 'announced-2027', sheet: PREGLED, cell: 'A5', actual: '1.00' }),
    ).toThrow(/не число/)
  })
})

describe('assertMatchesHok', () => {
  it('мовчить на збігу', () => {
    expect(assertMatchesHok({ ...CELL, actual: '318.28' }).status).toBe('match')
  })

  it('мовчить на зареєстрованій розбіжності', () => {
    expect(assertMatchesHok({ ...CELL, actual: '300.00' }, [registered()]).status).toBe(
      'registered-divergence',
    )
  })

  it('валить незареєстровану розбіжність і каже, що з нею робити', () => {
    expect(() => assertMatchesHok({ ...CELL, actual: '300.00' })).toThrow(
      /Незареєстрована розбіжність.*ADR-0003/s,
    )
  })
})
