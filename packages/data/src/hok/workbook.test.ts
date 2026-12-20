import { describe, expect, it } from 'vitest'
import type { HokScenario } from './types.ts'
import { hokCell, hokFormula, hokRawValue, hokSheetNames, hokWorkbook } from './workbook.ts'

const PREGLED = 'PREGLED MOGUĆNOSTI '
const SCENARIO: HokScenario = 'announced-2027'
const at = (cell: string) => ({ scenario: SCENARIO, sheet: PREGLED, cell })

describe('фікстура HOK', () => {
  it('містить три аркуші книги', () => {
    expect(hokSheetNames(SCENARIO)).toEqual(['List1', 'PRVO UNESITE PODATKE', PREGLED])
  })

  it('посилається на файл, з якого зроблена', () => {
    expect(hokWorkbook(SCENARIO).sourceFile).toMatch(/\.xlsx$/)
  })

  it('зберігає і формулу, і кешоване значення', () => {
    // 2180 × 0,4 × 36,5 % = 872 × 0,365 = 318,28 € на місяць (osnovica 0,4).
    expect(hokCell(at('C5'))).toMatchObject({
      formula: expect.stringContaining('2180*0.4*36.5/100'),
      value: '318.27999999999997',
    })
  })

  it('зберігає дрейф float джерела недоторканим', () => {
    // Якби фікстура розбирала значення в number і друкувала назад, цей хвіст
    // зник би — і ми втратили б доказ, що дрейф у джерелі є.
    expect(hokRawValue(at('C6'))).toBe('3819.3599999999997')
  })

  it('відновлює спільні формули замість того, щоб їх губити', () => {
    // Excel зберігає формулу лише в C6, а D6 успадковує її зі зсувом. Без
    // відновлення річні внески обрту на дохідок лишилися б без походження.
    // 2180 × 1,1 × 36,5 % = 875,27; × 12 = 10 503,24.
    expect(hokCell(at('D6'))).toEqual({
      formula: 'D5*12',
      value: '10503.24',
      sharedFrom: 'C6',
    })
  })

  it('бере прогнозну prosječna plaća HOK — 2 180, а не опубліковані 2 166', () => {
    // HOK рахує внески від свого прогнозу 2 180 (osnovica 0,4 → 872), тому його
    // суми не збігаються з нашими на опублікованій платі 2 166 (osnovica 866,40).
    // Саме заради цього випадку ruleset і pretpostavke розділені — ADR-0001.
    expect(hokFormula(at('C5'))).toContain('2180*0.4')
    expect(hokFormula(at('C5'))).not.toContain('2166')
  })

  it('пояснює, чого бракує, а не падає мовчки', () => {
    expect(() => hokCell({ scenario: SCENARIO, sheet: 'Sheet42', cell: 'A1' })).toThrow(
      /немає аркуша/,
    )
    expect(() => hokCell(at('ZZ999'))).toThrow(/немає комірки/)
    expect(() => hokFormula(at('A3'))).toThrow(/не містить формули/)
  })
})
