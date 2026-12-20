import type { Podloga } from '@hr-tax/engine'
import { blizuObriva, eur, obrivZa } from '@hr-tax/engine'
import { useMemo } from 'react'
import { Izvor } from './Izvor.tsx'
import { useI18n } from './i18n/context.tsx'
import { RazlogNedostupnosti } from './RazlogNedostupnosti.tsx'

/**
 * Обрив розряду: скільки лишилося до межі і чого коштує її перетнути.
 *
 * Стоїть під самим полем `primitak` навмисно. Рішення «брати ще один
 * контракт чи ні» ухвалюють, дивлячись на цю цифру, а не на картку режиму —
 * і найдорожчий євро в році стоїть рівно на одному центі, якого з картки не
 * видно взагалі: там завжди одне число на один `primitak`.
 *
 * Внески показуються окремим рядком, бо їхній стрибок приходить не в році
 * перетину: над 40 000 € `koeficijent` береться з PO-SD за попередній рік,
 * тож дорожчими стають внески наступного року, а не вже сплачені місяці.
 */
export const Obriv = ({
  godisnjiPrimitak,
  podloga,
}: {
  /** Число, а не `Money`: інакше `eur()` давав би новий об'єкт на кожен
      рендер, і пам'ять `useMemo` не спрацьовувала б жодного разу. */
  readonly godisnjiPrimitak: number
  readonly podloga: Podloga
}) => {
  const { t, format } = useI18n()
  const obriv = useMemo(() => obrivZa(eur(godisnjiPrimitak), podloga), [godisnjiPrimitak, podloga])

  // Обриву немає — або режим за цим `primitak` уже недоступний, і туди вже
  // прийшли, або набір правил розрядів не знає.
  if (obriv === undefined) return null

  return (
    <section className={blizuObriva(obriv) ? 'obriv obriv--blizu' : 'obriv'}>
      {/* Заголовок називає режим: межі розрядів має лише паушальний обрт, і
          без цієї підпису коробка над картками читалася так, ніби межа
          стосується всіх шести. */}
      <h2 className="obriv__naslov">
        {t.obriv.naslov}
        <span className="obriv__opseg">{t.obriv.samoPausal}</span>
      </h2>
      <p className="obriv__odstup">
        {t.obriv.doGranice(format.eur(obriv.doGranice), format.eur(obriv.granica))}
        <Izvor izvor={obriv.izvor} />
      </p>

      {obriv.vrsta === 'kraj-rezima' ? (
        <>
          <p className="razlog">{t.obriv.krajRezima}</p>
          <RazlogNedostupnosti razlog={obriv.razlog} />
        </>
      ) : (
        <>
          <p className="obriv__skok">
            {t.obriv.skok(
              format.eur(obriv.skok.ukupno),
              format.eur(obriv.skok.porez),
              format.eur(obriv.skok.doprinosi),
            )}
          </p>
          {obriv.skok.doprinosiOdSljedeceGodine !== undefined && (
            <p className="razlog">
              {t.obriv.odSljedeceGodine}
              <Izvor izvor={obriv.skok.doprinosiOdSljedeceGodine} />
            </p>
          )}
        </>
      )}
    </section>
  )
}
