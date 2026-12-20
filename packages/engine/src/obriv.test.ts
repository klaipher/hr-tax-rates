import { pretpostavke2027, ruleset2027 } from '@hr-tax/data'
import { describe, expect, it } from 'vitest'
import { eur, type Money, toCentString } from './money.ts'
import { blizuObriva, type Obriv, type ObrivRazreda, obrivZa } from './obriv.ts'
import type { Izracun, Podloga } from './types.ts'
import { usporediRezime } from './usporedba.ts'

/**
 * Місячна `osnovica` там, де закон її має. У діяльності поряд із наймом її
 * немає — тест, який туди зазирає, помиляється в припущенні, тож падає.
 */
const mjesecnaOsnovicaIliPad = (doprinosi: { mjesecnaOsnovica: Money<'EUR'> | undefined }) => {
  const { mjesecnaOsnovica } = doprinosi
  if (mjesecnaOsnovica === undefined) throw new Error('Цей режим не має місячної osnovica')
  return mjesecnaOsnovica
}

/** Ухвалений закон 2027: набір правил від `primitak` не залежить узагалі. */
const podloga: Podloga = { ruleset: ruleset2027, pretpostavke: pretpostavke2027 }

const pausal = (godisnjiPrimitak: Money<'EUR'>): Izracun => {
  const { rezimi } = usporediRezime({ godisnjiPrimitak }, podloga)
  const ishod = rezimi.find((rezim) => rezim.id === 'pausalni-obrt')?.ishod
  if (ishod?.status !== 'izracunato') {
    throw new Error(`Паушал недоступний за primitak ${toCentString(godisnjiPrimitak)}`)
  }
  return ishod.izracun
}

/**
 * Обрив, який мусить бути. Кидає, коли його немає: мовчазний `return` у тесті
 * лишив би перевірку зеленою й порожньою.
 */
const obrivNa = (godisnjiPrimitak: Money<'EUR'>): Obriv => {
  const obriv = obrivZa(godisnjiPrimitak, podloga)
  if (obriv === undefined) {
    throw new Error(`Обриву немає за primitak ${toCentString(godisnjiPrimitak)}`)
  }
  return obriv
}

const obrivRazreda = (godisnjiPrimitak: Money<'EUR'>): ObrivRazreda => {
  const obriv = obrivNa(godisnjiPrimitak)
  if (obriv.vrsta !== 'razred') {
    throw new Error(`За primitak ${toCentString(godisnjiPrimitak)} попереду ${obriv.vrsta}`)
  }
  return obriv
}

const GRANICE = [11_300, 15_300, 19_900, 30_600, 40_000, 50_000, 60_000]

/** Сітка входів: рівний крок, межі розрядів і по центу з обох боків від них. */
const uzorak = (najvisi: number): readonly Money<'EUR'>[] => {
  const tocke = new Set<string>()
  for (let primitak = 0; primitak <= najvisi; primitak += 250) tocke.add(primitak.toFixed(2))
  for (const granica of GRANICE) {
    for (const tocka of [granica - 0.01, granica, granica + 0.01]) {
      if (tocka >= 0 && tocka <= najvisi) tocke.add(tocka.toFixed(2))
    }
  }
  return [...tocke].map((tocka) => eur(tocka))
}

/** Річні внески паушала, до цента. */
const doprinosiGodisnje = (godisnjiPrimitak: Money<'EUR'>): string =>
  toCentString(pausal(godisnjiPrimitak).doprinosi.ukupnoGodisnje)

describe('обрив розряду', () => {
  describe('внески й межі розрядів', () => {
    it('нижче 40 000 € внески однакові в усіх розрядах — koeficijent 0,4', () => {
      // Рушій рахує від річної бази без проміжного округлення (як і решта
      // тестів): 0,4 × 2 166 × 12 = 10 396,80; × 36,5 % = 3 794,832 → 3 794,83.
      const razlike = uzorak(40_000).filter((primitak) => doprinosiGodisnje(primitak) !== '3794.83')

      expect(razlike.map(toCentString)).toEqual([])
    })

    it('сітка справді покриває діапазон, а не порожня', () => {
      // Сторож від зеленого з хибної причини: перевірка вище — це фільтр,
      // а порожній фільтр порожнього списку теж зелений.
      expect(uzorak(40_000).length).toBeGreaterThan(160)
    })

    it('вище 40 000 € внески змінюються з розрядом', () => {
      // Другий сторож: якби koeficijent однаково діяв у всіх розрядах,
      // рівність внесків нижче 40 000 € нічого б не доводила.
      // 0,45: 974,70 × 12 × 36,5 % = 4 269,186 → 4 269,19.
      // 0,5: 1 083,00 × 12 × 36,5 % = 4 743,54.
      expect(
        [eur('40000.01'), eur(50_000), eur('50000.01'), eur(60_000)].map(doprinosiGodisnje),
      ).toEqual(['4269.19', '4269.19', '4743.54', '4743.54'])
    })
  })

  describe('відстань до межі й розмір стрибка', () => {
    it('на межі 40 000 € стрибає і податок, і внески', () => {
      // Податок: 1 800 − 720 = 1 080. Внески: 4 269,186 − 3 794,832 = 474,354.
      // Разом 1 554,354.
      const obriv = obrivRazreda(eur(39_000))

      expect({
        granica: toCentString(obriv.granica),
        doGranice: toCentString(obriv.doGranice),
        redniBroj: obriv.redniBroj,
        sljedeciRedniBroj: obriv.sljedeciRedniBroj,
        porez: toCentString(obriv.skok.porez),
        doprinosi: toCentString(obriv.skok.doprinosi),
        ukupno: toCentString(obriv.skok.ukupno),
        izvorDoprinosa: obriv.skok.doprinosiOdSljedeceGodine?.article,
      }).toEqual({
        granica: '40000.00',
        doGranice: '1000.00',
        redniBroj: 5,
        sljedeciRedniBroj: 6,
        porez: '1080.00',
        doprinosi: '474.35',
        ukupno: '1554.35',
        izvorDoprinosa: 'čl. 70. st. 1. t. 2.',
      })
    })

    it('на межі 50 000 € податок стрибає ще різкіше, а внески трохи менше', () => {
      // Податок: 3 240 − 1 800 = 1 440. Внески: 4 743,54 − 4 269,186 = 474,354.
      const obriv = obrivRazreda(eur(45_000))

      expect({
        granica: toCentString(obriv.granica),
        doGranice: toCentString(obriv.doGranice),
        porez: toCentString(obriv.skok.porez),
        doprinosi: toCentString(obriv.skok.doprinosi),
      }).toEqual({
        granica: '50000.00',
        doGranice: '5000.00',
        porez: '1440.00',
        doprinosi: '474.35',
      })
    })

    it('межа веде до статті з таблицею розрядів (ADR-0002)', () => {
      // Межа розряду — юридичне число, і від нього має бути дорога до акта,
      // а не лише до сусіднього числа на екрані.
      for (const primitak of [eur(39_000), eur(45_000), eur(55_000)]) {
        const obriv = obrivNa(primitak)

        expect(obriv.izvor.article.length).toBeGreaterThan(0)
        expect(obriv.izvor.url).toMatch(/^https:\/\//)
      }
    })

    it('на самій межі відстань нульова, а стрибок нікуди не дівається', () => {
      const obriv = obrivRazreda(eur(40_000))

      expect([toCentString(obriv.doGranice), toCentString(obriv.skok.ukupno)]).toEqual([
        '0.00',
        '1554.35',
      ])
    })
  })

  describe('внески після перетину межі', () => {
    it.each([11_000, 25_000, 30_000])('перетин межі з %i € внесків не змінює', (primitak) => {
      // koeficijent 0,40 в усіх розрядах до 40 000 €: уся різниця сидить у
      // податку, і пояснювати, з якого року дорожчають внески, нема чого.
      const obriv = obrivRazreda(eur(primitak))

      expect([toCentString(obriv.skok.doprinosi), obriv.skok.doprinosiOdSljedeceGodine]).toEqual([
        '0.00',
        undefined,
      ])
    })

    it.each([
      [39_000, '474.35', 'čl. 70. st. 1. t. 2.'],
      [45_000, '474.35', 'čl. 70. st. 1. t. 3.'],
    ])(
      'перетин межі з %i € піднімає внески з наступного року, а не назад',
      (primitak, richno, clanak) => {
        // koeficijent береться з PO-SD за попередній рік (ZoD čl. 70. st. 1.,
        // NN 142/26): «u prethodnoj kalendarskoj godini». Сплачені місяці
        // лишаються як є; дорожчає наступний рік — на 474,354 € (39,53 €/міс.).
        const obriv = obrivRazreda(eur(primitak))

        expect([
          toCentString(obriv.skok.doprinosi),
          obriv.skok.doprinosiOdSljedeceGodine?.act,
          obriv.skok.doprinosiOdSljedeceGodine?.article,
        ]).toEqual([richno, 'Zakon o doprinosima', clanak])
      },
    )
  })

  describe('кінець режиму', () => {
    it('в останньому розряді попереду не наступний розряд, а вихід із режиму', () => {
      const obriv = obrivNa(eur(55_000))

      expect(obriv.vrsta).toBe('kraj-rezima')
      if (obriv.vrsta !== 'kraj-rezima') throw new Error('очікувався кінець режиму')

      expect([toCentString(obriv.granica), toCentString(obriv.doGranice), obriv.redniBroj]).toEqual(
        ['60000.00', '5000.00', 7],
      )
      expect(obriv.razlog.kod).toBe('iznad-praga-pausala')
    })

    it('за порогом обриву вже немає — режиму теж', () => {
      expect(obrivZa(eur('60000.01'), podloga)).toBeUndefined()
    })
  })

  describe('коли попереджати', () => {
    it('попереджає, коли до межі лишилося менше, ніж коштує її перетнути', () => {
      // Стрибок із розряду 5 — 1 554,35 €. До межі 2 000 € — ще є запас;
      // 1 000 € і 100 € — уже менше за стрибок.
      expect([
        blizuObriva(obrivNa(eur(38_000))),
        blizuObriva(obrivNa(eur(39_000))),
        blizuObriva(obrivNa(eur(39_900))),
      ]).toEqual([false, true, true])
    })

    it('в останньому розряді попереджає завжди', () => {
      // Порівнювати відстань немає з чим: за межею режиму немає взагалі.
      expect(blizuObriva(obrivNa(eur(51_000)))).toBe(true)
    })
  })

  describe('розряд, що застосувався', () => {
    it.each([
      ['0', '0.4'],
      ['40000', '0.4'],
      ['40000.01', '0.45'],
      ['50000', '0.45'],
      ['50000.01', '0.5'],
      ['60000', '0.5'],
    ])('за primitak %s € рушій рахує osnovica з koeficijent %s', (primitak, koeficijent) => {
      // Розряд обирають двічі: набір правил — щоб підставити koeficijent,
      // рушій — щоб узяти paušalni dohodak. Якби ці два вибори розійшлися,
      // внески рахувалися б за одним розрядом, а податок за іншим.
      const izracun = pausal(eur(primitak))
      const primijenjeni = mjesecnaOsnovicaIliPad(izracun.doprinosi).amount.div(
        pretpostavke2027.prosjecnaPlaca.value,
      )

      expect(primijenjeni.toString()).toBe(koeficijent)
    })
  })
})
