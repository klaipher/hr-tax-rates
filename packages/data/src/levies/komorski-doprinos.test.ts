import Decimal from 'decimal.js'
import { describe, expect, it } from 'vitest'
import {
  GORNJA_GRANICA_KOMORSKOG_DOPRINOSA,
  KOMORSKI_DOPRINOS_U_SNAZI,
  komorskiDoprinos,
  mjesecniKomorskiDoprinos,
  tromjesecniKomorskiDoprinos,
} from './komorski-doprinos.ts'

describe('komorski doprinos (внесок до обртницької палати)', () => {
  it('за чинною Odlukom дає 9,00 € на місяць — 1,5 % основного osobni odbitak 600 €', () => {
    // 600 × 1,5 % = 9,00.
    expect(mjesecniKomorskiDoprinos(KOMORSKI_DOPRINOS_U_SNAZI).toFixed(2)).toBe('9.00')
  })

  it('сплачується тромісячно по 27,00 €, разом 108,00 € за рік', () => {
    // 9,00 × 3 = 27,00; 9,00 × 12 = 108,00.
    expect(tromjesecniKomorskiDoprinos(KOMORSKI_DOPRINOS_U_SNAZI).toFixed(2)).toBe('27.00')

    const result = komorskiDoprinos(KOMORSKI_DOPRINOS_U_SNAZI)
    if (result.kind !== 'due') throw new Error('обрт мусить платити komorski doprinos')
    expect(result.godisnjiIznos.toFixed(2)).toBe('108.00')
  })

  it('платить кожен obrt незалежно від режиму — функція нічого про нього не питає', () => {
    // Внесок прив'язаний до osobni odbitak, а не до primitak чи розряду, і від
    // 2027 року навіть новостворений obrt не звільнений (čl. 15. Odluke
    // викреслено): жодного входу в сигнатурі немає. Якщо він там з'явиться,
    // цей тест перестане компілюватися. Заразом перевіряємо, що правила за
    // замовчуванням — саме чинні.
    const zadano = komorskiDoprinos()
    const izricito = komorskiDoprinos(KOMORSKI_DOPRINOS_U_SNAZI)

    if (zadano.kind !== 'due' || izricito.kind !== 'due') throw new Error('обрт платить внесок')
    expect(zadano.godisnjiIznos.toFixed(2)).toBe(izricito.godisnjiIznos.toFixed(2))
    expect(zadano.godisnjiIznos.toFixed(2)).toBe('108.00')
  })

  it('ставка й osobni odbitak несуть посилання на акт, як вимагає ADR-0002', () => {
    const { mjesecnaStopa, osnovniOsobniOdbitak } = KOMORSKI_DOPRINOS_U_SNAZI
    for (const { source } of [mjesecnaStopa, osnovniOsobniOdbitak]) {
      expect(source.act).not.toBe('')
      expect(source.article).not.toBe('')
      expect(source.url).toMatch(/^https:\/\//)
      expect(source.status).toBe('in-force')
      expect(source.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
    expect(osnovniOsobniOdbitak.source.act).toBe('Zakon o porezu na dohodak')
    expect(mjesecnaStopa.source.gazette).toBe('NN 154/22, 147/26')
  })

  it('чинна ставка тримається в законній стелі 1,5 % із čl. 81. Zakona o obrtu', () => {
    const stopa = new Decimal(KOMORSKI_DOPRINOS_U_SNAZI.mjesecnaStopa.value)
    const granica = new Decimal(GORNJA_GRANICA_KOMORSKOG_DOPRINOSA.value)

    expect(stopa.lessThanOrEqualTo(granica)).toBe(true)
    expect(granica.toFixed(1)).toBe('1.5')
    expect(GORNJA_GRANICA_KOMORSKOG_DOPRINOSA.source.act).toBe('Zakon o obrtu')
    expect(GORNJA_GRANICA_KOMORSKOG_DOPRINOSA.source.article).toBe('čl. 81. st. 2. podst. 7.')
    expect(GORNJA_GRANICA_KOMORSKOG_DOPRINOSA.source.gazette).toContain('114/26')
  })

  it('внесок не має причини «не застосовується» і застережень про стелю', () => {
    const result = komorskiDoprinos()

    expect(result.kind).toBe('due')
    if (result.kind !== 'due') return
    expect(result.napomene).toEqual([])
  })
})
