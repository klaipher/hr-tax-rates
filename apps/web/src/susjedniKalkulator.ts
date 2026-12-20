/**
 * Адреса сусіднього калькулятора — «обрт поряд із наймом» (ADR-0006).
 *
 * На Pages і на Vercel він лежить підкаталогом того самого сайту, тож адреса
 * будується від базового шляху збірки, а не відносно поточної сторінки:
 * відносне `druga-djelatnost/` з адреси без кінцевого слеша вело б повз
 * підкаталог. Змінна збірки перебиває все — для розкладки, де застосунки
 * живуть на різних адресах (як у дзеркальному `VITE_SUSJEDNI_KALKULATOR`
 * другого застосунку).
 */
const base = import.meta.env.BASE_URL

export const SUSJEDNI_KALKULATOR: string =
  import.meta.env['VITE_SUSJEDNI_KALKULATOR'] ??
  `${base.endsWith('/') ? base : `${base}/`}druga-djelatnost/`
