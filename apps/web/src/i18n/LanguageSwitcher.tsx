import { useState } from 'react'
import { useI18n } from './context.tsx'
import { LOCALE_CODES, LOCALE_NAMES, LOCALES } from './locale.ts'

/**
 * Перемикач мови інтерфейсу — три короткі сегменти: UA · HR · EN.
 *
 * Три видимі варіанти, а не розкривний список: змінити мову — один клік, а
 * не два. Під виглядом сегментів — рідна група радіокнопок у `fieldset`: таб
 * приводить у групу, стрілки перебирають мови, а читалка екрана називає і
 * групу, і «1 з 3».
 *
 * На очах лише код мови, щоб шапка не розпиралася. Читалка ж чує повну назву
 * мовою самої мови (`lang` на мітці), а миша бачить її в підказці.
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
      <div className="jezik__izbor">
        {LOCALES.map((kandidat) => (
          <label
            key={kandidat}
            className="jezik__opcija"
            lang={kandidat}
            title={LOCALE_NAMES[kandidat]}
          >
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
            <span className="jezik__kod" aria-hidden="true">
              {LOCALE_CODES[kandidat]}
            </span>
            <span className="vizualno-skriveno">{LOCALE_NAMES[kandidat]}</span>
          </label>
        ))}
      </div>
      <p className="vizualno-skriveno" role="status">
        {promijenjeno ? t.jezik.promjena(LOCALE_NAMES[locale]) : ''}
      </p>
    </fieldset>
  )
}
