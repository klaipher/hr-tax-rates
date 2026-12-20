import { komorskiDoprinos, type LegalReference, pretpostavke2027, ruleset2027 } from '@hr-tax/data'
import Decimal from 'decimal.js'
import { describe, expect, it } from 'vitest'
import type { Money } from './money.ts'
import { eur, toCentString } from './money.ts'
import {
  brojMjeseciDjelatnosti,
  izracunajPausalniObrtZaRazdoblje,
  jePunoRazdoblje,
  type Mjesec,
  type PocetakDjelatnosti,
  type PravilaNepuneGodine,
  razdobljeZa,
  razmjernoRazdoblju,
} from './nepuna-godina.ts'
import { izracunajPausalniObrt } from './pausalni-obrt.ts'
import type { Izracun, Podloga, RazlogNedostupnosti } from './types.ts'
import { jediniPorez } from './types.ts'

/**
 * Місячна `osnovica` там, де закон її має. У діяльності поряд із наймом її
 * немає — тест, який туди зазирає, помиляється в припущенні, тож падає.
 */
const mjesecnaOsnovicaIliPad = (doprinosi: {
  readonly mjesecnaOsnovica: Money<'EUR'> | undefined
}): Money<'EUR'> => {
  const { mjesecnaOsnovica } = doprinosi
  if (mjesecnaOsnovica === undefined) throw new Error('Цей режим не має місячної osnovica')
  return mjesecnaOsnovica
}

const podloga2027: Podloga = { ruleset: ruleset2027, pretpostavke: pretpostavke2027 }

/**
 * Норми неповного року приходять у рушій ззовні, як і решта правил (ADR-0001).
 * Тест підставляє власний акт навмисно: він перевіряє, що число на виході веде
 * саме до тієї статті, яку рушієві дали, а не до тієї, яку він міг би знати
 * напам'ять. За справжні номери статей відповідає тест правил у `@hr-tax/data`.
 */
const PROPIS_IZ_TESTA = {
  jurisdiction: 'HR',
  act: 'Propis iz testa',
  gazette: 'NN 1/26',
  url: 'https://primjer.test/propis',
  status: 'in-force',
  checkedOn: '2026-08-04',
} as const satisfies Omit<LegalReference, 'article'>

const pravilaIzTesta: PravilaNepuneGodine = {
  mjeseciUPunomRazdoblju: {
    value: 12,
    source: { ...PROPIS_IZ_TESTA, article: 'čl. 1. st. 1.' },
  },
  brojanjeMjeseci: { ...PROPIS_IZ_TESTA, article: 'čl. 1. st. 2.' },
}

const CLANAK_RAZMJERNOSTI = pravilaIzTesta.mjeseciUPunomRazdoblju.source.article

const PUNIH_MJESECI = 12

const SVI_MJESECI: readonly Mjesec[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

const razdoblje = (pocetak: PocetakDjelatnosti) => razdobljeZa(pravilaIzTesta, pocetak)

const mjeseci = (pocetak: PocetakDjelatnosti): number => razdoblje(pocetak).brojMjeseci

const ishodZa = (primitak: string, pocetak: PocetakDjelatnosti, podloga: Podloga = podloga2027) =>
  izracunajPausalniObrtZaRazdoblje(eur(primitak), razdoblje(pocetak), podloga)

/** Розрахунок за неповний період або виняток, якщо режим недоступний. */
const pausal = (
  primitak: string,
  pocetak: PocetakDjelatnosti,
  podloga: Podloga = podloga2027,
): Izracun => {
  const ishod = ishodZa(primitak, pocetak, podloga)
  if (ishod.status !== 'izracunato') {
    throw new Error(`Паушал недоступний за primitak ${primitak}: ${ishod.razlog.kod}`)
  }
  return ishod.izracun
}

const razlogNedostupnosti = (
  primitak: string,
  pocetak: PocetakDjelatnosti,
): RazlogNedostupnosti => {
  const ishod = ishodZa(primitak, pocetak)
  if (ishod.status !== 'nedostupno')
    throw new Error(`Паушал за ${primitak} несподівано порахований`)
  return ishod.razlog
}

/** Порядковий номер розряду або `undefined`, якщо режим недоступний. */
const razredZa = (primitak: string, pocetak: PocetakDjelatnosti): number | undefined => {
  const ishod = ishodZa(primitak, pocetak)
  return ishod.status === 'izracunato' ? ishod.izracun.razred?.redniBroj : undefined
}

/** Те саме за повний рік — річним розрахунком, якого цей модуль не чіпає. */
const godisnjiRazredZa = (godisnjiPrimitak: Decimal): number | undefined => {
  const ishod = izracunajPausalniObrt(eur(godisnjiPrimitak), podloga2027)
  return ishod.status === 'izracunato' ? ishod.izracun.razred?.redniBroj : undefined
}

/** Сітка `primitak`, що навмисно стоїть на межах розрядів і поруч із ними. */
const PRIMITCI = [
  '0',
  '1',
  '900',
  '1000',
  '5650',
  '5650.01',
  '6591.66',
  '6591.67',
  '8291.66',
  '8291.67',
  '11300',
  '11300.01',
  '12000',
  '19900',
  '19900.01',
  '25000',
  '30600',
  '40000',
  '50000',
  '59999.99',
  '60000',
  '60000.01',
] as const

describe('неповний податковий період', () => {
  describe('broj mjeseci obavljanja djelatnosti', () => {
    it('обрт, відкритий першого січня, дає повні дванадцять місяців', () => {
      expect(mjeseci({ mjesec: 1 })).toBe(12)
    })

    it('обрт, відкритий першого серпня, дає п’ять місяців', () => {
      expect(mjeseci({ mjesec: 8 })).toBe(5)
    })

    it('обрт, відкритий першого грудня, дає один місяць', () => {
      expect(mjeseci({ mjesec: 12 })).toBe(1)
    })

    it('перший неповний місяць не рахується взагалі', () => {
      // Норма рахує кожен **повний** календарний місяць діяльності. Обрт,
      // відкритий усередині серпня, серпня не має — його період починається
      // з вересня, тож місяців чотири, а не п’ять.
      expect(mjeseci({ mjesec: 8, dan: 'tijekom-mjeseca' })).toBe(4)
      expect(mjeseci({ mjesec: 1, dan: 'tijekom-mjeseca' })).toBe(11)
    })

    it('останній місяць рахується попри кількість днів у ньому', () => {
      // Інакше обрт, відкритий усередині грудня, мав би нуль місяців — і
      // ділення на нуль замість розрахунку.
      expect(mjeseci({ mjesec: 12, dan: 'tijekom-mjeseca' })).toBe(1)
    })

    it.each(SVI_MJESECI)('місяць %i дає період від одного до дванадцяти місяців', (mjesec) => {
      for (const dan of ['prvi-dan-mjeseca', 'tijekom-mjeseca'] as const) {
        const brojMjeseci = mjeseci({ mjesec, dan })

        expect(brojMjeseci).toBeGreaterThanOrEqual(1)
        expect(brojMjeseci).toBeLessThanOrEqual(PUNIH_MJESECI)
      }
    })

    it('місяць поза календарем не компілюється', () => {
      // @ts-expect-error — тринадцятого місяця немає, і тип цього не дозволяє.
      expect(() => razdoblje({ mjesec: 13 })).not.toThrow()
    })

    it('без місяця відкриття період — повний рік', () => {
      // Неповний рік лишається окремим випадком, який називають явно: обрт,
      // відкритий раніше, працює всі дванадцять місяців.
      expect(razdobljeZa(pravilaIzTesta).brojMjeseci).toBe(PUNIH_MJESECI)
      expect(jePunoRazdoblje(razdobljeZa(pravilaIzTesta))).toBe(true)
      expect(jePunoRazdoblje(razdoblje({ mjesec: 8 }))).toBe(false)
    })

    it('період за замовчуванням рахує так само, як відкриття в січні', () => {
      expect(
        izracunajPausalniObrtZaRazdoblje(eur('12000'), razdobljeZa(pravilaIzTesta), podloga2027),
      ).toEqual(ishodZa('12000', { mjesec: 1 }))
    })

    it('веде саму кількість місяців до статті, за якою її пораховано', () => {
      // Що місяців п’ять, а не чотири — висновок норми, а не календаря: на
      // ньому стоїть увесь розрахунок, тож і він мусить вести до статті.
      const brojMjeseci = brojMjeseciDjelatnosti(razdoblje({ mjesec: 8 }))

      expect(brojMjeseci.value).toBe(5)
      expect(brojMjeseci.source.article).toBe(pravilaIzTesta.brojanjeMjeseci.article)
      // Норма підрахунку місяців — не та сама, що норма розмірності.
      expect(brojMjeseci.source.article).not.toBe(CLANAK_RAZMJERNOSTI)
    })
  })

  describe('межі розрядів масштабуються', () => {
    it('той самий primitak потрапляє у вищий razred, коли рік неповний', () => {
      // 12 000 € за повний рік — другий розряд зі стелею 15 300 €. Ті самі
      // 12 000 € за п’ять місяців дають середній місячний 2 400 €, тобто
      // річний 28 800 €, — це вже четвертий розряд, бо його стеля за п’ять
      // місяців становить 12 750 €.
      expect(razredZa('12000', { mjesec: 1 })).toBe(2)
      expect(razredZa('12000', { mjesec: 8 })).toBe(4)
    })

    it('зсув розряду видно і в грудні, де період найкоротший', () => {
      expect(razredZa('1000', { mjesec: 1 })).toBe(1)
      expect(razredZa('1000', { mjesec: 12 })).toBe(2)
    })

    it('масштабована межа стоїть там, де її ставить розмірність', () => {
      // Розряд 1 за півроку: 11 300 € × 6/12 = 5 650,00 €.
      expect(toCentString(pausal('5650', { mjesec: 7 }).razred?.gornjaGranica ?? eur(0))).toBe(
        '5650.00',
      )
      expect(razredZa('5650', { mjesec: 7 })).toBe(1)
      expect(razredZa('5650.01', { mjesec: 7 })).toBe(2)
    })

    it('розряд неповного року рухає сам податок, а не лише ділить річний', () => {
      // Якби межі не масштабувалися, платник лишився б у другому розряді і
      // податок за п’ять місяців був би 2 295 € × 5/12 × 12% = 114,75 €.
      // Масштабування переносить його в четвертий: 4 590 € × 5/12 × 12%.
      expect(toCentString(pausal('12000', { mjesec: 8 }).ukupanPorez)).toBe('229.50')
      expect(toCentString(jediniPorez(pausal('12000', { mjesec: 8 })).poreznaOsnovica)).toBe(
        '1912.50',
      )
    })

    it.each(SVI_MJESECI)(
      'розряд за масштабованою межею збігається з розрядом за річним primitak акта (місяць %i)',
      (mjesec) => {
        // Акт формулює правило навпаки: бере середній місячний primitak і
        // множить його на 12, щоб дістати річний, за яким шукає розряд.
        // Масштабування межі — те саме порівняння, і ця рівність його доводить.
        const brojMjeseci = mjeseci({ mjesec })

        for (const primitak of PRIMITCI) {
          const godisnji = new Decimal(primitak).div(brojMjeseci).times(PUNIH_MJESECI)

          expect([primitak, razredZa(primitak, { mjesec })]).toEqual([
            primitak,
            godisnjiRazredZa(godisnji),
          ])
        }
      },
    )

    it('веде масштабовану межу до статті про розмірність, а не до таблиці розрядів', () => {
      // Число 12 750 € у таблиці акта не надруковане — його дала розмірність.
      // Посилання на таблицю тут збрехало б про походження числа (ADR-0002).
      expect(pausal('12000', { mjesec: 8 }).razred?.izvor.article).toBe(CLANAK_RAZMJERNOSTI)
    })

    it('за повний рік межа лишається статтею з таблицею розрядів', () => {
      expect(pausal('12000', { mjesec: 1 }).razred?.izvor.article).toBe(
        ruleset2027.pausalniObrt.razredi.source.article,
      )
    })
  })

  describe('податок і doprinosi за фактичний період', () => {
    it('рахує doprinosi за місяцями діяльності, а не за роком', () => {
      // osnovica 0,4 × 2 166 = 866,40 € × 5 місяців = 4 332,00 €.
      // MO I 15 % = 649,80; MO II 5 % = 216,60; ZO 16,5 % = 714,78.
      const { moPrviStup, moDrugiStup, zo, ukupnoGodisnje } = pausal('12000', {
        mjesec: 8,
      }).doprinosi

      expect(toCentString(moPrviStup.godisnjiIznos)).toBe('649.80')
      expect(toCentString(moDrugiStup.godisnjiIznos)).toBe('216.60')
      expect(toCentString(zo.godisnjiIznos)).toBe('714.78')
      expect(toCentString(ukupnoGodisnje)).toBe('1581.18')
    })

    it('у рік відкриття koeficijent 0,4 для кожного розряду, а не розрядний', () => {
      // ZoD čl. 70. st. 3.: розряд для внесків закон бере з торішнього звіту,
      // якого в нового обрту немає. Тож навіть у сьомому розряді внески стоять
      // на 0,4 × 2 166 = 866,40 €, тоді як річний розрахунок бере там 0,5 ×
      // 2 166 = 1 083,00 €.
      const zaRikVidkritja = pausal('55000', { mjesec: 1 })
      const zaPovniRik = izracunajPausalniObrt(eur('55000'), podloga2027)
      if (zaPovniRik.status !== 'izracunato') throw new Error('Річний розряд мав би порахуватися')

      expect(zaRikVidkritja.razred?.redniBroj).toBe(7)
      expect(toCentString(mjesecnaOsnovicaIliPad(zaRikVidkritja.doprinosi))).toBe('866.40')
      // 866,40 × 12 × 36,5 % = 3 794,832.
      expect(toCentString(zaRikVidkritja.doprinosi.ukupnoGodisnje)).toBe('3794.83')
      expect(toCentString(mjesecnaOsnovicaIliPad(zaPovniRik.izracun.doprinosi))).toBe('1083.00')
    })

    it('не чіпає місячну osnovica: ділиться кількість місяців, а не база', () => {
      // Розмірність скорочує період, а не базу нарахування. Порахована на
      // місяць osnovica мусить лишитися тією самою, що й за повний рік, —
      // інакше картка показувала б вигадану місячну суму.
      expect(toCentString(mjesecnaOsnovicaIliPad(pausal('12000', { mjesec: 8 }).doprinosi))).toBe(
        '866.40',
      )
      expect(toCentString(mjesecnaOsnovicaIliPad(pausal('900', { mjesec: 12 }).doprinosi))).toBe(
        '866.40',
      )
    })

    it('у рік відкриття komorski doprinos так само не ділиться на місяці', () => {
      // Звільнення нового обрту на перші два роки скасоване: внесок бере
      // кожен `obrt`, і в рік відкриття теж. Поза цим модулем він ділиться не
      // на місяці, а на 365 днів (čl. 9. Odluke), тож `razmjernoRazdoblju` до
      // нього не прикладається. 1,5 % × 600 € × 12 = 108,00 € на рік.
      const davanje = komorskiDoprinos()
      if (davanje.kind !== 'due') throw new Error('Внесок до палати мав би нараховуватися')

      expect(toCentString(eur(davanje.godisnjiIznos))).toBe('108.00')
    })

    it('лишає людині primitak без податку і без внесків за той самий період', () => {
      // 12 000,00 − 229,50 − 1 581,18.
      expect(toCentString(pausal('12000', { mjesec: 8 }).netoZaOsobu)).toBe('10189.32')
    })

    it('рахує ефективну ставку від платежів того самого періоду', () => {
      // (229,50 + 1 581,18) / 12 000 = 1 810,68 / 12 000.
      expect(pausal('12000', { mjesec: 8 }).efektivnaStopa?.toFixed(8)).toBe('0.15089000')
    })

    it('зводить будь-яку річну суму до фактичного періоду', () => {
      // Тим самим множником рахуються обов’язкові платежі поза податками
      // та внесками, які закон установлює на повний рік.
      expect(toCentString(razmjernoRazdoblju(eur('1200'), razdoblje({ mjesec: 8 })))).toBe('500.00')
      expect(toCentString(razmjernoRazdoblju(eur('1200'), razdoblje({ mjesec: 12 })))).toBe(
        '100.00',
      )
      expect(toCentString(razmjernoRazdoblju(eur('1200'), razdobljeZa(pravilaIzTesta)))).toBe(
        '1200.00',
      )
    })
  })

  describe('відкриття в січні', () => {
    const PRIMITCI_DO_40K = PRIMITCI.filter((primitak) => Number(primitak) <= 40_000)
    const PRIMITCI_PONAD_40K = PRIMITCI.filter(
      (primitak) => Number(primitak) > 40_000 && Number(primitak) <= 60_000,
    )

    it.each(PRIMITCI_DO_40K)(
      'primitak %s дає той самий результат, що й річний розрахунок, до останнього поля',
      (primitak) => {
        // Січень — це і є повний рік. Рівність перевіряється глибоко, а не за
        // однією сумою: розійтися можуть і ставка, і джерело, і ефективна
        // ставка, і кожна складова doprinosi. До 40 000 € koeficijent 0,4 у
        // обох розрахунках, тож рівність повна.
        expect(ishodZa(primitak, { mjesec: 1 })).toEqual(
          izracunajPausalniObrt(eur(primitak), podloga2027),
        )
      },
    )

    it.each(PRIMITCI_PONAD_40K)(
      'primitak %s збігається з річним розрахунком у розряді й податку, але не у внесках',
      (primitak) => {
        // Понад 40 000 € річний розрахунок бере розрядний koeficijent
        // (0,45 / 0,5), а рік відкриття — завжди 0,4 (ZoD čl. 70. st. 3.).
        // Розряд і податок ті самі, відрізняються лише внески.
        const vidkritje = pausal(primitak, { mjesec: 1 })
        const godisnji = izracunajPausalniObrt(eur(primitak), podloga2027)
        if (godisnji.status !== 'izracunato') throw new Error('Річний розряд мав би порахуватися')

        expect(vidkritje.razred?.redniBroj).toBe(godisnji.izracun.razred?.redniBroj)
        expect(toCentString(vidkritje.ukupanPorez)).toBe(toCentString(godisnji.izracun.ukupanPorez))
        // 866,40 × 12 × 36,5 % = 3 794,832.
        expect(toCentString(vidkritje.doprinosi.ukupnoGodisnje)).toBe('3794.83')
        expect(
          vidkritje.doprinosi.ukupnoGodisnje.amount.lt(
            godisnji.izracun.doprinosi.ukupnoGodisnje.amount,
          ),
        ).toBe(true)
      },
    )

    it('однаково відмовляє рахувати на суперечливому наборі правил', () => {
      const bezVrhaTablice: Podloga = {
        ruleset: {
          ...ruleset2027,
          pausalniObrt: {
            ...ruleset2027.pausalniObrt,
            razredi: {
              ...ruleset2027.pausalniObrt.razredi,
              value: ruleset2027.pausalniObrt.razredi.value.slice(0, -1),
            },
          },
        },
        pretpostavke: pretpostavke2027,
      }

      expect(ishodZa('55000', { mjesec: 1 }, bezVrhaTablice)).toEqual(
        izracunajPausalniObrt(eur('55000'), bezVrhaTablice),
      )
    })
  })

  describe('відкриття в грудні', () => {
    it('рахує один місяць податку і один місяць внесків', () => {
      const izracun = pausal('900', { mjesec: 12 })
      const { doprinosi, netoZaOsobu } = izracun
      const porez = jediniPorez(izracun)

      // 1 695 € × 1/12 = 141,25 € × 12%.
      expect(toCentString(porez.poreznaOsnovica)).toBe('141.25')
      expect(toCentString(porez.godisnjiIznos)).toBe('16.95')
      // 866,40 € × 36,5% × 1 місяць = 316,236.
      expect(toCentString(doprinosi.ukupnoGodisnje)).toBe('316.24')
      // 900,00 − 16,95 − 316,236 = 566,814.
      expect(toCentString(netoZaOsobu)).toBe('566.81')
    })

    it('дає рівно дванадцяту частину річного платежу за тим самим розрядом', () => {
      const godisnji = izracunajPausalniObrt(eur('11300'), podloga2027)
      if (godisnji.status !== 'izracunato') throw new Error('Річний розряд мав би порахуватися')

      // 900 € за грудень і 11 300 € за рік — обидва в першому розряді, тож
      // грудневий податок мусить бути рівно дванадцятою частиною річного.
      expect(toCentString(pausal('900', { mjesec: 12 }).ukupanPorez)).toBe(
        toCentString(eur(godisnji.izracun.ukupanPorez.amount.div(PUNIH_MJESECI))),
      )
    })
  })

  describe('недоступність', () => {
    it('понад поріг паушалу відмовляє тим самим поясненням, що й річний розрахунок', () => {
      // Поріг міряється за календарний рік, а не за періодом діяльності, тож
      // і пояснення тут те саме — переписувати його наново означало б дати
      // двом текстам розійтися.
      expect(ishodZa('60000.01', { mjesec: 8 })).toEqual(
        izracunajPausalniObrt(eur('60000.01'), podloga2027),
      )
    })

    it('річний primitak поза таблицею розрядів пояснює саме розмірність', () => {
      // 30 000 € за п’ять місяців — це 72 000 € річних, і такого розряду
      // таблиця не має. Мовчки взяти верхній розряд означало б занизити
      // податок, не сказавши про це.
      const razlog = razlogNedostupnosti('30000', { mjesec: 8 })
      if (razlog.kod !== 'svedeni-primitak-izvan-tablice') {
        throw new Error(`Очікувалася розмірність, а причина — ${razlog.kod}`)
      }

      // Числа лишаються числами, а не тонуть у реченні: інтерфейс складе з
      // них власну фразу будь-якою локаллю, а стаття лишається клікабельною.
      expect(toCentString(razlog.svedeniPrimitak)).toBe('72000.00')
      expect(toCentString(razlog.primitak)).toBe('30000.00')
      expect(razlog.brojMjeseci).toBe(5)
      expect(razlog.izvor.article).toBe(CLANAK_RAZMJERNOSTI)
    })
  })

  describe('чистота', () => {
    it('на однакових входах дає однаковий результат і нічого не запам’ятовує', () => {
      expect(ishodZa('12000', { mjesec: 8 })).toEqual(ishodZa('12000', { mjesec: 8 }))
    })

    it('не питає в системи, який сьогодні місяць: період приходить входом', () => {
      // Той самий вхід за будь-якого стану годинника дає той самий розряд.
      // Якби модуль брав «зараз» із `new Date()`, ця рівність трималася б
      // лише в межах одного місяця.
      expect(razredZa('12000', { mjesec: 8 })).not.toBe(razredZa('12000', { mjesec: 12 }))
      expect(razredZa('12000', { mjesec: 8 })).toBe(4)
    })
  })
})
