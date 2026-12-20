import { jedinicaBySifra, resolveStope, sProsjecnomPlacomPrethodneGodine } from '@hr-tax/data'
import { BocnaPloca, GumbPloce, useBocnaPloca } from '@hr-tax/dizajn/BocnaPloca.tsx'
import type { UlazDrugeDjelatnosti } from '@hr-tax/engine'
import { eur, formatEur, izracunajDrugaDjelatnost } from '@hr-tax/engine'
import { useMemo, useState } from 'react'
import { dobIzForme, Forma, GlavniUnosi, POCETNO_STANJE, type StanjeForme } from './Forma.tsx'
import { PODLOGA } from './podloga.ts'
import { RazlogNedostupnosti } from './RazlogNedostupnosti.tsx'
import { Rezultat, Sazetak } from './Rezultat.tsx'

/**
 * Калькулятор для того, хто працює за наймом і веде паушальний обрт поряд.
 *
 * Питання тут інше, ніж у сусідньому застосунку. Там шість режимів —
 * альтернативи, і треба обрати одну. Тут джерел двоє одночасно, обирати нема
 * чого, і відповідь — розклад: скільки з якого джерела йде і куди.
 */
/**
 * Період, за який опублікована середня для баз внесків.
 *
 * Кінцева крапка знімається: `Narodne novine` друкують період із нею, і поруч
 * із крапкою речення виходило б дві поспіль.
 */
const PROSJECNA_PLACA_RAZDOBLJE =
  PODLOGA.pretpostavke.prosjecnaPlaca.source.status === 'published'
    ? PODLOGA.pretpostavke.prosjecnaPlaca.source.period.replace(/\.$/, '')
    : 'невідомий період'

/**
 * Куди веде посилання на сусідній калькулятор.
 *
 * На Pages обидва застосунки — один сайт, і `../` з підкаталогу веде в корінь.
 * Зібраний одним файлом, він живе поза тим сайтом, і відносний шлях указує
 * будь-куди; тоді адреса приходить змінною збірки. Доступ через індекс, бо
 * `noPropertyAccessFromIndexSignature` не пускає крапку до сигнатури.
 */
const SUSJEDNI_KALKULATOR: string = import.meta.env['VITE_SUSJEDNI_KALKULATOR'] ?? '../'

export const App = () => {
  const [forma, postaviFormu] = useState<StanjeForme>(POCETNO_STANJE)
  const ploca = useBocnaPloca()

  const promijeni = (izmjena: Partial<StanjeForme>) => {
    postaviFormu((prijasnje) => ({ ...prijasnje, ...izmjena }))
  }

  const ishod = useMemo(() => {
    const jedinica = jedinicaBySifra(forma.sifraJedinice)

    const ulaz: UlazDrugeDjelatnosti = {
      godisnjaBrutoPlaca: eur(forma.godisnjaBrutoPlaca),
      godisnjiPrimitakObrta: eur(forma.godisnjiPrimitakObrta),
      stope: jedinica === undefined ? undefined : resolveStope({ jedinica }),
      uzdrzavani: {
        djeca: forma.djeca,
        clanoviUzeObitelji: forma.clanoviUzeObitelji,
        sInvaliditetom: forma.sInvaliditetom,
        sPotpunimInvaliditetom: forma.sPotpunimInvaliditetom,
      },
      dob: dobIzForme(forma),
    }

    // Підміняється саме та статистика, яку рухає поле, — і робить це шар
    // даних, а не літерал тут: сусіднє припущення інакше зникло б тихо.
    return izracunajDrugaDjelatnost(ulaz, {
      ...PODLOGA,
      pretpostavke: sProsjecnomPlacomPrethodneGodine(
        PODLOGA.pretpostavke,
        forma.prosjecnaPlacaPrethodneGodine,
      ),
    })
  }, [forma])

  return (
    <main className="stranica">
      <header className="zaglavlje">
        <GumbPloce ploca={ploca} oznaka="Параметри" />
        <div className="zaglavlje__tekst">
          <h1>Обрт поряд із наймом</h1>
          <p>
            Ви працюєте за трудовим договором і паралельно ведете paušalni obrt. Для закону це не
            новий режим, а <span className="pojam">druga djelatnost</span> — той самий паушал, але з
            іншою базою внесків і вдвічі меншими ставками. Тут видно, скільки податків іде з якого
            джерела.
          </p>
        </div>
      </header>

      {/*
        Дві суми — нагорі й на всю ширину, як і в сусідньому калькуляторі:
        це єдині входи, які крутять, дивлячись на відповідь. Решта — у панелі
        за трьома рисками в шапці, тож під сумами одразу йдуть картки.
      */}
      <div className="vrh">
        <GlavniUnosi stanje={forma} promijeni={promijeni} />
      </div>

      <div className="raspored">
        <BocnaPloca ploca={ploca} naslov="Параметри" zatvori="Закрити параметри">
          <Forma stanje={forma} promijeni={promijeni} />
        </BocnaPloca>

        {/*
          Картки джерел тут не складаються, на відміну від карток режимів у
          сусідньому калькуляторі. Там шість альтернатив, і порівнюють їх
          за одним числом — що лишається. Тут джерел двоє одночасно, а
          питання сторінки — скільки податків іде з якого. Складена картка
          показала б залишок і сховала саме відповідь.
        */}
        <div className="raspored__ishod">
          {ishod.status === 'izracunato' ? (
            <>
              <Rezultat izracun={ishod.izracun} />
              <Sazetak izracun={ishod.izracun} />
            </>
          ) : (
            <RazlogNedostupnosti razlog={ishod.razlog} />
          )}
        </div>
      </div>

      <footer className="pretpostavke">
        <h2>Звідки числа</h2>
        <p className="razlog">
          Закон і статистика — два різні шари (ADR-0001). Правила взяті з чинних актів на 2027 рік;
          середня зарплата, на якій стоять бази внесків, —{' '}
          {formatEur(eur(PODLOGA.pretpostavke.prosjecnaPlaca.value))} за {PROSJECNA_PLACA_RAZDOBLJE}
          . Це <strong>не</strong> те число, що в полі внизу: там середня за повний попередній рік,
          і рухає вона лише поріг EU plava karta.
        </p>
        <p className="razlog">
          Порівняти шість режимів між собою — у сусідньому калькуляторі:{' '}
          <a href={SUSJEDNI_KALKULATOR}>податкові режими Хорватії</a>.
        </p>
      </footer>
    </main>
  )
}
