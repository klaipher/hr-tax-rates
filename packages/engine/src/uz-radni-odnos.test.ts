import {
  assertMatchesHok,
  drugaDjelatnost2027,
  type HokCellRef,
  hokFormula,
  pretpostavke2027,
  ruleset2027,
  sProsjecnomPlacom,
} from '@hr-tax/data'
import type Decimal from 'decimal.js'
import { describe, expect, it } from 'vitest'
import { eur, subtract, toCentString } from './money.ts'
import { izracunajPausalniObrt } from './pausalni-obrt.ts'
import type { Podloga } from './types.ts'
import { jediniPorez } from './types.ts'
import { doprinosiUzRadniOdnos, ustedaNaDoprinosima } from './uz-radni-odnos.ts'

/**
 * Модифікатор «поряд із роботою за наймом».
 *
 * Не режим, а правило над числами режиму: воно бере річну базу, яку режим
 * уже порахував, і рахує з неї внески за іншими ставками. Тому тут немає
 * ані `primitak`, ані розрядів — лише база, ставки і стеля.
 */

const podloga2027: Podloga = { ruleset: ruleset2027, pretpostavke: pretpostavke2027 }

const uzRadDohodak = (godisnjiDohodak: Decimal.Value) =>
  doprinosiUzRadniOdnos(
    { vrsta: 'dohodak', godisnjaOsnovica: eur(godisnjiDohodak) },
    drugaDjelatnost2027,
    pretpostavke2027,
  )

const uzRadPausal = (godisnjiPausalniDohodak: Decimal.Value) =>
  doprinosiUzRadniOdnos(
    { vrsta: 'pausalni-dohodak', godisnjaOsnovica: eur(godisnjiPausalniDohodak) },
    drugaDjelatnost2027,
    pretpostavke2027,
  )

/** `paušalni dohodak` розряду — база, яку модифікатор бере в паушалу. */
const pausalniDohodak = (godisnjiPrimitak: Decimal.Value) => {
  const ishod = izracunajPausalniObrt(eur(godisnjiPrimitak), podloga2027)
  if (ishod.status !== 'izracunato') throw new Error('Паушал недоступний')
  return jediniPorez(ishod.izracun).poreznaOsnovica
}

describe('doprinosiUzRadniOdnos', () => {
  describe('база', () => {
    it('рахує внески з річного dohodak, а не з osnovica за prosječna plaća', () => {
      // 10 000,00 × 17,5%. Звичайний обрт на дохідок платив би 1 407,90 ×
      // 36,5% × 12 = 6 166,60 незалежно від того, скільки заробив.
      const doprinosi = uzRadDohodak('10000')

      expect(toCentString(doprinosi.godisnjaOsnovica)).toBe('10000.00')
      expect(toCentString(doprinosi.ukupnoGodisnje)).toBe('1750.00')
    })

    it('за нульового dohodak внесків немає взагалі', () => {
      // Найгостріша різниця з режимом без найму: там внески є завжди.
      expect(toCentString(uzRadDohodak('0').ukupnoGodisnje)).toBe('0.00')
    })

    it('на збитку не рахує від’ємних внесків', () => {
      // Закон бере `dohodak ostvaren u poreznom razdoblju`: збиток базою не
      // стає. Від'ємний внесок означав би, що держава доплачує обртнику.
      const doprinosi = uzRadDohodak('-5000')

      expect(toCentString(doprinosi.godisnjaOsnovica)).toBe('0.00')
      expect(toCentString(doprinosi.ukupnoGodisnje)).toBe('0.00')
    })

    it('веде базу з dohodak до своєї статті, а базу з паушалу — до своєї', () => {
      expect(uzRadDohodak('10000').izvorOsnovice.article).toBe('čl. 185. st. 1.')
      expect(uzRadPausal('1695').izvorOsnovice.article).toBe('čl. 185. st. 3.')
    })
  })

  describe('стеля річної osnovica', () => {
    it('зрізає базу з dohodak до prosječna plaća × 0,65 × 12', () => {
      // 2 166,00 × 0,65 × 12 = 16 894,80.
      const doprinosi = uzRadDohodak('30000')

      expect(toCentString(doprinosi.gornjaGranica.iznos)).toBe('16894.80')
      expect(doprinosi.gornjaGranica.primijenjena).toBe(true)
      expect(toCentString(doprinosi.godisnjaOsnovica)).toBe('16894.80')
      // 16 894,80 × 17,5% = 2 956,59.
      expect(toCentString(doprinosi.ukupnoGodisnje)).toBe('2956.59')
    })

    it('рівно на стелі ще не зрізає', () => {
      const doprinosi = uzRadDohodak('16894.80')

      expect(doprinosi.gornjaGranica.primijenjena).toBe(false)
      expect(toCentString(doprinosi.godisnjaOsnovica)).toBe('16894.80')
    })

    it('нижче стелі лишає базу як є і показує саму стелю', () => {
      const doprinosi = uzRadDohodak('10000')

      expect(doprinosi.gornjaGranica.primijenjena).toBe(false)
      expect(toCentString(doprinosi.gornjaGranica.iznos)).toBe('16894.80')
    })

    it('веде стелю до статті, яка її встановлює', () => {
      expect(uzRadDohodak('30000').gornjaGranica.izvor.article).toBe('čl. 186. st. 5.')
    })

    it('до паушальної бази стелю застосовує так само (NN 142/26)', () => {
      // `čl. 186. st. 5.` після NN 142/26 охоплює й паушальну базу. Розряд 7
      // має `paušalni dohodak` 27 000 € — він упирається в стелю.
      const doprinosi = uzRadPausal('27000')

      expect(doprinosi.gornjaGranica.primijenjena).toBe(true)
      expect(toCentString(doprinosi.godisnjaOsnovica)).toBe('16894.80')
      // 16 894,80 × 17,5% = 2 956,59.
      expect(toCentString(doprinosi.ukupnoGodisnje)).toBe('2956.59')
    })

    it('розряд 6 (15 000 €) ще під стелею — паушальна база лишається цілою', () => {
      const doprinosi = uzRadPausal('15000')

      expect(doprinosi.gornjaGranica.primijenjena).toBe(false)
      expect(toCentString(doprinosi.godisnjaOsnovica)).toBe('15000.00')
      // 15 000 × 17,5% = 2 625,00.
      expect(toCentString(doprinosi.ukupnoGodisnje)).toBe('2625.00')
    })

    it('збігається зі стелею HOK, коли підставити його прогноз prosječna plaća', () => {
      // Формула HOK (E20) тримає стелю 17 004 = 2 180 × 0,65 × 12, де 2 180 —
      // власний прогноз HOK. Наша стеля стоїть на опублікованих 2 166 (NN 136/26),
      // тож числа різні; але на 2 180 мусять зійтися до цента. Тут і лише тут
      // тест-локальна podloga з 2 180.
      const formula = hokFormula({
        scenario: 'announced-2027',
        sheet: 'PREGLED MOGUĆNOSTI ',
        cell: 'E20',
      })
      const hokovaPlaca = sProsjecnomPlacom(pretpostavke2027, 2180)
      const naHokovij = doprinosiUzRadniOdnos(
        { vrsta: 'dohodak', godisnjaOsnovica: eur('30000') },
        drugaDjelatnost2027,
        hokovaPlaca,
      )

      expect(formula).toContain('17004')
      expect(toCentString(naHokovij.gornjaGranica.iznos)).toBe('17004.00')
      expect(toCentString(uzRadDohodak('30000').gornjaGranica.iznos)).toBe('16894.80')
    })
  })

  describe('складові', () => {
    it('розбиває внески на MO I. stup, MO II. stup і ZO', () => {
      const { moPrviStup, moDrugiStup, zo } = uzRadDohodak('10000')

      expect(toCentString(moPrviStup.godisnjiIznos)).toBe('750.00')
      expect(toCentString(moDrugiStup.godisnjiIznos)).toBe('250.00')
      expect(toCentString(zo.godisnjiIznos)).toBe('750.00')
    })

    it('позначає II. stup як персональні відкладені кошти, а решту — ні', () => {
      const { moPrviStup, moDrugiStup, zo } = uzRadDohodak('10000')

      expect(moDrugiStup.osobnaStednja).toBe(true)
      expect(moPrviStup.osobnaStednja).toBe(false)
      expect(zo.osobnaStednja).toBe(false)
    })

    it('веде кожну складову до статті-винятку, а не до загальної ставки', () => {
      const { moPrviStup, moDrugiStup, zo } = uzRadDohodak('10000')

      expect(moPrviStup.izvor.article).toBe('čl. 13. st. 3. t. 2.')
      expect(moDrugiStup.izvor.article).toBe('čl. 17. st. 2.')
      expect(zo.izvor.article).toBe('čl. 14. st. 2.')
    })
  })

  describe('наскільки менше платить той, хто працює за наймом', () => {
    it('рахує різницю зі звичайними внесками режиму', () => {
      const ishod = izracunajPausalniObrt(eur('20000'), podloga2027)
      if (ishod.status !== 'izracunato') throw new Error('Паушал недоступний')
      const { doprinosi } = ishod.izracun
      const porez = jediniPorez(ishod.izracun)

      const uzRad = doprinosiUzRadniOdnos(
        { vrsta: 'pausalni-dohodak', godisnjaOsnovica: porez.poreznaOsnovica },
        drugaDjelatnost2027,
        pretpostavke2027,
      )

      // 3 794,832 звичайних (0,4 × 2 166 × 12 × 36,5 %) проти
      // 4 590,00 × 17,5% = 803,25.
      expect(toCentString(ustedaNaDoprinosima(doprinosi, uzRad))).toBe('2991.58')
    })

    it('лишається виграшем навіть на верхньому розряді паушалу', () => {
      // Звичайні внески не менші за 3 794,83 €, а з наймом база не вища за
      // стелю: 16 894,80 × 17,5% = 2 956,59. Тож виграш є завжди; зрівнялися
      // б вони лише на базі 3 794,83 / 0,175 = 21 684 €, яку стеля не пускає.
      const ishod = izracunajPausalniObrt(eur('60000'), podloga2027)
      if (ishod.status !== 'izracunato') throw new Error('Паушал недоступний')
      const { doprinosi } = ishod.izracun
      const porez = jediniPorez(ishod.izracun)

      const uzRad = doprinosiUzRadniOdnos(
        { vrsta: 'pausalni-dohodak', godisnjaOsnovica: porez.poreznaOsnovica },
        drugaDjelatnost2027,
        pretpostavke2027,
      )

      // Розряд 7: koeficijent 0,5 → 0,5 × 2 166 × 12 × 36,5 % = 4 743,54;
      // база 27 000 зрізана до 16 894,80 → 2 956,59. 4 743,54 − 2 956,59.
      expect(toCentString(ustedaNaDoprinosima(doprinosi, uzRad))).toBe('1786.95')
    })
  })

  describe('проти калькулятора HOK 2027', () => {
    /**
     * Звірка одного числа з коміркою книги.
     *
     * `assertMatchesHok`, а не `checkAgainstHok`: перший валить виклик на
     * незареєстрованій розбіжності, другий лише повертає статус (ADR-0003).
     * Реєстр — справжній: жодна комірка стовпця F у ньому не стоїть, тож
     * твердження про `match` ловить і появу там запису.
     */
    const uHok = (cell: string, actual: Decimal) => {
      const ref: HokCellRef = { scenario: 'announced-2027', sheet: 'PREGLED MOGUĆNOSTI ', cell }
      return assertMatchesHok({ ...ref, actual: actual.toString() })
    }

    /**
     * Стовпець F — «Obrt izbor paušalno oporezivanje uz rad». У збереженій
     * книзі всі входи нульові, тож розряд перший: `paušalni dohodak`
     * 1 695,00 €.
     */
    const pausalUzRad = doprinosiUzRadniOdnos(
      { vrsta: 'pausalni-dohodak', godisnjaOsnovica: pausalniDohodak(0) },
      drugaDjelatnost2027,
      pretpostavke2027,
    )

    it('річні внески паушалу з наймом сходяться (F20)', () => {
      // 1 695,00 × 17,5% = 296,625 → 296,63.
      expect(uHok('F20', pausalUzRad.ukupnoGodisnje.amount).status).toBe('match')
    })

    it('сума, що лишається обртнику за рік, сходиться (F21)', () => {
      const ishod = izracunajPausalniObrt(eur(0), podloga2027)
      if (ishod.status !== 'izracunato') throw new Error('Паушал недоступний')

      const netoZaOsobu = subtract(
        subtract(eur(0), ishod.izracun.ukupanPorez),
        pausalUzRad.ukupnoGodisnje,
      )

      expect(uHok('F21', netoZaOsobu.amount).status).toBe('match')
    })
  })
})
