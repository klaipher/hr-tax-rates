/**
 * `prosječna plaća` як величина, яку можна змінити.
 *
 * Офіційне число одне — опублікована DZS середня за січень–серпень
 * попереднього року. Поле все одно лишається полем: закон її не встановлює
 * (ADR-0001), і людина може прикинути ті самі правила над іншою — скажімо,
 * над прогнозом на наступний рік, — не вдаючи, що змінився закон.
 *
 * Живе в шарі даних, а не у формі: тут уже є `Decimal`, тут же лежить джерело,
 * і тут це перевіряється тестом.
 */

import { Decimal } from 'decimal.js'
import { pretpostavke2027 } from './hr-2027.ts'
import type { Pretpostavka, Pretpostavke } from './types.ts'

/** Офіційні значення, до яких поле повертається одним кліком. */
export const SLUZBENE_PROSJECNE_PLACE: readonly Pretpostavka<Decimal>[] = [
  pretpostavke2027.prosjecnaPlaca,
]

/** Значення за замовчуванням: опубліковане, а не прогнозне. */
export const ZADANA_PROSJECNA_PLACA = pretpostavke2027.prosjecnaPlaca

/**
 * Величина разом із її походженням.
 *
 * Число, що збіглося з офіційним, зберігає його джерело — інакше застосунок
 * забув би, звідки воно, щойно людина торкнулася поля. Будь-яке інше стає
 * `rucno`: посилання на публікацію під власноруч уведеним числом приписувало б
 * статистиці те, чого вона не публікувала.
 */
export const prosjecnaPlacaZa = (iznos: Decimal.Value): Pretpostavka<Decimal> => {
  const sluzbena = SLUZBENE_PROSJECNE_PLACE.find((preset) => preset.value.equals(iznos))
  if (sluzbena !== undefined) return sluzbena

  return { value: new Decimal(iznos), source: { status: 'rucno' } }
}

/**
 * Той самий набір припущень, але з іншою `prosječna plaća`.
 *
 * Функція існує через помилку, яку зробив застосунок і не спіймав ані тип,
 * ані 827 тестів: він будував `pretpostavke` заново з одного поля, і друга
 * статистика — середня за повний попередній рік — мовчки зникала разом із
 * порогом `EU plava karta`, що на ній стоїть. Об'єктний літерал у місці
 * узагальненого типу перевіряється поблажливо, тож пропажа була тихою.
 *
 * Заміна одного поля живе тут, а не в шарі показу, саме тому: додати
 * припущення й забути про це місце тепер неможливо.
 */
export const sProsjecnomPlacom = (
  pretpostavke: Pretpostavke,
  iznos: Decimal.Value,
): Pretpostavke => ({ ...pretpostavke, prosjecnaPlaca: prosjecnaPlacaZa(iznos) })

/**
 * Величина разом із походженням — для середньої за **повний попередній рік**.
 *
 * Окрема функція, а не другий аргумент до `prosjecnaPlacaZa`: офіційне
 * значення тут інше (2 016 € проти 2 166 €), публікує його DZS окремим
 * повідомленням і в інший строк, і збіг із чужим пресетом не мав би зберігати
 * його джерело. Дві статистики, два списки офіційних значень.
 */
export const prosjecnaPlacaPrethodneGodineZa = (iznos: Decimal.Value): Pretpostavka<Decimal> => {
  const sluzbena = pretpostavke2027.prosjecnaPlacaPrethodneGodine
  if (sluzbena?.value.equals(iznos) === true) return sluzbena

  return { value: new Decimal(iznos), source: { status: 'rucno' } }
}

/**
 * Той самий набір припущень, але з іншою середньою за повний попередній рік.
 *
 * Пара до `sProsjecnomPlacom` і з тієї самої причини: складати `pretpostavke`
 * літералом у шарі показу означає одного дня тихо загубити сусіднє поле.
 */
export const sProsjecnomPlacomPrethodneGodine = (
  pretpostavke: Pretpostavke,
  iznos: Decimal.Value,
): Pretpostavke => ({
  ...pretpostavke,
  prosjecnaPlacaPrethodneGodine: prosjecnaPlacaPrethodneGodineZa(iznos),
})
