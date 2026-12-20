import { KOMORSKI_DOPRINOS_U_SNAZI } from '@hr-tax/data'
import { describe, expect, it } from 'vitest'
import { type Djelatnost, obveznaDavanjaZa } from './davanja.ts'
import { eur, toCentString } from './money.ts'
import type { ObveznoDavanje } from './types.ts'

/** Ресторан у Загребі: `NKD` 56.10 є в переліку `čl. 5.`, у `čl. 117.` — немає. */
const UGOSTITELJSTVO: Djelatnost = {
  nkd: '56.10',
  imaLokalnuTuristickuZajednicu: true,
  potpomognutoPodrucje: false,
  pretezitoProizvodna: false,
  polozaj: { kind: 'izvan' },
}

const davanja = (djelatnost: Djelatnost | undefined) =>
  obveznaDavanjaZa({ godisnjiPrimitak: eur(40_000), djelatnost, pravniOblik: 'obrt' })

const poNazivu = (popis: readonly ObveznoDavanje[], hr: string): ObveznoDavanje => {
  const davanje = popis.find((kandidat) => kandidat.naziv.hr === hr)
  if (davanje === undefined) throw new Error(`Платежу «${hr}» немає в переліку`)
  return davanje
}

const iznos = (davanje: ObveznoDavanje): string =>
  davanje.status === 'obračunato' ? toCentString(davanje.godisnjiIznos) : 'не застосовується'

describe('обов’язкові платежі поза податками й внесками', () => {
  it('перелічує всі п’ять платежів завжди й у тому самому порядку', () => {
    // Незастосовний платіж лишається в переліку: людина мусить відрізнити
    // «не забули» від «нічого не винен».
    expect(davanja(UGOSTITELJSTVO).map((davanje) => davanje.naziv.hr)).toEqual([
      'komorski doprinos',
      'članarina HGK',
      'turistička članarina',
      'spomenička renta',
      'indirektna spomenička renta',
    ])
  })

  it('дві палати виключають одна одну: обрт платить HOK, товариство — жодної', () => {
    // Асиметрія, а не симетрія: обртницька палата бере внесок із кожного
    // обрту, а Господарська перша скупина обов'язковим платником не є.
    const zaObrt = davanja(UGOSTITELJSTVO)
    // 1,5 % × 600 € × 12 = 108,00 €.
    expect(iznos(poNazivu(zaObrt, 'komorski doprinos'))).toBe('108.00')
    expect(poNazivu(zaObrt, 'članarina HGK').status).toBe('ne-primjenjuje-se')

    const zaDrustvo = obveznaDavanjaZa({
      godisnjiPrimitak: eur(40_000),
      djelatnost: UGOSTITELJSTVO,
      pravniOblik: 'trgovačko društvo',
    })
    const komorski = poNazivu(zaDrustvo, 'komorski doprinos')
    if (komorski.status !== 'ne-primjenjuje-se') throw new Error('товариство HOK не платить')
    expect(komorski.razlog.kod).toBe('nije-obrt')

    const hgk = poNazivu(zaDrustvo, 'članarina HGK')
    if (hgk.status !== 'ne-primjenjuje-se')
      throw new Error('перша скупина не є обов’язковим платником')
    expect(hgk.razlog.kod).toBe('prva-skupina-nije-obveznik')
  })

  it('найманий працівник не платить жодного з п’яти, і причина в кожного та сама', () => {
    // Не «не спитали» і не нуль: самостійної діяльності немає взагалі, тож
    // питання про `NKD` і місце просто не виникає.
    const zaNajam = obveznaDavanjaZa({
      godisnjiPrimitak: eur(40_000),
      djelatnost: UGOSTITELJSTVO,
      pravniOblik: 'nesamostalni rad',
    })

    expect(zaNajam.every((davanje) => davanje.status === 'ne-primjenjuje-se')).toBe(true)
    expect(
      zaNajam
        .filter((davanje) => davanje.naziv.hr !== 'komorski doprinos')
        .filter((davanje) => davanje.naziv.hr !== 'članarina HGK')
        .map((davanje) => (davanje.status === 'ne-primjenjuje-se' ? davanje.razlog.kod : '')),
    ).toEqual([
      'nema-samostalne-djelatnosti',
      'nema-samostalne-djelatnosti',
      'nema-samostalne-djelatnosti',
    ])
  })

  it('склад переліку не залежить від NKD', () => {
    const nazivi = (popis: readonly ObveznoDavanje[]) => popis.map((d) => d.naziv.hr)

    expect(nazivi(davanja(undefined))).toEqual(nazivi(davanja(UGOSTITELJSTVO)))
    expect(nazivi(davanja({ ...UGOSTITELJSTVO, nkd: '62.01' }))).toEqual(
      nazivi(davanja(UGOSTITELJSTVO)),
    )
  })

  it('рахує turistička članarina за skupina, у яку закон відніс NKD', () => {
    // 40 000 € × 0,14212 % = 56,848 → 56,85 €.
    expect(iznos(poNazivu(davanja(UGOSTITELJSTVO), 'turistička članarina'))).toBe('56.85')
  })

  it('бере найточніший запис переліку, а не розділ: 45.20 не в одній групі з 45', () => {
    // 45.20 закон називає в `treća skupina` (0,08527 %), а весь розділ 45 —
    // у `peta` (0,01705 %). Реалізація за першим збігом занизила б у п'ять разів.
    const uTrecoj = davanja({ ...UGOSTITELJSTVO, nkd: '45.20' })
    const uPetoj = davanja({ ...UGOSTITELJSTVO, nkd: '45.31' })

    expect([
      iznos(poNazivu(uTrecoj, 'turistička članarina')),
      iznos(poNazivu(uPetoj, 'turistička članarina')),
    ]).toEqual(['34.11', '6.82'])
  })

  it('NKD поза переліком дає названу причину, а не мовчазний нуль', () => {
    const davanje = poNazivu(davanja({ ...UGOSTITELJSTVO, nkd: '62.01' }), 'turistička članarina')

    expect(davanje.status).toBe('ne-primjenjuje-se')
    if (davanje.status !== 'ne-primjenjuje-se') return
    expect(davanje.razlog).toEqual({ kod: 'djelatnost-izvan-popisa', nkd: '62.01' })
    expect(davanje.izvor.article).toContain('čl. 5.')
  })

  it('без введеного NKD застосовність не вигадується, а називається невизначеною', () => {
    for (const naziv of ['turistička članarina', 'indirektna spomenička renta']) {
      const davanje = poNazivu(davanja(undefined), naziv)

      expect(davanje.status, naziv).toBe('ne-primjenjuje-se')
      if (davanje.status !== 'ne-primjenjuje-se') return
      expect(davanje.razlog, naziv).toEqual({ kod: 'djelatnost-nije-zadana' })
      // Причина веде до переліку, який робить `NKD` вирішальним.
      expect(davanje.izvor.url, naziv).toMatch(/^https:\/\//)
    }
  })

  it('дві пам’яткові ренти йдуть окремими рядками з різними статтями', () => {
    const uKulturnomDobru = davanja({
      ...UGOSTITELJSTVO,
      nkd: '92.00',
      polozaj: { kind: 'u-kulturnom-dobru', korisnaPovrsinaM2: 50, mjesecniIznosPoM2: '0.20' },
    })

    // 50 м² × 0,20 €/м² × 12 = 120,00 €; 40 000 € × 0,05 % = 20,00 €.
    expect([
      iznos(poNazivu(uKulturnomDobru, 'spomenička renta')),
      iznos(poNazivu(uKulturnomDobru, 'indirektna spomenička renta')),
    ]).toEqual(['120.00', '20.00'])
    expect(poNazivu(uKulturnomDobru, 'spomenička renta').izvor.article).toContain('čl. 116.')
    expect(poNazivu(uKulturnomDobru, 'indirektna spomenička renta').izvor.article).toContain(
      'čl. 117.',
    )
  })

  it('застереження до нарахованого платежу переходить кодом, а не реченням', () => {
    // 65.12 закон бере не повністю, а лише в перелічених видах страхування.
    const davanje = poNazivu(davanja({ ...UGOSTITELJSTVO, nkd: '65.12' }), 'turistička članarina')

    if (davanje.status !== 'obračunato') throw new Error('65.12 у переліку є')
    expect(davanje.napomene.map((napomena) => napomena.kod)).toEqual(['ogranicenje-nkd'])
  })

  it('новий обрт платить komorski doprinos так само, як і давній', () => {
    // Дворічне звільнення нового обрту скасоване (Zakon o obrtu čl. 81.):
    // внесок від віку обрту не залежить, і причини «novootvoreni-obrt» немає.
    const davanje = poNazivu(davanja(UGOSTITELJSTVO), 'komorski doprinos')

    expect(davanje.status).toBe('obračunato')
    expect(iznos(davanje)).toBe('108.00')
  })

  it('бере ті правила komorskog doprinosa, які їй дали, а не завжди чинні', () => {
    const stopa = KOMORSKI_DOPRINOS_U_SNAZI.mjesecnaStopa
    const zaDvaPosto = obveznaDavanjaZa(
      { godisnjiPrimitak: eur(40_000), djelatnost: undefined, pravniOblik: 'obrt' },
      { ...KOMORSKI_DOPRINOS_U_SNAZI, mjesecnaStopa: { ...stopa, value: '2' } },
    )

    // 2 % × 600 € × 12 = 144,00 € проти чинних 108,00 €.
    expect(iznos(poNazivu(zaDvaPosto, 'komorski doprinos'))).toBe('144.00')
    expect(iznos(poNazivu(davanja(undefined), 'komorski doprinos'))).toBe('108.00')
  })

  it('чинна ставка komorskog doprinosa — саме ставка, без застережень', () => {
    // Раніше проєктна сума несла застереження «це стеля, а не ставка»; ухвалена
    // ставка 1,5 % — остаточна, і застерігати нема про що.
    const davanje = poNazivu(davanja(undefined), 'komorski doprinos')
    if (davanje.status !== 'obračunato') throw new Error('обрт платить komorski doprinos')

    expect(davanje.napomene).toEqual([])
  })

  it('кожен платіж названий хорватською з українським перекладом поруч', () => {
    for (const { naziv } of davanja(UGOSTITELJSTVO)) {
      expect(naziv.hr.length).toBeGreaterThan(0)
      expect(naziv.uk.length).toBeGreaterThan(0)
    }
  })
})
