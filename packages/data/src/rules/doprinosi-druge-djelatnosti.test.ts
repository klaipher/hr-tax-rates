import type Decimal from 'decimal.js'
import { describe, expect, it } from 'vitest'
import type { Sourced } from '../sourced.ts'
import { drugaDjelatnost2027 } from './doprinosi-druge-djelatnosti.ts'
import { pretpostavke2027, ruleset2027 } from './hr-2027.ts'

/**
 * Правила внесків для `druga djelatnost` (друга діяльність / second activity)
 * — обрту, який ведуть поряд із роботою за наймом.
 *
 * Це не окремий режим, а інший набір ставок і власна база: закон рахує їх
 * від річного `dohodak`, а не від `osnovica`, побудованої з `prosječna plaća`.
 */

const sveStope: readonly (readonly [string, Sourced<Decimal>])[] = [
  ['stopaMoPrviStup', drugaDjelatnost2027.stopaMoPrviStup],
  ['stopaMoDrugiStup', drugaDjelatnost2027.stopaMoDrugiStup],
  ['stopaZo', drugaDjelatnost2027.stopaZo],
  ['koeficijentNajviseOsnovice', drugaDjelatnost2027.koeficijentNajviseOsnovice],
]

describe('правила внесків другої діяльності на 2027', () => {
  it('дає разом 17,5% — менше за 36,5% звичайного обрту', () => {
    const { stopaMoPrviStup, stopaMoDrugiStup, stopaZo } = drugaDjelatnost2027
    const ukupno = stopaMoPrviStup.value.plus(stopaMoDrugiStup.value).plus(stopaZo.value)

    expect(ukupno.toString()).toBe('0.175')
  })

  it('розбиває 17,5% на ті самі три складові, що й звичайні внески', () => {
    const { stopaMoPrviStup, stopaMoDrugiStup, stopaZo } = drugaDjelatnost2027

    expect(stopaMoPrviStup.value.toString()).toBe('0.075')
    expect(stopaMoDrugiStup.value.toString()).toBe('0.025')
    expect(stopaZo.value.toString()).toBe('0.075')
  })

  it('бере кожну ставку з винятку у своїй статті, а не зі загального правила', () => {
    // Ставки другої діяльності записані саме як винятки з `st. 1.` тих
    // самих статей, що дають 15%, 5% і 16,5%. Послатися на загальне
    // правило означало б процитувати статтю, яка каже протилежне.
    const { stopaMoPrviStup, stopaMoDrugiStup, stopaZo } = drugaDjelatnost2027

    expect(stopaMoPrviStup.source.article).toBe('čl. 13. st. 3. t. 2.')
    expect(stopaMoDrugiStup.source.article).toBe('čl. 17. st. 2.')
    expect(stopaZo.source.article).toBe('čl. 14. st. 2.')
  })

  it('ставки другої діяльності нижчі за звичайні в кожній складовій', () => {
    const redovni = ruleset2027.doprinosi

    expect(drugaDjelatnost2027.stopaMoPrviStup.value.lessThan(redovni.stopaMoPrviStup.value)).toBe(
      true,
    )
    expect(
      drugaDjelatnost2027.stopaMoDrugiStup.value.lessThan(redovni.stopaMoDrugiStup.value),
    ).toBe(true)
    expect(drugaDjelatnost2027.stopaZo.value.lessThan(redovni.stopaZo.value)).toBe(true)
  })

  it('несе koeficijent стелі річної osnovica зі статті про стелю', () => {
    const { koeficijentNajviseOsnovice } = drugaDjelatnost2027

    expect(koeficijentNajviseOsnovice.value.toString()).toBe('0.65')
    expect(koeficijentNajviseOsnovice.source.article).toBe('čl. 186. st. 5.')
  })

  it('дає стелю 16 894,80 € — prosječna plaća 2 166 € × 0,65 × 12', () => {
    // Число не переписане: воно виходить із prosječna plaća зі статистики
    // (NN 136/26) і koeficijenta із закону (ADR-0001).
    // 2166 × 0,65 = 1 407,90; × 12 = 16 894,80.
    const MJESECI = 12
    const stelja = pretpostavke2027.prosjecnaPlaca.value
      .times(drugaDjelatnost2027.koeficijentNajviseOsnovice.value)
      .times(MJESECI)

    expect(stelja.toFixed(2)).toBe('16894.80')
  })

  it('веде кожен вид бази до своєї статті', () => {
    // Дві бази — дві різні норми в одній статті, і сплутати їх означало б
    // послатися на стелю там, де її немає.
    const { dohodak, pausalniDohodak } = drugaDjelatnost2027.izvorOsnovice

    expect(dohodak.article).toBe('čl. 185. st. 1.')
    expect(pausalniDohodak.article).toBe('čl. 185. st. 3.')
    expect(dohodak.act).toBe('Zakon o doprinosima')
    expect(pausalniDohodak.status).toBe('in-force')
  })

  it('кожне число веде до чинної статті закону про внески', () => {
    for (const [naziv, stopa] of sveStope) {
      expect(stopa.source.act, naziv).toBe('Zakon o doprinosima')
      expect(stopa.source.url, naziv).toMatch(/^https:\/\//)
      expect(stopa.source.status, naziv).toBe('in-force')
      expect(stopa.source.checkedOn, naziv).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })
})
