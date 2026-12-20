import { useState } from 'react'
import { useI18n } from './context.tsx'
import { LOCALE_NAMES, LOCALES } from './locale.ts'

/**
 * Перемикач мови інтерфейсу.
 *
 * Три мови — три видимі варіанти, а не розкривний список: усі назви на очах
 * одразу, і змінити мову — один клік, а не два. Під виглядом сегментів —
 * рідна група радіокнопок у `fieldset`: таб приводить у групу, стрілки
 * перебирають мови, а читалка екрана називає і групу, і «1 з 3». Свій віджет
 * із `div` довелося б навчати всьому цьому наново.
 *
 * Кожен варіант несе власний `lang`, тож читалка вимовляє «Hrvatski»
 * хорватським голосом, а не по буквах поточною мовою сторінки. Значок глобуса —
 * для того, хто не читає жодної з трьох назв: він упізнається без слів.
 */
export const LanguageSwitcher = () => {
  const { locale, setLocale, t } = useI18n()
  // Область `status` мусить бути в розмітці ще до зміни, інакше читалка її не
  // помітить. До першого перемикання вона порожня — оголошувати мову тому,
  // хто щойно відкрив сторінку, нема про що.
  const [promijenjeno, postaviPromijenjeno] = useState(false)

  return (
    <fieldset className="jezik">
      <legend className="vizualno-skriveno">{t.jezik.oznaka}</legend>
      <svg className="jezik__znak" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="7.5" />
        <path d="M2.5 10h15M10 2.5c2.2 2.1 3.2 4.6 3.2 7.5s-1 5.4-3.2 7.5M10 2.5C7.8 4.6 6.8 7.1 6.8 10s1 5.4 3.2 7.5" />
      </svg>
      <div className="jezik__izbor">
        {LOCALES.map((kandidat) => (
          <label key={kandidat} className="jezik__opcija" lang={kandidat}>
            <input
              type="radio"
              name="jezik"
              value={kandidat}
              checked={locale === kandidat}
              onChange={() => {
                setLocale(kandidat)
                postaviPromijenjeno(true)
              }}
            />
            <span>{LOCALE_NAMES[kandidat]}</span>
          </label>
        ))}
      </div>
      <p className="vizualno-skriveno" role="status">
        {promijenjeno ? t.jezik.promjena(LOCALE_NAMES[locale]) : ''}
      </p>
    </fieldset>
  )
}
