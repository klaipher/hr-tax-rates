import { type ReactNode, type RefObject, useEffect, useId, useRef, useState } from 'react'

/**
 * Панель параметрів — модалка на весь екран за кнопкою «три риски» в шапці.
 *
 * Параметри задають раз, а дивляться весь час на картки, тож постійного місця
 * на сторінці вони не займають. Кнопка й панель стоять у різних місцях
 * розмітки — кнопка в шапці, панель поруч із результатом, — тому спільний
 * стан живе в хуку `useBocnaPloca`, а не в одному компоненті.
 *
 * Модальність дає сам `<dialog>`: пастку фокуса, Escape, тло, повернення
 * фокуса на кнопку. Закрита панель не розмонтовується: разом із нею губився б
 * стан полів усередині — набрана назва міста, розгорнуті секції.
 */
export interface StanjePloce {
  readonly dijalog: RefObject<HTMLDialogElement | null>
  readonly id: string
  readonly otvoreno: boolean
  readonly postaviOtvoreno: (otvoreno: boolean) => void
}

export const useBocnaPloca = (): StanjePloce => {
  const dijalog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [otvoreno, postaviOtvoreno] = useState(false)
  return { dijalog, id, otvoreno, postaviOtvoreno }
}

/**
 * Кнопка в шапці. Самі три риски, без підпису: упізнаються без слів, а назву
 * для читалки й підказку дає `aria-label` / `title`.
 *
 * `skrito` — на сторінці, де параметрів не міняють, кнопці нема чого
 * пропонувати.
 */
export const GumbPloce = ({
  ploca,
  oznaka,
  skrito = false,
}: {
  readonly ploca: StanjePloce
  readonly oznaka: string
  readonly skrito?: boolean
}) => (
  <button
    type="button"
    className="bocna__otvori"
    hidden={skrito}
    aria-label={oznaka}
    title={oznaka}
    aria-haspopup="dialog"
    aria-controls={ploca.id}
    aria-expanded={ploca.otvoreno}
    onClick={() => {
      ploca.dijalog.current?.showModal()
      ploca.postaviOtvoreno(true)
    }}
  >
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h13" />
    </svg>
  </button>
)

export const BocnaPloca = ({
  ploca,
  naslov,
  zatvori,
  skrito = false,
  children,
}: {
  readonly ploca: StanjePloce
  /** Заголовок панелі — і назва діалогу для зчитувача екрана. */
  readonly naslov: string
  /** Доступна назва кнопки закриття. */
  readonly zatvori: string
  /** Закрити відкриту панель — коли сторінка, де вона потрібна, зникла. */
  readonly skrito?: boolean
  readonly children: ReactNode
}) => {
  const { dijalog, id, postaviOtvoreno } = ploca
  const naslovId = `${id}-naslov`

  useEffect(() => {
    if (skrito) dijalog.current?.close()
  }, [skrito, dijalog])

  return (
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
        <div className="bocna__vmist">{children}</div>
      </div>
    </dialog>
  )
}
