import { describe, expect, it } from 'vitest'
import { pretpostavke2027 } from './hr-2027.ts'
import {
  prosjecnaPlacaPrethodneGodineZa,
  prosjecnaPlacaZa,
  SLUZBENE_PROSJECNE_PLACE,
  sProsjecnomPlacom,
  sProsjecnomPlacomPrethodneGodine,
  ZADANA_PROSJECNA_PLACA,
} from './izbor-prosjecne-place.ts'

describe('prosjecnaPlacaZa', () => {
  it('офіційне число зберігає своє джерело', () => {
    const odabrana = prosjecnaPlacaZa(2166)

    expect(odabrana).toBe(pretpostavke2027.prosjecnaPlaca)
  })

  it('прогноз HOK (2 180) не має публікації, тож стає ручним числом', () => {
    // Окремого набору «заплановані зміни» більше немає: 2 180 — лише прогноз
    // HOK, а не публікація DZS, і приписувати йому джерело не можна.
    const prognoza = prosjecnaPlacaZa(2180)

    expect(prognoza.source).toEqual({ status: 'rucno' })
    expect(prognoza.value.toFixed(2)).toBe('2180.00')
  })

  it('будь-яке інше число джерела не отримує', () => {
    const vlastita = prosjecnaPlacaZa(2050)

    expect(vlastita.source).toEqual({ status: 'rucno' })
    expect(vlastita.value.toFixed(2)).toBe('2050.00')
  })

  it('збіг рахується за величиною, а не за формою запису', () => {
    // «2166.00», «2166» і 2166 — те саме число, і джерело в них те саме.
    expect(prosjecnaPlacaZa('2166.00')).toBe(pretpostavke2027.prosjecnaPlaca)
    expect(prosjecnaPlacaZa('2166')).toBe(pretpostavke2027.prosjecnaPlaca)
  })

  it('за замовчуванням стоїть опубліковане, а не прогнозне', () => {
    expect(ZADANA_PROSJECNA_PLACA.source.status).toBe('published')
  })

  it('офіційне число одне — опублікована середня за січень–серпень', () => {
    expect(SLUZBENE_PROSJECNE_PLACE.map((p) => p.value.toFixed(2))).toEqual(['2166.00'])
  })
})

describe('sProsjecnomPlacom', () => {
  it('міняє лише `prosječna plaća`, лишаючи решту припущень на місці', () => {
    // Сторож проти помилки, яку зробив застосунок і не спіймали ані тип, ані
    // тести: він будував `pretpostavke` заново з одного поля, і середня за
    // повний попередній рік зникала разом із порогом `EU plava karta`.
    const zamijenjene = sProsjecnomPlacom(pretpostavke2027, 2500)

    expect(zamijenjene.prosjecnaPlaca.value.toString()).toBe('2500')
    expect(zamijenjene.prosjecnaPlacaPrethodneGodine).toBe(
      pretpostavke2027.prosjecnaPlacaPrethodneGodine,
    )
  })

  it('лишає всі поля набору, скільки б їх не додали', () => {
    // Не перелік полів, а їхня кількість: нове припущення, забуте в цій
    // функції, впаде тут, а не тихо зникне з екрана.
    expect(Object.keys(sProsjecnomPlacom(pretpostavke2027, 2500)).sort()).toEqual(
      Object.keys(pretpostavke2027).sort(),
    )
  })
})

describe('prosjecnaPlacaPrethodneGodineZa', () => {
  it('офіційне значення зберігає своє джерело', () => {
    const sluzbena = pretpostavke2027.prosjecnaPlacaPrethodneGodine
    expect(sluzbena).toBeDefined()
    if (sluzbena === undefined) return

    expect(prosjecnaPlacaPrethodneGodineZa(sluzbena.value)).toBe(sluzbena)
  })

  it('власне число стає `rucno`, а не привласнює чужу публікацію', () => {
    expect(prosjecnaPlacaPrethodneGodineZa('2100').source).toEqual({ status: 'rucno' })
  })

  it('не бере офіційного значення сусідньої статистики', () => {
    // 2 166 € — це середня за січень–серпень, і для порога `EU plava karta`
    // вона не є офіційною: те саме число з іншого періоду.
    expect(prosjecnaPlacaPrethodneGodineZa(pretpostavke2027.prosjecnaPlaca.value).source).toEqual({
      status: 'rucno',
    })
  })
})

describe('sProsjecnomPlacomPrethodneGodine', () => {
  it('міняє лише свою статистику й лишає сусідню на місці', () => {
    const zamijenjeno = sProsjecnomPlacomPrethodneGodine(pretpostavke2027, '2100')

    expect(zamijenjeno.prosjecnaPlacaPrethodneGodine?.value.toFixed(2)).toBe('2100.00')
    expect(zamijenjeno.prosjecnaPlaca).toBe(pretpostavke2027.prosjecnaPlaca)
  })
})
