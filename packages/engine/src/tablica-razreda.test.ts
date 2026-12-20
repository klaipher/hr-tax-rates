import { pretpostavke2027, ruleset2027 } from '@hr-tax/data'
import { describe, expect, it } from 'vitest'
import { eur, toCentString } from './money.ts'
import { tablicaRazreda } from './tablica-razreda.ts'
import type { Podloga } from './types.ts'

/** Ухвалений закон 2027: `koeficijent` і `priznati izdatak` різні за розрядами. */
const podloga: Podloga = { ruleset: ruleset2027, pretpostavke: pretpostavke2027 }

describe('таблиця всіх розрядів', () => {
  it('має рядок на кожен розряд таблиці акта', () => {
    expect(tablicaRazreda(eur(20_000), podloga).map((redak) => redak.redniBroj)).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ])
  })

  it('показує межу й paušalni dohodak кожного розряду', () => {
    const granice = tablicaRazreda(eur(20_000), podloga).map((redak) => [
      toCentString(redak.gornjaGranica),
      toCentString(redak.poreznaOsnovica),
    ])

    expect(granice).toEqual([
      ['11300.00', '1695.00'],
      ['15300.00', '2295.00'],
      ['19900.00', '2985.00'],
      ['30600.00', '4590.00'],
      ['40000.00', '6000.00'],
      ['50000.00', '15000.00'],
      ['60000.00', '27000.00'],
    ])
  })

  it('рахує податок і внески того самого розряду, а не поточного', () => {
    const redci = tablicaRazreda(eur(20_000), podloga)

    // Розряд 1: 1 695 × 12 % = 203,40. Розряд 7: 27 000 × 12 % = 3 240,00.
    expect([
      toCentString(redci[0]?.porez ?? eur(0)),
      toCentString(redci[6]?.porez ?? eur(0)),
    ]).toEqual(['203.40', '3240.00'])
    // Розряди 1 і 5: koeficijent однаковий (0,4), тож і внески теж.
    expect(toCentString(redci[0]?.doprinosi ?? eur(0))).toBe(
      toCentString(redci[4]?.doprinosi ?? eur(0)),
    )
  })

  it('внески різні за розрядами понад 40 000 € — бо різний koeficijent', () => {
    const redci = tablicaRazreda(eur(20_000), podloga)
    const doprinosi = redci.map((redak) => toCentString(redak.doprinosi))

    // 0,40 у розрядах 1–5, 0,45 у шостому, 0,50 у сьомому — на 2 166 €.
    // Річні внески = osnovica × 12 × 36,5 %:
    //   0,40: 866,40 × 12 × 0,365 = 3 794,832 → 3 794,83
    //   0,45: 974,70 × 12 × 0,365 = 4 269,186 → 4 269,19
    //   0,50: 1 083,00 × 12 × 0,365 = 4 743,54
    expect(new Set(doprinosi).size).toBe(3)
    expect(doprinosi.slice(0, 5)).toEqual(Array(5).fill('3794.83'))
    expect([doprinosi[5], doprinosi[6]]).toEqual(['4269.19', '4743.54'])
  })

  it('зводить податок і внески в одну річну повинність', () => {
    for (const redak of tablicaRazreda(eur(20_000), podloga)) {
      expect(toCentString(redak.ukupno), String(redak.redniBroj)).toBe(
        toCentString(eur(redak.porez.amount.plus(redak.doprinosi.amount))),
      )
    }
  })

  it('позначає рівно той розряд, у якому лежить поточний primitak', () => {
    const primijenjeni = (primitak: string) =>
      tablicaRazreda(eur(primitak), podloga)
        .filter((redak) => redak.primijenjen)
        .map((redak) => redak.redniBroj)

    expect(primijenjeni('20000')).toEqual([4])
    // На самій межі розряд ще той, на цент вище — уже наступний.
    expect(primijenjeni('19900')).toEqual([3])
    expect(primijenjeni('19900.01')).toEqual([4])
    // Понад поріг паушалу режиму немає, тож і застосованого розряду теж.
    expect(primijenjeni('60000.01')).toEqual([])
  })

  it('кожен рядок веде до статті з таблицею розрядів (ADR-0002)', () => {
    for (const redak of tablicaRazreda(eur(20_000), podloga)) {
      expect(redak.izvor.article.length, String(redak.redniBroj)).toBeGreaterThan(0)
      expect(redak.izvor.url, String(redak.redniBroj)).toMatch(/^https:\/\//)
    }
  })

  it('таблиця не залежить від того, на якому primitak її спитали', () => {
    const bezPrimijenjenog = (primitak: string) =>
      tablicaRazreda(eur(primitak), podloga).map(({ primijenjen: _, ...redak }) => redak)

    expect(bezPrimijenjenog('0')).toEqual(bezPrimijenjenog('55000'))
  })
})
