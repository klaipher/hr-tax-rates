import { useSyncExternalStore } from 'react'

/**
 * Дві сторінки одного калькулятора: порівняння режимів і подробиці до нього.
 *
 * Подробиці — ПДВ, таблиця розрядів, календар платежів, порівняння з Україною,
 * джерела — рахуються з тієї самої суми й тих самих параметрів, що й картки.
 * Тому це не окремий HTML, а другий вигляд того самого застосунку: перехід не
 * губить ані введеного числа, ані розгорнутих секцій бокової панелі.
 *
 * Адреса — у хеші: сайт статичний, а хеш не потребує від сервера знати про
 * маршрути, і посилання на подробиці можна переслати.
 */
export type Stranica = 'usporedba' | 'detalji'

export const HASH_DETALJA = '#/detalji'

const procitaj = (): Stranica => (window.location.hash === HASH_DETALJA ? 'detalji' : 'usporedba')

const pretplati = (javi: () => void) => {
  window.addEventListener('hashchange', javi)
  return () => {
    window.removeEventListener('hashchange', javi)
  }
}

export const useStranica = (): Stranica => useSyncExternalStore(pretplati, procitaj)
