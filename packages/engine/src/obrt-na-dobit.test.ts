import {
  assertMatchesHok,
  type HokCellRef,
  hokFormula,
  hokRawValue,
  obrtNaDobit2027,
  type ParStopa,
  pretpostavke2027,
  ruleset2027,
  sProsjecnomPlacom,
} from '@hr-tax/data'
import Decimal from 'decimal.js'
import { describe, expect, it } from 'vitest'
import { MJESECI_U_GODINI as MJESECI } from './doprinosi.ts'
import type { Money } from './money.ts'
import { eur, toCentString } from './money.ts'
import { izracunajObrtNaDobit, type UlazObrtNaDobit } from './obrt-na-dobit.ts'
import type { Podloga } from './types.ts'

/**
 * Місячна `osnovica` там, де закон її має. У діяльності поряд із наймом її
 * немає — тест, який туди зазирає, помиляється в припущенні, тож падає.
 */
const mjesecnaOsnovicaIliPad = (doprinosi: { mjesecnaOsnovica: Money<'EUR'> | undefined }) => {
  const { mjesecnaOsnovica } = doprinosi
  if (mjesecnaOsnovica === undefined) throw new Error('Цей режим не має місячної osnovica')
  return mjesecnaOsnovica
}

/**
 * `obrt na dobit` — режим із трьома різними податками під двома законами.
 *
 * Тест тримає їх нарізно навмисно: `porez na dobit` рахується з `dobit` за
 * методом нарахування, податок із `poduzetnička plaća` — із plaća за
 * законом про `porez na dohodak`, а податок на виплату — з того, що
 * лишилося після перших двох. Зведені в одну суму, вони перестають
 * пояснювати, звідки взялися.
 */

const podloga2027: Podloga = { ruleset: ruleset2027, pretpostavke: pretpostavke2027 }

/** Ставки `porez na dohodak` Града Загреба — стеля дозволеного законом. */
const ZAGREB: ParStopa = { niza: 2300, visa: 3300 }

const izracunaj = (ulaz: Partial<UlazObrtNaDobit> = {}) =>
  izracunajObrtNaDobit(
    {
      godisnjiPrihod: eur('60000'),
      godisnjiRashod: eur('10000'),
      stopePorezaNaDohodak: ZAGREB,
      ...ulaz,
    },
    podloga2027,
    obrtNaDobit2027,
  )

const porez = (izracun: ReturnType<typeof izracunaj>, hr: string) => {
  const found = izracun.porezi.find((kandidat) => kandidat.naziv.hr === hr)
  if (found === undefined) throw new Error(`У розбивці немає податку «${hr}»`)
  return found
}

describe('izracunajObrtNaDobit', () => {
  describe('poduzetnička plaća', () => {
    it('бере osnovica з prosječna plaća та koeficijent 1,1, коли plaća не задано', () => {
      // 2 166,00 × 1,1 = 2 382,60 — та сама сума, що її друкує Naredba.
      const { poduzetnickaPlaca } = izracunaj()

      expect(toCentString(poduzetnickaPlaca.mjesecniIznos)).toBe('2382.60')
      expect(toCentString(poduzetnickaPlaca.godisnjiIznos)).toBe('28591.20')
    })

    it('не дає опуститися нижче за найнижчу osnovica', () => {
      // Закон не забороняє виплатити собі менше — але внески однаково
      // рахує від найнижчої osnovica, тож нижче за неї модель не йде.
      const { poduzetnickaPlaca } = izracunaj({ mjesecnaPoduzetnickaPlaca: eur('1000') })

      expect(toCentString(poduzetnickaPlaca.mjesecniIznos)).toBe('2382.60')
    })

    it('приймає вищу plaća, коли власник її призначив', () => {
      const { poduzetnickaPlaca } = izracunaj({ mjesecnaPoduzetnickaPlaca: eur('5000') })

      expect(toCentString(poduzetnickaPlaca.mjesecniIznos)).toBe('5000.00')
      expect(toCentString(poduzetnickaPlaca.godisnjiIznos)).toBe('60000.00')
    })

    it('розводить внески з plaća і на plaća — це різні кишені', () => {
      // 20% MO утримуються з plaća самого власника, 16,5% ZO обрт платить
      // понад неї. Разом ті самі 36,5%, але зменшують вони різне.
      const { poduzetnickaPlaca } = izracunaj()

      expect(toCentString(poduzetnickaPlaca.doprinosiIzPlace)).toBe('5718.24')
      expect(toCentString(poduzetnickaPlaca.doprinosiNaPlacu)).toBe('4717.55')
    })

    it('обидві кишені разом дають рівно ті самі внески, що й розбивка за видами', () => {
      // Два розрізи тих самих грошей: за кишенею і за видом страхування.
      // Розійтися вони не мають права — інакше десь загубився або
      // подвоївся внесок.
      const { poduzetnickaPlaca, doprinosi } = izracunaj({
        mjesecnaPoduzetnickaPlaca: eur('3333.33'),
      })
      const poKisenjama = poduzetnickaPlaca.doprinosiIzPlace.amount.plus(
        poduzetnickaPlaca.doprinosiNaPlacu.amount,
      )

      expect(poKisenjama.toFixed(2)).toBe(toCentString(doprinosi.ukupnoGodisnje))
    })

    it('веде plaća до статті, що робить її osnovica внесків', () => {
      expect(izracunaj().poduzetnickaPlaca.izvor.article).toBe('čl. 82.')
    })

    it('оподатковує plaća як plaća: мінус внески з неї, мінус osobni odbitak', () => {
      // (2 382,60 − 476,52 − 600,00) × 23% × 12.
      const porezPlace = izracunaj().poduzetnickaPlaca.porez

      expect(toCentString(porezPlace.poreznaOsnovica)).toBe('15672.96')
      expect(toCentString(porezPlace.godisnjiIznos)).toBe('3604.78')
      expect(porezPlace.stopa.toString()).toBe('0.23')
    })

    it('бере вищу ставку лише понад місячний поріг 5 000 €', () => {
      // 7 500 − 1 500 − 600 = 5 400 на місяць: 5 000 за нижчою, 400 за вищою.
      const porezPlace = izracunaj({ mjesecnaPoduzetnickaPlaca: eur('7500') }).poduzetnickaPlaca
        .porez

      // (5 000 × 23% + 400 × 33%) × 12.
      expect(toCentString(porezPlace.godisnjiIznos)).toBe('15384.00')
      // Ставка в розбивці — фактична: закон дав дві, показати можна одну.
      expect(porezPlace.stopa.toFixed(6)).toBe('0.237407')
    })

    it('лишає власнику нето plaća після внесків із неї та податку', () => {
      // 28 591,20 − 5 718,24 − 3 604,7808.
      expect(toCentString(izracunaj().poduzetnickaPlaca.godisnjiNeto)).toBe('19268.18')
    })

    it('зменшує базу porez na dobit на bruto plaća разом із внесками на неї', () => {
      const { poduzetnickaPlaca, dobitPrijeOporezivanja } = izracunaj()

      // 28 591,20 + 4 717,548 — податок і внески з plaća вже всередині брутто.
      expect(toCentString(poduzetnickaPlaca.trosakZaObrt)).toBe('33308.75')
      // 60 000 − 10 000 − 33 308,748.
      expect(toCentString(dobitPrijeOporezivanja)).toBe('16691.25')
    })
  })

  describe('porez na dobit', () => {
    it('бере нижчу ставку, поки prihodi не дійшли до порога', () => {
      const porezNaDobit = porez(izracunaj(), 'porez na dobit')

      expect(porezNaDobit.stopa.toString()).toBe('0.1')
      expect(toCentString(porezNaDobit.poreznaOsnovica)).toBe('16691.25')
      // 16 691,252 × 10 % = 1 669,1252.
      expect(toCentString(porezNaDobit.godisnjiIznos)).toBe('1669.13')
    })

    it('на порозі prihoda ставка вже вища', () => {
      // «jednaki ili veći od 1.000.000,00» — рівно мільйон уже за 18%.
      const naPragu = porez(izracunaj({ godisnjiPrihod: eur('1000000') }), 'porez na dobit')
      const centIspod = porez(izracunaj({ godisnjiPrihod: eur('999999.99') }), 'porez na dobit')

      expect(naPragu.stopa.toString()).toBe('0.18')
      expect(centIspod.stopa.toString()).toBe('0.1')
    })

    it('ставку рухає prihod, а не dobit', () => {
      // Мільйонна виручка з видатками під нуль прибутку — ставка все одно вища.
      const porezNaDobit = porez(
        izracunaj({ godisnjiPrihod: eur('1000000'), godisnjiRashod: eur('960000') }),
        'porez na dobit',
      )

      expect(porezNaDobit.stopa.toString()).toBe('0.18')
    })

    it('на збитку не нараховує нічого замість того, щоб рахувати від’ємний податок', () => {
      const izracun = izracunaj({ godisnjiPrihod: eur('10000'), godisnjiRashod: eur('0') })
      const porezNaDobit = porez(izracun, 'porez na dobit')

      expect(izracun.dobitPrijeOporezivanja.amount.isNegative()).toBe(true)
      expect(toCentString(porezNaDobit.poreznaOsnovica)).toBe('0.00')
      expect(toCentString(porezNaDobit.godisnjiIznos)).toBe('0.00')
    })

    it('веде податок до статті про ставку', () => {
      expect(porez(izracunaj(), 'porez na dobit').izvor.article).toBe('čl. 27.a t. 1.')
      expect(
        porez(izracunaj({ godisnjiPrihod: eur('1000000') }), 'porez na dobit').izvor.article,
      ).toBe('čl. 27.a t. 2.')
    })
  })

  describe('податок на виплату dobit власнику', () => {
    it('рахує 12% із прибутку, що лишився після porez na dobit', () => {
      const isplata = porez(izracunaj(), 'porez na dohodak od kapitala pri isplati dobiti')

      // 16 691,252 − 1 669,1252 = 15 022,1268; × 12 % = 1 802,655.
      expect(toCentString(isplata.poreznaOsnovica)).toBe('15022.13')
      expect(toCentString(isplata.godisnjiIznos)).toBe('1802.66')
      expect(isplata.stopa.toString()).toBe('0.12')
      expect(isplata.izvor.article).toBe('čl. 70. st. 19.')
    })

    it('на збитку нічого не нараховує — виплачувати немає чого', () => {
      const isplata = porez(
        izracunaj({ godisnjiPrihod: eur('10000'), godisnjiRashod: eur('0') }),
        'porez na dohodak od kapitala pri isplati dobiti',
      )

      expect(toCentString(isplata.godisnjiIznos)).toBe('0.00')
    })
  })

  describe('розбивка', () => {
    it('тримає три податки нарізно і в порядку, у якому вони настають', () => {
      expect(izracunaj().porezi.map(({ naziv }) => naziv.hr)).toEqual([
        'porez na dohodak iz poduzetničke plaće',
        'porez na dobit',
        'porez na dohodak od kapitala pri isplati dobiti',
      ])
    })

    it('називає кожен податок хорватською з українським перекладом поруч', () => {
      for (const { naziv } of izracunaj().porezi) {
        expect(naziv.hr.length).toBeGreaterThan(0)
        expect(naziv.uk.length).toBeGreaterThan(0)
      }
    })

    it('цитує два закони: один на dobit, другий на обидва dohodak', () => {
      expect(izracunaj().porezi.map(({ izvor }) => izvor.act)).toEqual([
        'Zakon o porezu na dohodak',
        'Zakon o porezu na dobit',
        'Zakon o porezu na dohodak',
      ])
    })

    it('розбиває внески на MO I. stup, MO II. stup і ZO від osnovica plaća', () => {
      const { doprinosi } = izracunaj()

      expect(toCentString(mjesecnaOsnovicaIliPad(doprinosi))).toBe('2382.60')
      // 28 591,20 × 15 % і × 5 %.
      expect(toCentString(doprinosi.moPrviStup.godisnjiIznos)).toBe('4288.68')
      expect(toCentString(doprinosi.moDrugiStup.godisnjiIznos)).toBe('1429.56')
      expect(toCentString(doprinosi.zo.godisnjiIznos)).toBe('4717.55')
      expect(toCentString(doprinosi.ukupnoGodisnje)).toBe('10435.79')
    })
  })

  describe('на руки та ефективна ставка', () => {
    it('лишає людині prihod без rashod, без внесків і без усіх трьох податків', () => {
      // 60 000 − 10 000 − 10 435,788 − 3 604,7808 − 1 669,1252 − 1 802,655216.
      expect(toCentString(izracunaj().netoZaOsobu)).toBe('32487.65')
    })

    it('те саме число виходить і з розбивки: dobit плюс нето plaća мінус податки', () => {
      // Сторож від подвійного рахунку: bruto plaća вже сидить у витратах,
      // тож додати її ще раз означало б показати людині чужі гроші.
      const { dobitPrijeOporezivanja, poduzetnickaPlaca, porezi, netoZaOsobu } = izracunaj()
      const porezNaDobitIIsplata = porezi
        .filter(({ naziv }) => naziv.hr !== 'porez na dohodak iz poduzetničke plaće')
        .reduce((zbroj, { godisnjiIznos }) => zbroj.plus(godisnjiIznos.amount), new Decimal(0))

      const izRazbivke = dobitPrijeOporezivanja.amount
        .plus(poduzetnickaPlaca.godisnjiNeto.amount)
        .minus(porezNaDobitIIsplata)

      expect(izRazbivke.toFixed(2)).toBe(toCentString(netoZaOsobu))
    })

    it('рахує ефективну ставку від усіх обов’язкових платежів', () => {
      // (10 435,788 + 3 604,7808 + 1 669,1252 + 1 802,655216) / 60 000.
      expect(izracunaj().efektivnaStopa?.toFixed(6)).toBe('0.291872')
    })

    it('не має ефективної ставки за нульового prihod — ділити немає на що', () => {
      expect(izracunaj({ godisnjiPrihod: eur('0'), godisnjiRashod: eur('0') }).efektivnaStopa).toBe(
        undefined,
      )
    })
  })

  describe('чистота', () => {
    it('на однакових входах дає однаковий результат і нічого не запам’ятовує', () => {
      expect(izracunaj()).toEqual(izracunaj())
    })
  })

  describe('проти калькулятора HOK 2027', () => {
    const SCENARIO = 'announced-2027' as const
    const PREGLED = 'PREGLED MOGUĆNOSTI '
    const BAZNIH_BODOVA_U_JEDINICI = 10000

    /** Ставки міста беруться з самої книги, а не вписані сюди руками. */
    const hokStope: ParStopa = {
      niza: new Decimal(
        hokRawValue({ scenario: SCENARIO, sheet: 'PRVO UNESITE PODATKE', cell: 'C20' }),
      )
        .times(BAZNIH_BODOVA_U_JEDINICI)
        .toNumber(),
      visa: new Decimal(
        hokRawValue({ scenario: SCENARIO, sheet: 'PRVO UNESITE PODATKE', cell: 'C21' }),
      )
        .times(BAZNIH_BODOVA_U_JEDINICI)
        .toNumber(),
    }

    /**
     * У збереженій книзі всі входи нульові: `prihod` і `rashod` — нулі, а
     * `poduzetnička plaća` — найнижча дозволена. Ставки міста беруться з
     * тієї самої книги.
     */
    // HOK рахує зі своїм прогнозом prosječna plaća 2 180 (формула D5:
    // `2180*1.1*36.5/100`), а не з опублікованими 2 166. Тому звірка йде на
    // test-local podloga з 2 180; закон і наші 2 166 це не міняє.
    const podlogaHok: Podloga = {
      ruleset: ruleset2027,
      pretpostavke: sProsjecnomPlacom(pretpostavke2027, 2180),
    }

    const izracun = izracunajObrtNaDobit(
      { godisnjiPrihod: eur(0), godisnjiRashod: eur(0), stopePorezaNaDohodak: hokStope },
      podlogaHok,
      obrtNaDobit2027,
    )

    const uHok = (cell: string, actual: Decimal) => {
      const ref: HokCellRef = { scenario: SCENARIO, sheet: PREGLED, cell }
      return assertMatchesHok({ ...ref, actual: actual.toString() })
    }

    /**
     * У збереженій книзі всі входи нульові, тож кешовані значення D12–D19
     * — це нулі, і збіг із ними сам по собі нічого не доводить. Тому
     * ставки й `osnovica` звіряються з текстом формул: там числа HOK видно
     * незалежно від входів. Очікуване збирається з наших величин, а не
     * вписане рядком, інакше тест перевіряв би сам себе.
     */
    describe('числа з формул, а не з кешованих нулів', () => {
      /**
       * Витягує число з формули цілком, а не шукає підрядок: `*0.1`
       * знайшлося б і всередині `*0.12`, і тест мовчки пропустив би чужу
       * ставку.
       */
      const brojIzFormule = (cell: string, uzorak: RegExp): Decimal => {
        const [, broj, mnozhnik] =
          uzorak.exec(hokFormula({ scenario: SCENARIO, sheet: PREGLED, cell })) ?? []
        if (broj === undefined)
          throw new Error(`У формулі ${cell} немає числа за ${String(uzorak)}`)
        return mnozhnik === undefined ? new Decimal(broj) : new Decimal(broj).times(mnozhnik)
      }

      it('osnovica внесків збігається з тією, що вшита у формулу HOK (D5)', () => {
        // `2180*1.1*36.5/100`: 2 180 × 1,1 = 2 398 — наша osnovica на prosječna plaća HOK.
        expect(brojIzFormule('D5', /^([\d.]+)\*([\d.]+)\*/).toString()).toBe(
          mjesecnaOsnovicaIliPad(izracun.doprinosi).amount.toString(),
        )
      })

      it('ставка porez na dobit збігається зі ставкою у формулі HOK (D13)', () => {
        const stopaHok = brojIzFormule('D13', /D12\*([\d.]+)%/).div(100)

        expect(stopaHok.toString()).toBe(porez(izracun, 'porez na dobit').stopa.toString())
      })

      it('ставка податку на виплату збігається зі ставкою у формулі HOK (D18)', () => {
        const isplata = porez(izracun, 'porez na dohodak od kapitala pri isplati dobiti')

        expect(brojIzFormule('D18', /\)\*([\d.]+),/).toString()).toBe(isplata.stopa.toString())
      })
    })

    it('податок із poduzetnička plaća сходиться (D7)', () => {
      expect(uHok('D7', izracun.poduzetnickaPlaca.porez.godisnjiIznos.amount).status).toBe('match')
    })

    it('нето plaća за рік сходиться (D8)', () => {
      expect(uHok('D8', izracun.poduzetnickaPlaca.godisnjiNeto.amount).status).toBe('match')
    })

    it('база porez na dobit на збитку зрізана до нуля (D12)', () => {
      expect(uHok('D12', porez(izracun, 'porez na dobit').poreznaOsnovica.amount).status).toBe(
        'match',
      )
    })

    it('porez na dobit сходиться (D13)', () => {
      expect(uHok('D13', porez(izracun, 'porez na dobit').godisnjiIznos.amount).status).toBe(
        'match',
      )
    })

    it('податок на виплату dobit сходиться (D18)', () => {
      const isplata = porez(izracun, 'porez na dohodak od kapitala pri isplati dobiti')

      expect(uHok('D18', isplata.godisnjiIznos.amount).status).toBe('match')
    })

    it('річна податкова повинність режиму сходиться (D19)', () => {
      // D19 в HOK — це porez na dobit разом із податком на виплату; податок
      // із plaća туди не входить, він уже врахований у витратах.
      const ukupno = izracun.porezi
        .filter(({ naziv }) => naziv.hr !== 'porez na dohodak iz poduzetničke plaće')
        .reduce((zbroj, { godisnjiIznos }) => zbroj.plus(godisnjiIznos.amount), new Decimal(0))

      expect(uHok('D19', ukupno).status).toBe('match')
    })

    it('місячні doprinosi сходяться (D5)', () => {
      // 2 398 × 36,5 % = 875,27. Фантомного цента, який був у книзі 2026, тут немає.
      expect(uHok('D5', izracun.doprinosi.ukupnoGodisnje.amount.div(MJESECI)).status).toBe('match')
    })

    it('річні doprinosi сходяться (D6)', () => {
      expect(uHok('D6', izracun.doprinosi.ukupnoGodisnje.amount).status).toBe('match')
    })

    it('сума, що лишається власнику, сходиться (D21)', () => {
      // 0 + 19 382,016 − 0 − (10 503,24 + 3 638,784) = −14 142,024.
      expect(uHok('D21', izracun.netoZaOsobu.amount).status).toBe('match')
    })
  })
})
