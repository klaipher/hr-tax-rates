import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

/**
 * Бокова панель параметрів — висувна на будь-якій ширині.
 *
 * Параметри задають раз, а дивляться весь час на картки. Постійна колонка
 * забирала в них третину екрана, тож панель ховається за кнопкою
 * «Параметри» і висувається зліва поверх сторінки. Модальність дає сам
 * браузер — пастку фокуса, Escape, тло, повернення фокуса на кнопку, — тож
 * власних обробників для цього немає. Картки за напівпрозорим тлом
 * перераховуються наживо, поки панель відкрита.
 *
 * Закрита панель не розмонтовується: разом із нею губився б стан полів
 * усередині — набрана назва міста, розгорнуті секції.
 *
 * `skrito` прибирає й кнопку: на сторінці, де параметрів не міняють, їй
 * нема чого пропонувати. Відкрита в цей момент панель закривається.
 */
export const BocnaPloca = ({
  naslov,
  otvori,
  zatvori,
  skrito = false,
  children,
}: {
  /** Заголовок панелі — і назва діалогу для зчитувача екрана. */
  readonly naslov: string
  /** Підпис кнопки, що відкриває панель на вузькому екрані. */
  readonly otvori: string
  /** Доступна назва кнопки закриття. */
  readonly zatvori: string
  /** Сховати панель разом із кнопкою — на сторінці, де параметри не потрібні. */
  readonly skrito?: boolean
  readonly children: ReactNode
}) => {
  const dijalog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const naslovId = `${id}-naslov`
  const [otvoreno, postaviOtvoreno] = useState(false)

  useEffect(() => {
    const element = dijalog.current
    if (element === null) return

    // Клік по тлу влучає в сам `<dialog>`: його вміст заповнює рамку цілком,
    // тож будь-який клік усередині має іншу ціль.
    const klikPoTlu = (dogadaj: MouseEvent) => {
      if (dogadaj.target === element) element.close()
    }

    element.addEventListener('click', klikPoTlu)
    return () => {
      element.removeEventListener('click', klikPoTlu)
    }
  }, [])

  useEffect(() => {
    if (skrito) dijalog.current?.close()
  }, [skrito])

  return (
    <>
      <button
        type="button"
        className="bocna__otvori"
        hidden={skrito}
        aria-haspopup="dialog"
        aria-controls={id}
        aria-expanded={otvoreno}
        onClick={() => {
          dijalog.current?.showModal()
          postaviOtvoreno(true)
        }}
      >
        <svg
          className="bocna__znak"
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        >
          <path d="M2.5 4.5h11M2.5 11.5h11" />
          <circle cx="10.5" cy="4.5" r="1.75" />
          <circle cx="5.5" cy="11.5" r="1.75" />
        </svg>
        {otvori}
      </button>

      <dialog
        ref={dijalog}
        id={id}
        className="bocna"
        aria-labelledby={naslovId}
        onClose={() => {
          postaviOtvoreno(false)
        }}
      >
        <div className="bocna__okvir">
          <div className="bocna__zaglavlje">
            <h2 id={naslovId} className="bocna__naslov">
              {naslov}
            </h2>
            <button
              type="button"
              className="bocna__zatvori"
              aria-label={zatvori}
              onClick={() => dijalog.current?.close()}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              >
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  )
}
