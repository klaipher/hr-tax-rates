import type { Doprinos, Izracun, ObveznoDavanje, Porez, Rezim } from '@hr-tax/engine'
import { subtract } from '@hr-tax/engine'
import { useId } from 'react'
import { NapomenaDavanja, NapomenaIzracuna, RazlogNeprimjeneDavanja } from './Davanje.tsx'
import { Izvor } from './Izvor.tsx'
import { useI18n } from './i18n/context.tsx'
import { Prijevod } from './i18n/Prijevod.tsx'
import { RazlogNedostupnosti } from './RazlogNedostupnosti.tsx'

/** Прочерк замість числа, якого немає. Не текст — знак, однаковий усюди. */
const BEZ_VRIJEDNOSTI = '—'

const DoprinosRedak = ({ doprinos }: { readonly doprinos: Doprinos }) => {
  const { t, format } = useI18n()

  return (
    <div className="redak">
      <dt>
        <span className="redak__naziv">
          {doprinos.naziv.hr}
          <span className="udio">{t.kartica.udioOsnovice(format.percent(doprinos.stopa))}</span>
        </span>
        <Prijevod pojam={doprinos.naziv.hr} />
        {doprinos.osobnaStednja ? (
          // II. stup іде на індивідуальний рахунок платника. Показувати його
          // нарівні з податком означало б рахувати відкладені гроші втраченими.
          <span className="znak-stednje">{t.kartica.osobnaStednja}</span>
        ) : null}
        <Izvor izvor={doprinos.izvor} />
      </dt>
      <dd>{format.eur(doprinos.godisnjiIznos)}</dd>
    </div>
  )
}

/**
 * Рядок податку. Однаковий у розбивці й у складеному переліку — інакше
 * приховане виглядало б іншим за суттю, а воно те саме.
 */
const PorezRedak = ({ porez }: { readonly porez: Porez }) => {
  const { t, format } = useI18n()

  return (
    <div className="redak">
      <dt>
        <span className="redak__naziv">
          {porez.naziv.hr}
          <span className="udio">
            {t.kartica.udioPoreza(format.percent(porez.stopa), format.eur(porez.poreznaOsnovica))}
          </span>
        </span>
        <Prijevod pojam={porez.naziv.hr} />
        <Izvor izvor={porez.izvor} />
      </dt>
      <dd>{format.eur(porez.godisnjiIznos)}</dd>
    </div>
  )
}

const DavanjeRedak = ({ davanje }: { readonly davanje: ObveznoDavanje }) => {
  const { t, format } = useI18n()

  return (
    <div className="redak">
      <dt>
        <span className="redak__naziv">{davanje.naziv.hr}</span>
        <Prijevod pojam={davanje.naziv.hr} />
        {davanje.status === 'ne-primjenjuje-se' ? (
          <RazlogNeprimjeneDavanja razlog={davanje.razlog} />
        ) : (
          davanje.napomene.map((napomena) => (
            <NapomenaDavanja key={napomena.kod} napomena={napomena} />
          ))
        )}
        <Izvor izvor={davanje.izvor} />
      </dt>
      <dd>
        {davanje.status === 'obračunato'
          ? format.eur(davanje.godisnjiIznos)
          : t.kartica.davanjaNema}
      </dd>
    </div>
  )
}

const Izracunato = ({ izracun }: { readonly izracun: Izracun }) => {
  const { t, format } = useI18n()

  /*
    Що не застосовується — під згортку, а не в розбивку поруч із сумами.
    `obrt na dobit` платить три податки за двома законами, і два з них
    нульові, доки власник не виймає гроші; поруч із ними стоять іще два
    платежі, які взагалі не виникають без NKD. П'ять рядків «нуль» ховали
    справжні суми серед себе.

    Саме під згортку, а не геть: нуль за законом і «ми про це не подумали» —
    різні речі, і причина, чому платіж не виникає, лишається за один клік.
  */
  const neprimjenjiviPorezi = izracun.porezi.filter((porez) => porez.godisnjiIznos.amount.isZero())
  const primjenjiviPorezi = izracun.porezi.filter((porez) => !porez.godisnjiIznos.amount.isZero())
  // Причини неплатності бувають двох різних сортів, і змішувати їх в один
  // список — це те, чому «не застосовується: 5» висіло на кожній картці.
  //
  // Одні залежать від форми: NKD іще не введено, скупина не та, обрт молодший
  // за два роки. Такий рядок варто тримати — заповниш поле, і платіж може
  // з'явитися.
  //
  // Другі не залежать ні від чого. Найманий працівник ніколи не платитиме
  // внеску до обртницької палати, а обрт — членського внеску Господарської:
  // це не «поки що ні», а «не той, про кого норма». Показувати таке означає
  // щоразу відповідати на питання, якого людина не ставила.
  const neprimjenjivaDavanja = izracun.obveznaDavanja.filter(
    (davanje) => davanje.status !== 'obračunato' && !NEMOGUCE_U_OVOM_OBLIKU.has(davanje.razlog.kod),
  )
  const primjenjivaDavanja = izracun.obveznaDavanja.filter(
    (davanje) => davanje.status === 'obračunato',
  )
  const skriveno = neprimjenjiviPorezi.length + neprimjenjivaDavanja.length

  return (
    <>
      {/* Самі суми — річна й місячна — стоять у заголовку картки, видимому й
          у складеному стані. Тут лишається те, що їх уточнює: це до
          фактичних витрат, а не «на руки» за будь-яких умов. */}
      <p className="kartica__objasnjenje">{t.kartica.ostaje}</p>

      {/* Скільки забирає держава — одним числом і поруч із тим, скільки
          лишається. Досі ця сума існувала лише в голові того, хто складав
          рядки розбивки: податок стояв окремо, внески окремо, а разом —
          ніде. */}
      <p className="odbitak">
        <span className="odbitak__oznaka">{t.kartica.ukupnoObveze}</span>
        <output className="odbitak__iznos">{format.eur(izracun.ukupnaObveznaPlacanja)}</output>
        <span className="odbitak__stopa">
          {izracun.efektivnaStopa === undefined
            ? BEZ_VRIJEDNOSTI
            : t.kartica.efektivnaStopaKratko(format.percent(izracun.efektivnaStopa))}
        </span>
        {/* Другий рядок — лише там, де сторін дві.
            У кожного, хто веде діяльність сам, повне навантаження дорівнює
            власному: він платить обидві сторони внеску. Показати там два
            однакові відсотки означало б натякнути на різницю, якої немає. */}
        {izracun.stopaOpterecenja !== undefined &&
          !izracun.ukupnoOpterecenje.amount.equals(izracun.ukupnaObveznaPlacanja.amount) && (
            <span className="odbitak__ukupno">
              {t.kartica.ukupnoOpterecenje(
                format.eur(izracun.ukupnoOpterecenje),
                format.percent(izracun.stopaOpterecenja),
                format.eur(izracun.ukupniTrosak),
              )}
            </span>
          )}
      </p>

      {izracun.razred === undefined ? null : (
        <p className="razred">
          {/* `razred` — канонічний хорватський термін, однаковий у кожній
              локалі; перекладається лише пояснення поруч. */}
          <strong>razred {format.number(izracun.razred.redniBroj)}</strong>
          <span className="prijevod">
            {t.kartica.razredPrijevod(format.eur(izracun.razred.gornjaGranica))}
          </span>
          <Izvor izvor={izracun.razred.izvor} />
        </p>
      )}

      <dl className="rozbivka">
        {/*
          Податків може бути кілька: `obrt na dobit` платить три різні за двома
          законами. Кожен показується своїм рядком зі своєю статтею — схлопнути
          їх в один означало б втратити і суми, і джерела.
        */}
        {primjenjiviPorezi.map((porez) => (
          <PorezRedak key={porez.naziv.hr} porez={porez} />
        ))}

        <DoprinosRedak doprinos={izracun.doprinosi.moPrviStup} />
        <DoprinosRedak doprinos={izracun.doprinosi.moDrugiStup} />
        <DoprinosRedak doprinos={izracun.doprinosi.zo} />

        {/* Обов'язкові платежі поза податками і внесками. */}
        {primjenjivaDavanja.map((davanje) => (
          <DavanjeRedak key={davanje.naziv.hr} davanje={davanje} />
        ))}

        <div className="redak redak--zbroj">
          <dt>
            <span className="redak__naziv">{t.kartica.doprinosiUkupno}</span>
            {/*
              Місячної `osnovica` немає в діяльності поряд із наймом: там база
              річна за законом. Показувати «місячну базу» там означало б
              вигадати число, тож рядок просто зникає.
            */}
            {izracun.doprinosi.mjesecnaOsnovica !== undefined && (
              <span className="prijevod">
                {t.kartica.doprinosiOsnovica(format.eur(izracun.doprinosi.mjesecnaOsnovica))}
              </span>
            )}
            {/* Наскільки менші внески виходять із наймом — те, заради чого
                найм узагалі варто зберігати. Число рахує рушій. */}
            {izracun.doprinosi.ustedaUzRadniOdnos !== undefined && (
              <span className="prijevod">
                {t.kartica.ustedaUzRadniOdnos(format.eur(izracun.doprinosi.ustedaUzRadniOdnos))}
              </span>
            )}
            {/*
              Коли частину внесків несе роботодавець, підсумок і те, що
              відняли з «на руки», — різні числа. Без цього рядка різниця
              читалася б як помилка в арифметиці картки.
            */}
            {!izracun.doprinosi.ukupnoGodisnjeNaTeretOsobe.amount.equals(
              izracun.doprinosi.ukupnoGodisnje.amount,
            ) && (
              <span className="prijevod">
                {t.kartica.naTeretOsobe(
                  format.eur(izracun.doprinosi.ukupnoGodisnjeNaTeretOsobe),
                  format.eur(
                    subtract(
                      izracun.doprinosi.ukupnoGodisnje,
                      izracun.doprinosi.ukupnoGodisnjeNaTeretOsobe,
                    ),
                  ),
                )}
              </span>
            )}
          </dt>
          <dd>{format.eur(izracun.doprinosi.ukupnoGodisnje)}</dd>
        </div>
      </dl>

      {/* Застереження до розрахунку — після сум, а не перед ними: вони
          пояснюють уже показані числа, а не заміняють їх. */}
      {izracun.napomene.map((napomena) => (
        <NapomenaIzracuna key={napomena.kod} napomena={napomena} />
      ))}

      {skriveno > 0 && (
        <details className="neprimjenjivo">
          <summary>{t.kartica.neprimjenjivo(format.number(skriveno))}</summary>
          <dl className="rozbivka">
            {neprimjenjiviPorezi.map((porez) => (
              <PorezRedak key={porez.naziv.hr} porez={porez} />
            ))}
            {neprimjenjivaDavanja.map((davanje) => (
              <DavanjeRedak key={davanje.naziv.hr} davanje={davanje} />
            ))}
          </dl>
        </details>
      )}
    </>
  )
}

/**
 * Причини, за якими платіж не виникає через саму правову форму, а не через
 * незаповнене поле.
 *
 * Набір, а не список умов у фільтрі: код причини задає рушій, і перевіряти
 * його треба проти явного переліку — інакше нова причина мовчки потрапить не
 * в ту купу.
 */
const NEMOGUCE_U_OVOM_OBLIKU: ReadonlySet<string> = new Set([
  'nije-obrt',
  'nije-trgovacko-drustvo',
  'nema-samostalne-djelatnosti',
])

/**
 * Картка режиму. Чистий показ результату рушія: жодного числа тут не
 * рахується — інакше правило жило б у двох місцях і розійшлося б.
 *
 * Складена за замовчуванням: шість повних розбивок одна під одною не
 * порівнюються — порівнюється те, скільки лишається. Тому в заголовку завжди
 * видно назву, річну суму й місячну, а недоступний режим — коротку причину.
 * Розбивка відкривається кнопкою в заголовку: `aria-expanded` каже
 * зчитувачеві екрана стан, `aria-controls` — що саме розгортається.
 *
 * Стан розгортки тримає батько: «розгорнути всі» мусить бачити кожну картку.
 */
export const RezimKartica = ({
  rezim,
  razvijeno,
  onPromjena,
}: {
  readonly rezim: Rezim
  readonly razvijeno: boolean
  readonly onPromjena: (razvijeno: boolean) => void
}) => {
  const { t, format } = useI18n()
  const tijeloId = useId()
  const { ishod } = rezim

  return (
    <article
      className={ishod.status === 'nedostupno' ? 'kartica kartica--nedostupna' : 'kartica'}
      data-razvijeno={razvijeno}
    >
      <h2 className="kartica__naslov">
        <button
          type="button"
          className="kartica__prekidac"
          aria-expanded={razvijeno}
          aria-controls={tijeloId}
          onClick={() => {
            onPromjena(!razvijeno)
          }}
        >
          <span className="kartica__ime">
            <span className="kartica__naziv">{rezim.naziv.hr}</span>
            <Prijevod pojam={rezim.naziv.hr} />
          </span>

          {ishod.status === 'nedostupno' ? (
            <span className="kartica__sazetak">
              <span className="oznaka-nedostupno">{t.kartica.nedostupno}</span>
              <span className="kartica__razlog">{t.kartica.razloziKratko[ishod.razlog.kod]}</span>
            </span>
          ) : (
            <span className="kartica__sazetak">
              <span className="kartica__oznaka">{t.kartica.ostajeKratko}</span>
              <span className="kartica__godisnje">
                {t.kartica.godisnje(format.eur(ishod.izracun.netoZaOsobu))}
              </span>
              {/* Рік лишається головним — за нього рахують податок. Але
                  планують місяцями, і без цього рядка кожен ділив би на
                  дванадцять сам. */}
              <span className="kartica__mjesecno">
                {t.kartica.mjesecno(format.eur(ishod.izracun.mjesecniNeto))}
              </span>
            </span>
          )}
        </button>
      </h2>

      <div id={tijeloId} className="kartica__tijelo" hidden={!razvijeno}>
        {ishod.status === 'nedostupno' ? (
          <RazlogNedostupnosti razlog={ishod.razlog} />
        ) : (
          <Izracunato izracun={ishod.izracun} />
        )}
      </div>
    </article>
  )
}
