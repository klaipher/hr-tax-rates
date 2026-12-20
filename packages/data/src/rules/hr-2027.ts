import Decimal from 'decimal.js'
import { ZAKON_O_DOPRINOSIMA, ZAKON_O_POREZU_NA_DOHODAK } from '../legal.ts'
import { type Sourced, sourced } from '../sourced.ts'
import { ZAKON_O_PDV } from './akti.ts'
import type { Pretpostavke, Razred, Ruleset } from './types.ts'

const CHECKED_ON = '2026-12-20' as const

/**
 * Стаття, що друкує таблицю розрядів разом із поясненням, звідки береться
 * `paušalni dohodak`: різниця між `gornja granica razreda` і визнаними
 * видатками розряду. Тому і таблиця, і частка видатків мають одне джерело.
 *
 * З 2027 року таблиця живе в самому законі (`čl. 82.a`, доданий NN 142/26), а
 * не в pravilniku: pravilnik ще має бути з ним узгоджений, але цитувати його
 * означало б цитувати акт, якому закон уже не залишив цього числа.
 */
const RAZREDI_I_IZDATAK = {
  ...ZAKON_O_POREZU_NA_DOHODAK,
  article: 'čl. 82.a st. 1.',
  checkedOn: CHECKED_ON,
} as const

/**
 * `koeficijent` розряду — `čl. 70. st. 1.` `Zakona o doprinosima` у редакції
 * NN 142/26. Закон в'яже його не з розрядом податку, а з річним `primitak`
 * попереднього року з PO-SD; межі ті самі, тож у стійкому стані — коли
 * `primitak` рік до року однаковий — коефіцієнт і є коефіцієнтом розряду.
 */
const koeficijent = (vrijednost: string, tocka: 1 | 2 | 3): Sourced<Decimal> =>
  sourced(new Decimal(vrijednost), {
    ...ZAKON_O_DOPRINOSIMA,
    article: `čl. 70. st. 1. t. ${tocka}.`,
    checkedOn: CHECKED_ON,
  })

const izdatak = (vrijednost: string): Sourced<Decimal> =>
  sourced(new Decimal(vrijednost), RAZREDI_I_IZDATAK)

/**
 * Таблиця розрядів паушального обрту на 2027 рік.
 *
 * `godisnjiPausalniDohodak` переписаний з акта, а не порахований: акт друкує
 * його явно для кожного розряду. Що він таки дорівнює `gornja granica razreda`
 * без визнаних видатків — перевіряє тест, і саме тому обидва числа
 * зберігаються поруч.
 *
 * Нижче 40 000 € не змінилося нічого: 85 % видатків і `koeficijent` 0,4.
 * Над 40 000 € видатки падають до 70 % і 55 %, а `koeficijent` росте до 0,45
 * і 0,5 — податок шостого розряду зростає вдвічі з лишком, сьомого — втричі.
 */
const razredi: readonly Razred[] = [
  {
    redniBroj: 1,
    gornjaGranica: new Decimal('11300'),
    godisnjiPausalniDohodak: new Decimal('1695'),
    priznatiIzdatak: izdatak('0.85'),
    koeficijent: koeficijent('0.4', 1),
  },
  {
    redniBroj: 2,
    gornjaGranica: new Decimal('15300'),
    godisnjiPausalniDohodak: new Decimal('2295'),
    priznatiIzdatak: izdatak('0.85'),
    koeficijent: koeficijent('0.4', 1),
  },
  {
    redniBroj: 3,
    gornjaGranica: new Decimal('19900'),
    godisnjiPausalniDohodak: new Decimal('2985'),
    priznatiIzdatak: izdatak('0.85'),
    koeficijent: koeficijent('0.4', 1),
  },
  {
    redniBroj: 4,
    gornjaGranica: new Decimal('30600'),
    godisnjiPausalniDohodak: new Decimal('4590'),
    priznatiIzdatak: izdatak('0.85'),
    koeficijent: koeficijent('0.4', 1),
  },
  {
    redniBroj: 5,
    gornjaGranica: new Decimal('40000'),
    godisnjiPausalniDohodak: new Decimal('6000'),
    priznatiIzdatak: izdatak('0.85'),
    koeficijent: koeficijent('0.4', 1),
  },
  {
    redniBroj: 6,
    gornjaGranica: new Decimal('50000'),
    godisnjiPausalniDohodak: new Decimal('15000'),
    priznatiIzdatak: izdatak('0.7'),
    koeficijent: koeficijent('0.45', 2),
  },
  {
    redniBroj: 7,
    gornjaGranica: new Decimal('60000'),
    godisnjiPausalniDohodak: new Decimal('27000'),
    priznatiIzdatak: izdatak('0.55'),
    koeficijent: koeficijent('0.5', 3),
  },
]

/** Чинні правила на 2027 рік. */
export const ruleset2027: Ruleset = {
  godina: 2027,
  pausalniObrt: {
    razredi: sourced(razredi, RAZREDI_I_IZDATAK),
    // Ставка живе в тому самому новому `čl. 82.a`, тільки в іншому пункті.
    // Старий `čl. 82. st. 6.`, на який посилалися досі, NN 142/26 переписав:
    // тепер там строк звіту PO-SD, а не ставка.
    stopaPoreza: sourced(new Decimal('0.12'), {
      ...ZAKON_O_POREZU_NA_DOHODAK,
      article: 'čl. 82.a st. 4.',
      checkedOn: CHECKED_ON,
    }),
    // Обрт, у якого за попередній рік PO-SD немає — щойно відкритий, — платить
    // з 0,40 незалежно від того, скільки заробить (`čl. 70. st. 3.`).
    koeficijentBezPoSd: sourced(new Decimal('0.4'), {
      ...ZAKON_O_DOPRINOSIMA,
      article: 'čl. 70. st. 3.',
      checkedOn: CHECKED_ON,
    }),
    // Закон про porez na dohodak (čl. 82. st. 1.) робить паушал доступним
    // тому, хто не переступив поріг обов'язкового входу в систему PDV, але
    // самого числа не називає. Число — у законі про PDV.
    pragPrimitka: sourced(new Decimal('60000'), {
      ...ZAKON_O_PDV,
      article: 'čl. 90. st. 1.',
      checkedOn: CHECKED_ON,
    }),
  },
  doprinosi: {
    stopaMoPrviStup: sourced(new Decimal('0.15'), {
      ...ZAKON_O_DOPRINOSIMA,
      article: 'čl. 13. st. 1. t. 1.2.',
      checkedOn: CHECKED_ON,
    }),
    stopaMoDrugiStup: sourced(new Decimal('0.05'), {
      ...ZAKON_O_DOPRINOSIMA,
      article: 'čl. 17. st. 1. t. 1.',
      checkedOn: CHECKED_ON,
    }),
    stopaZo: sourced(new Decimal('0.165'), {
      ...ZAKON_O_DOPRINOSIMA,
      article: 'čl. 14. st. 1. t. 1.',
      checkedOn: CHECKED_ON,
    }),
  },
}

/**
 * Припущення на 2027 рік.
 *
 * `prosječna plaća` тут, а не в `ruleset`, хоча закон і будує на ній
 * `osnovica`: закон її не встановлює, а лише посилається на публікацію
 * статистики (ADR-0001).
 */
export const pretpostavke2027: Pretpostavke = {
  prosjecnaPlaca: {
    value: new Decimal('2166.00'),
    source: {
      publisher: 'Državni zavod za statistiku',
      period: 'siječanj – kolovoz 2026.',
      publication: 'NN 136/26',
      url: 'https://narodne-novine.nn.hr/clanci/sluzbeni/full/2026_11_136_1684.html',
      status: 'published',
      checkedOn: CHECKED_ON,
    },
  },
  // Середню за весь 2026 рік DZS опублікує лише навесні 2027-го. До того
  // остання опублікована річна — за 2025 рік, і саме її показуємо, з її
  // власним періодом: людина бачить, за який рік число, а не вгадує.
  prosjecnaPlacaPrethodneGodine: {
    value: new Decimal('2016.00'),
    source: {
      publisher: 'Državni zavod za statistiku',
      period: 'siječanj – prosinac 2025.',
      publication: 'NN 21/26',
      url: 'https://narodne-novine.nn.hr/clanci/sluzbeni/full/2026_03_21_239.html',
      status: 'published',
      checkedOn: CHECKED_ON,
    },
  },
}
