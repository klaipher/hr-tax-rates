import Decimal from 'decimal.js'
import { describe, expect, it } from 'vitest'
import type { Sourced } from '../sourced.ts'
import { pretpostavke2027, ruleset2027 } from './hr-2027.ts'
import type { Ruleset } from './types.ts'

const { pausalniObrt, doprinosi } = ruleset2027
const razredi = pausalniObrt.razredi.value

/** Кожне юридичне число набору разом зі своєю назвою — для обходу джерел. */
const pravniBrojevi: readonly (readonly [string, Sourced<unknown>])[] = [
  ['razredi', pausalniObrt.razredi],
  ['stopaPoreza', pausalniObrt.stopaPoreza],
  ['koeficijentBezPoSd', pausalniObrt.koeficijentBezPoSd],
  ['pragPrimitka', pausalniObrt.pragPrimitka],
  ['stopaMoPrviStup', doprinosi.stopaMoPrviStup],
  ['stopaMoDrugiStup', doprinosi.stopaMoDrugiStup],
  ['stopaZo', doprinosi.stopaZo],
  // Кожен рядок таблиці несе власні priznatiIzdatak і koeficijent: їх друкують
  // різні статті, тож і джерела в них різні.
  ...razredi.flatMap((razred) => [
    [`razred ${razred.redniBroj}: priznatiIzdatak`, razred.priznatiIzdatak] as const,
    [`razred ${razred.redniBroj}: koeficijent`, razred.koeficijent] as const,
  ]),
]

describe('ruleset 2027', () => {
  describe('таблиця розрядів', () => {
    it('має сім розрядів, пронумерованих підряд', () => {
      expect(razredi.map((razred) => razred.redniBroj)).toEqual([1, 2, 3, 4, 5, 6, 7])
    })

    it('межі розрядів зростають', () => {
      const granice = razredi.map((razred) => razred.gornjaGranica.toNumber())

      expect(granice).toEqual([...granice].sort((a, b) => a - b))
      expect(new Set(granice).size).toBe(granice.length)
    })

    it('paušalni dohodak кожного розряду — це його стеля без визнаних видатків', () => {
      // Акт друкує обидва стовпці окремо, і переписані вони теж окремо. Якщо
      // хоч в одному числі описка — ця рівність її й покаже. Саме так ловиться
      // друкарська помилка «19 000» замість «19 900»: 15% від 19 000 дає
      // 2 850, а не 2 985, які надруковані поруч.
      // Частка dohodak = 1 − priznati izdatak свого розряду:
      // 11 300 × 15 % = 1 695; 15 300 × 15 % = 2 295; 19 900 × 15 % = 2 985;
      // 30 600 × 15 % = 4 590; 40 000 × 15 % = 6 000;
      // 50 000 × 30 % = 15 000; 60 000 × 45 % = 27 000.
      for (const {
        redniBroj,
        gornjaGranica,
        godisnjiPausalniDohodak,
        priznatiIzdatak,
      } of razredi) {
        const udioDohotka = new Decimal(1).minus(priznatiIzdatak.value)

        expect([redniBroj, godisnjiPausalniDohodak.toFixed(2)]).toEqual([
          redniBroj,
          gornjaGranica.times(udioDohotka).toFixed(2),
        ])
      }
      expect(razredi.map((razred) => razred.godisnjiPausalniDohodak.toFixed(0))).toEqual([
        '1695',
        '2295',
        '2985',
        '4590',
        '6000',
        '15000',
        '27000',
      ])
    })

    it('priznati izdatak: 85 % у п’яти нижчих розрядах, далі 70 % і 55 %', () => {
      expect(razredi.map((razred) => razred.priznatiIzdatak.value.toFixed(2))).toEqual([
        '0.85',
        '0.85',
        '0.85',
        '0.85',
        '0.85',
        '0.70',
        '0.55',
      ])
    })

    it('koeficijent розряду: 0,4 до 40 000 €, далі 0,45 і 0,5', () => {
      expect(razredi.map((razred) => razred.koeficijent.value.toFixed(2))).toEqual([
        '0.40',
        '0.40',
        '0.40',
        '0.40',
        '0.40',
        '0.45',
        '0.50',
      ])
    })

    it('koeficijent без PO-SD за попередній рік — 0,4', () => {
      expect(pausalniObrt.koeficijentBezPoSd.value.toFixed(2)).toBe('0.40')
    })

    it('priznati izdatak веде до ZPD čl. 82.a st. 1., koeficijent — до ZoD čl. 70. st. 1.', () => {
      for (const { priznatiIzdatak, koeficijent, redniBroj } of razredi) {
        expect(priznatiIzdatak.source.act, `razred ${redniBroj}`).toBe('Zakon o porezu na dohodak')
        expect(priznatiIzdatak.source.article, `razred ${redniBroj}`).toBe('čl. 82.a st. 1.')
        expect(koeficijent.source.act, `razred ${redniBroj}`).toBe('Zakon o doprinosima')
      }
      expect(razredi.map((razred) => razred.koeficijent.source.article)).toEqual([
        'čl. 70. st. 1. t. 1.',
        'čl. 70. st. 1. t. 1.',
        'čl. 70. st. 1. t. 1.',
        'čl. 70. st. 1. t. 1.',
        'čl. 70. st. 1. t. 1.',
        'čl. 70. st. 1. t. 2.',
        'čl. 70. st. 1. t. 3.',
      ])
      expect(pausalniObrt.koeficijentBezPoSd.source.article).toBe('čl. 70. st. 3.')
    })

    it('закінчується рівно на порозі паушального оподаткування', () => {
      // Таблиця обривається там, де закон забирає сам режим. Якби вона тяглася
      // далі або обривалася раніше, у порозі й таблиці була б діра.
      expect(razredi.at(-1)?.gornjaGranica.toFixed(2)).toBe(
        pausalniObrt.pragPrimitka.value.toFixed(2),
      )
    })
  })

  describe('ставки', () => {
    it('MO разом дає 20%', () => {
      expect(
        doprinosi.stopaMoPrviStup.value.plus(doprinosi.stopaMoDrugiStup.value).toFixed(2),
      ).toBe('0.20')
    })

    it('MO і ZO разом дають 36,5%', () => {
      const ukupno = doprinosi.stopaMoPrviStup.value
        .plus(doprinosi.stopaMoDrugiStup.value)
        .plus(doprinosi.stopaZo.value)

      expect(ukupno.toFixed(3)).toBe('0.365')
    })
  })

  describe('шари даних', () => {
    it('prosječna plaća не зашита в ruleset', () => {
      // ADR-0001: правила і припущення — окремі шари. Найдешевший спосіб це
      // зламати — покласти 2 166 € у ruleset «щоб було під рукою».
      const serijalizirano = JSON.stringify(ruleset2027)

      // Спершу доводимо, що пошук взагалі щось бачить: якби Decimal перестав
      // серіалізуватися в рядок із цифрами, «немає 2166» стало б правдою з
      // хибної причини, і тест мовчки перетворився б на декорацію.
      expect(serijalizirano).toContain('11300')
      expect(serijalizirano).not.toContain('2166')
    })

    it('osnovica з двох шарів дає суми, які виходять із prosječna plaća 2 166 €', () => {
      // Числа ми не зберігаємо — вони мають вийти самі, з prosječna plaća
      // (NN 136/26) та koeficijent кожного розряду (ZoD čl. 70. st. 1.).
      // 2166 × 0,40 = 866,40; × 0,45 = 974,70; × 0,50 = 1 083,00.
      const osnovica = (koeficijent: Decimal) =>
        pretpostavke2027.prosjecnaPlaca.value.times(koeficijent).toFixed(2)

      expect(osnovica(razredi[0]?.koeficijent.value ?? new Decimal(0))).toBe('866.40')
      expect(osnovica(razredi[5]?.koeficijent.value ?? new Decimal(0))).toBe('974.70')
      expect(osnovica(razredi[6]?.koeficijent.value ?? new Decimal(0))).toBe('1083.00')
      expect(osnovica(pausalniObrt.koeficijentBezPoSd.value)).toBe('866.40')
    })

    it('середня за повний попередній рік — остання опублікована, 2 016 € за 2025', () => {
      // Лише для порога EU plava karta (Zakon o strancima čl. 126. st. 7. t. 4.,
      // коефіцієнт 1,5): 2016 × 1,5 = 3 024,00.
      const { prosjecnaPlacaPrethodneGodine } = pretpostavke2027

      expect(prosjecnaPlacaPrethodneGodine?.value.toFixed(2)).toBe('2016.00')
      expect(prosjecnaPlacaPrethodneGodine?.value.times('1.5').toFixed(2)).toBe('3024.00')
      expect(prosjecnaPlacaPrethodneGodine?.source).toMatchObject({
        status: 'published',
        period: expect.stringContaining('2025'),
      })
    })

    it('prosječna plaća має джерело статистики, а не правове', () => {
      const { source } = pretpostavke2027.prosjecnaPlaca

      // Одним `toMatchObject`, бо `source` — об'єднання: вбита руками величина
      // джерела не має взагалі, і полів `publisher`/`period` у ній немає.
      expect(source).toMatchObject({
        publisher: 'Državni zavod za statistiku',
        status: 'published',
        period: expect.stringContaining('2026'),
      })
    })
  })

  describe('джерела', () => {
    it.each(pravniBrojevi)('%s веде до статті чинного акта', (_naziv, { source }) => {
      expect(source.article).toMatch(/^čl\. \d/)
      expect(source.gazette).toMatch(/^NN \d/)
      expect(source.url).toMatch(/^https:\/\//)
      expect(source.status).toBe('in-force')
      expect(Number.isNaN(Date.parse(source.checkedOn))).toBe(false)
    })

    it('юридичне число без джерела не компілюється', () => {
      // Перевіркою є сама директива: якщо `Sourced` колись ослабне і голе
      // число почне підходити, tsc повідомить про невикористану директиву
      // й білд впаде. ADR-0002 тримається саме на цьому.
      const bezIzvora: Ruleset = {
        ...ruleset2027,
        pausalniObrt: {
          ...pausalniObrt,
          // @ts-expect-error — ставка без посилання на акт не є Sourced<Decimal>.
          stopaPoreza: new Decimal('0.12'),
        },
      }

      expect(bezIzvora.godina).toBe(2027)
    })
  })
})
