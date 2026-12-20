import type Decimal from 'decimal.js'
import { ODLUKA_O_KOMORSKOM_DOPRINOSU, ZAKON_O_POREZU_NA_DOHODAK } from '../legal.ts'
import { type Sourced, sourced } from '../sourced.ts'
import { type ActReference, type LevyResult, levyDue, naCente, postotakOd } from './levy.ts'

/**
 * `komorski doprinos` (внесок до обртницької палати / chamber levy).
 *
 * Єдиний із трьох платежів цього модуля, що universalний: його платить кожен
 * `obrt` незалежно від `režim`, бо база — не `primitak` і не `razred`, а
 * `osnovni osobni odbitak`. Саме тому калькулятори HOK, які рахують від
 * доходу, його не бачать (див. реєстр розбіжностей, `komorski-doprinos-omitted`).
 */

const CHECKED_ON = '2026-12-20' as const

/**
 * `Zakon o obrtu` — підстава, за якою Skupština HOK узагалі має право
 * встановлювати внесок, і місце, де записана його законна стеля.
 *
 * Константа живе тут, а не в `legal.ts`: спільний файл посилань належить
 * іншому тікету, і додавати туди запис поза своїми межами не можна.
 */
const ZAKON_O_OBRTU = {
  jurisdiction: 'HR',
  act: 'Zakon o obrtu',
  gazette: 'NN 143/13, 127/19, 41/20, 114/26',
  url: 'https://www.zakon.hr/z/297/zakon-o-obrtu',
  status: 'in-force',
} as const satisfies ActReference

/**
 * Законна стеля місячного внеску: `Skupština` HOK не може встановити більше.
 * Не ставка — саме межа, у якій ставку ухвалює Odluka.
 *
 * @internal Сторож цілісності даних: тест звіряє чинну ставку з цією межею.
 * На екран число не йде — там стоїть сама ставка, а не її стеля.
 */
export const GORNJA_GRANICA_KOMORSKOG_DOPRINOSA: Sourced<string> = sourced('1.5', {
  ...ZAKON_O_OBRTU,
  article: 'čl. 81. st. 2. podst. 7.',
  checkedOn: CHECKED_ON,
})

export interface KomorskiDoprinosPravila {
  /** Місячна ставка у відсотках `osnovni osobni odbitak`. */
  readonly mjesecnaStopa: Sourced<string>
  /** `osnovni osobni odbitak` (основний особистий відрахунок) у євро на місяць. */
  readonly osnovniOsobniOdbitak: Sourced<string>
}

/** Скільки місяців у році — множник між місячним внеском і річним. */
const MJESECI = 12

/** Тромісячне зобов'язання: внесок нараховують і сплачують поквартально. */
const MJESECI_U_TROMJESECJU = 3

/**
 * `osnovni osobni odbitak` — 600,00 € на місяць, чинний від 1 січня 2025 і
 * незмінний на 2027.
 *
 * Ця ж величина потрібна розрахунку `porez na dohodak`, який належить іншому
 * тікету. Під час злиття гілок вона має лишитися в одному місці — тут вона
 * стоїть тому, що без неї `komorski doprinos` не рахується взагалі.
 */
const OSNOVNI_OSOBNI_ODBITAK: Sourced<string> = sourced('600.00', {
  ...ZAKON_O_POREZU_NA_DOHODAK,
  article: 'čl. 14. st. 1.',
  checkedOn: CHECKED_ON,
})

/**
 * Чинні правила: 1,5 % `osnovni osobni odbitak` на місяць, тобто 9,00 € на
 * місяць і 108,00 € на рік за `osobni odbitak` 600 €.
 *
 * З 2027 року ставка збігається зі стелею закону: `Zakon o obrtu` знизив
 * межу з 2 % до 1,5 % (NN 114/26), і `Skupština` HOK того ж тижня опустила
 * саму ставку з 1,9 % до 1,5 % (NN 147/26). Тією ж ухвалою з Odluke
 * викреслено `čl. 15.` — дворічне звільнення новоствореного обрту, — тож
 * внесок тепер платить кожен обрт від першого дня.
 */
export const KOMORSKI_DOPRINOS_U_SNAZI: KomorskiDoprinosPravila = {
  mjesecnaStopa: sourced('1.5', {
    ...ODLUKA_O_KOMORSKOM_DOPRINOSU,
    article: 'čl. 6. st. 1.',
    checkedOn: CHECKED_ON,
  }),
  osnovniOsobniOdbitak: OSNOVNI_OSOBNI_ODBITAK,
}

/** Місячний внесок, заокруглений до цента: саме в такому вигляді його нараховують. */
export const mjesecniKomorskiDoprinos = (
  pravila: KomorskiDoprinosPravila = KOMORSKI_DOPRINOS_U_SNAZI,
): Decimal => naCente(postotakOd(pravila.osnovniOsobniOdbitak.value, pravila.mjesecnaStopa.value))

/**
 * Тромісячне зобов'язання за `čl. 8.` Odluke — три місячні внески.
 *
 * @internal Календар ділить річну суму сам, за спільним для всіх обов'язків
 * розкладом (`deadlines/schedule.ts`); ця функція лишається для тесту, який
 * доводить, що обидва шляхи дають те саме число.
 */
export const tromjesecniKomorskiDoprinos = (
  pravila: KomorskiDoprinosPravila = KOMORSKI_DOPRINOS_U_SNAZI,
): Decimal => mjesecniKomorskiDoprinos(pravila).times(MJESECI_U_TROMJESECJU)

/**
 * Річний `komorski doprinos`.
 *
 * Розрахунок навмисно не знає ані `režim`, ані `razred`, ані `primitak`:
 * внесок від них не залежить. Часткові квартали (`čl. 9.` Odluke ділить
 * річну суму на 365 днів при відкритті чи закритті всередині кварталу) тут
 * не моделюються — модуль дає суму за повний календарний рік.
 */
export const komorskiDoprinos = (
  pravila: KomorskiDoprinosPravila = KOMORSKI_DOPRINOS_U_SNAZI,
): LevyResult => {
  const mjesecni = mjesecniKomorskiDoprinos(pravila)

  return levyDue(
    mjesecni.times(MJESECI),
    `${pravila.mjesecnaStopa.value} % × osnovni osobni odbitak ${pravila.osnovniOsobniOdbitak.value} € = ${mjesecni.toFixed(2)} € на місяць × ${MJESECI}`,
    pravila.mjesecnaStopa.source,
  )
}
