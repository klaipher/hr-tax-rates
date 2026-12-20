import {
  imaUmanjenjeZaPodrucje,
  jedinicaBySifra,
  prosjecnaPlacaZa,
  resolveStope,
  sProsjecnomPlacom,
  uGranicama,
  ZADANA_PROSJECNA_PLACA,
} from '@hr-tax/data'
import type { PodlogaUsporedbe, UnosUsporedbe } from '@hr-tax/engine'
import { eur, usporediRezime } from '@hr-tax/engine'
import { useMemo, useState } from 'react'
import { djelatnostIzForme, Forma, izdaciIzForme, POCETNO_STANJE } from './Forma.tsx'
import { IzvorStatistike } from './Izvor.tsx'
import { useI18n } from './i18n/context.tsx'
import { LanguageSwitcher } from './i18n/LanguageSwitcher.tsx'
import { Prijevod } from './i18n/Prijevod.tsx'
import { Izvori } from './izvori/index.ts'
import { Kalendar } from './Kalendar.tsx'
import { Obriv } from './Obriv.tsx'
import { Pdv } from './Pdv.tsx'
import { ProsjecnaPlaca } from './ProsjecnaPlaca.tsx'
import { PODLOGA } from './podloga.ts'
import { RezimKartica } from './RezimKartica.tsx'
import { RidnaKrajina } from './RidnaKrajina.tsx'
import { SUSJEDNI_KALKULATOR } from './susjedniKalkulator.ts'
import { TablicaRazreda } from './TablicaRazreda.tsx'

/**
 * Стеля повзунка. Далеко за порогом паушалу навмисно: вище нього режими не
 * зникають, а міняються місцями, і саме це має бути видно.
 */
const NAJVISI_PRIMITAK = 200_000
const KORAK = 100
const POCETNI_PRIMITAK = 20_000

/** Термін, що стоїть власним елементом, канонічно хорватський у кожній локалі. */
const PROSJECNA_PLACA = 'prosječna plaća'

/**
 * Підкладка з обраною `prosječna plaća`.
 *
 * Заміну одного поля робить шар даних, а не цей рядок. Доти, доки він
 * будував `pretpostavke` заново, друга статистика — середня за повний
 * попередній рік — мовчки зникала разом із порогом `EU plava karta`, і ані
 * тип, ані тести цього не бачили.
 */
const sPretpostavkama = (podloga: PodlogaUsporedbe, prosjecnaPlaca: number): PodlogaUsporedbe => ({
  ...podloga,
  pretpostavke: sProsjecnomPlacom(podloga.pretpostavke, prosjecnaPlaca),
})

export const App = () => {
  const { t, format } = useI18n()
  const [godisnjiPrimitak, setGodisnjiPrimitak] = useState(POCETNI_PRIMITAK)
  const [forma, setForma] = useState(POCETNO_STANJE)
  const [prosjecnaPlacaUnos, setProsjecnaPlacaUnos] = useState(
    ZADANA_PROSJECNA_PLACA.value.toNumber(),
  )

  const podloga = useMemo(() => sPretpostavkama(PODLOGA, prosjecnaPlacaUnos), [prosjecnaPlacaUnos])

  /**
   * Усе, що форма знає про платника, крім самого `primitak`.
   *
   * Окремо від нього навмисно: точки перевороту від поточного `primitak` не
   * залежать узагалі, тож перерахунок на кожен рух повзунка був би марним.
   */
  const okolnosti = useMemo((): Omit<UnosUsporedbe, 'godisnjiPrimitak'> => {
    const jedinica = jedinicaBySifra(forma.sifraJedinice)
    const { rucneStope } = forma
    // Ставки поза межами `čl. 19.a st. 2.` резолвер відкидає винятком: жодна
    // одиниця такого рішення ухвалити не могла. Форма попереджає раніше, а
    // сюди така пара просто не доходить — і режими кажуть, чого їм бракує.
    const rucnoZadano = rucneStope !== undefined && uGranicama(rucneStope) ? rucneStope : undefined
    const djelatnost = djelatnostIzForme(forma)

    return {
      godisnjiIzdaci: izdaciIzForme(forma),
      // Два лічильники рушія збираються тут зі списку людей у формі: у списку
      // людина стоїть раз і має один ступінь, і саме тому подвійний облік — той,
      // що дав би коефіцієнт 1,3 замість 1,0, — тут неможливий за побудовою.
      uzdrzavani: {
        ...forma.uzdrzavani,
        sInvaliditetom: forma.osobeSInvaliditetom.filter((s) => s === 'djelomicna').length,
        sPotpunimInvaliditetom: forma.osobeSInvaliditetom.filter((s) => s === 'potpuna').length,
      },
      uzRadniOdnos: forma.uzRadniOdnos,
      prvoZaposlenje: forma.prvoZaposlenje,
      povratnik: forma.povratnik,
      // Право на `umanjenje` з `čl. 46. st. 1.` вирішує не форма й не рушій:
      // список одиниць друкує `Odluka` Влади. Тут лише запит до довідника про
      // ту саму одиницю, з якої вже взято ставки.
      umanjenjeZaPodrucje: jedinica !== undefined && imaUmanjenjeZaPodrucje(jedinica.ime),
      neoporeziviPrimici: eur(forma.neoporeziviPrimici ?? 0),
      // Форма зберігає щабель, а не вік: закон питає саме щабель. Вік тут —
      // представник щабля, найменший у ньому, і рушій за ним знайде той самий
      // рядок `čl. 46. st. 2.`, який людина обрала в списку.
      ...(forma.olaksicaMladih === 'nema'
        ? {}
        : { dob: forma.olaksicaMladih === 'do-25' ? 25 : 26 }),
      ...(forma.mjesecnaPlacaVlasnika === undefined
        ? {}
        : { mjesecnaPlacaVlasnika: eur(forma.mjesecnaPlacaVlasnika) }),
      ...(jedinica === undefined
        ? {}
        : {
            stope: resolveStope({
              jedinica,
              ...(rucnoZadano === undefined ? {} : { rucnoZadano }),
            }),
          }),
      ...(forma.mjesecPocetka === undefined ? {} : { pocetak: { mjesec: forma.mjesecPocetka } }),
      ...(djelatnost === undefined ? {} : { djelatnost }),
    }
  }, [forma])

  const usporedba = useMemo(
    () => usporediRezime({ ...okolnosti, godisnjiPrimitak: eur(godisnjiPrimitak) }, podloga),
    [godisnjiPrimitak, okolnosti, podloga],
  )

  const prosjecnaPlaca = prosjecnaPlacaZa(prosjecnaPlacaUnos)

  return (
    <main className="stranica">
      <header className="zaglavlje">
        <div className="zaglavlje__tekst">
          <h1>{t.zaglavlje.naslov}</h1>
          <p>{t.zaglavlje.podnaslov}</p>
          {/* Сусідній калькулятор на тому самому сайті. Питання в нього інше:
              не «який режим обрати», а «скільки я віддаю з кожного джерела»,
              коли джерел двоє одночасно (ADR-0006). Стоїть у шапці, а не в
              підвалі: людина з наймом мусить побачити його до того, як
              почне вводити числа не в той калькулятор. */}
          <p className="zaglavlje__susjedni">
            {t.zaglavlje.susjedniKalkulator}{' '}
            <a href={SUSJEDNI_KALKULATOR}>{t.zaglavlje.susjedniKalkulatorPoveznica}</a>
          </p>
        </div>
        <LanguageSwitcher />
      </header>

      {/*
        Два стовпці: усі входи зліва, усі результати справа. Раніше форма
        стояла між картками й графіком, тож щоб змінити витрати, доводилося
        гортати повз результат, який ти саме й хочеш побачити.
      */}
      <div className="raspored">
        <div className="raspored__unos">
          <section className="unos">
            <label htmlFor="primitak">
              {t.unos.oznaka}
              <span className="prijevod">{t.unos.prijevod}</span>
            </label>

            {/*
              Одне число, а не два. Раніше поруч стояли сире значення в полі
              й відформатована сума — те саме двічі, і незрозуміло, яке з них
              справжнє. Тепер редагується саме те, що видно.

              Повзунок лишається під ним: він добрий, щоб побачити форму
              кривої, але на 200 000 € крок у 100 € робить його непридатним
              для точного значення.
            */}
            <span className="unos__redak">
              <input
                id="primitak"
                className="unos__polje"
                type="number"
                inputMode="numeric"
                min={0}
                max={NAJVISI_PRIMITAK}
                step={KORAK}
                value={godisnjiPrimitak}
                onChange={(event) => {
                  const uneseno = Number(event.target.value)
                  setGodisnjiPrimitak(
                    Number.isFinite(uneseno) ? Math.min(Math.max(0, uneseno), NAJVISI_PRIMITAK) : 0,
                  )
                }}
              />
              <span className="unos__valuta" aria-hidden="true">
                €
              </span>
            </span>

            <input
              className="unos__klizac"
              type="range"
              aria-label={t.unos.oznaka}
              min={0}
              max={NAJVISI_PRIMITAK}
              step={KORAK}
              value={godisnjiPrimitak}
              onChange={(event) => {
                setGodisnjiPrimitak(Number(event.target.value))
              }}
            />
            <p className="unos__skala">
              <span>{format.eur(eur(0))}</span>
              <span>{format.eur(eur(NAJVISI_PRIMITAK))}</span>
            </p>
          </section>

          {/* Обрив стоїть під самим полем: рішення «брати ще один контракт»
              ухвалюють тут, а не на картці режиму. */}
          <Obriv godisnjiPrimitak={godisnjiPrimitak} podloga={podloga} />

          {/* Правила одні — чинні на 2027 рік; змінна тут лише статистика,
              до якої їх застосовують (ADR-0001). */}
          <ProsjecnaPlaca vrijednost={prosjecnaPlacaUnos} onPromjena={setProsjecnaPlacaUnos} />

          <Forma stanje={forma} onPromjena={setForma} />
        </div>

        <div className="raspored__ishod">
          <section className="rezimi">
            {usporedba.rezimi.map((rezim) => (
              <RezimKartica key={rezim.id} rezim={rezim} />
            ))}
          </section>

          <Pdv
            godisnjiPrimitak={eur(godisnjiPrimitak)}
            tipKlijenta={forma.tipKlijenta}
            inozemneUsluge={forma.inozemneUsluge}
          />
        </div>
      </div>

      <TablicaRazreda godisnjiPrimitak={godisnjiPrimitak} podloga={podloga} />

      <Kalendar rezimi={usporedba.rezimi} godina={usporedba.godina} />

      <RidnaKrajina godisnjiPrimitak={eur(godisnjiPrimitak)} />

      <Izvori podloga={PODLOGA} />

      <footer className="pretpostavke">
        <h2>{t.pretpostavke.naslov}</h2>
        {/* Рік — мітка, а не величина: групувати його розряди не можна, тож
            він і не проходить через форматувальник чисел. */}
        <p>{t.pretpostavke.godina(String(usporedba.godina))}</p>
        <p className="pretpostavke__velicina">
          <span className="pojam">{PROSJECNA_PLACA}</span>
          <Prijevod pojam={PROSJECNA_PLACA} />
          <strong>{format.eur(eur(prosjecnaPlaca.value))}</strong>
        </p>
        {/* Пояснення тут не повторюється: воно стоїть біля самого поля вгорі,
            а внизу лишається зведення — рік правил і величина, до якої вони
            застосовані. */}
        <p>
          <IzvorStatistike izvor={prosjecnaPlaca.source} />
        </p>
      </footer>
    </main>
  )
}
