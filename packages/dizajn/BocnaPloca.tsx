import { type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react'

/**
 * Ширина, з якої параметри стоять поруч із результатом, а не висувною панеллю.
 * Та сама межа, що й у `osnova.css`: там вона вирішує розкладку, тут — поведінку.
 */
const SIROKI_ZASLON = '(min-width: 62rem)'

/**
 * Бокова панель параметрів.
 *
 * Один і той самий `<dialog>` на будь-якій ширині. На широкому екрані він
 * стоїть відкритим у потоці сторінки — звичайна бічна колонка. На вузькому
 * закритий, а кнопка відкриває його модально: висувна панель, за якою
 * сторінка недоступна. Модальність дає сам браузер — пастку фокуса, Escape,
 * тло, повернення фокуса на кнопку, — тож власних обробників для цього немає.
 *
 * Елемент не перемонтовується при зміні ширини, лише перемикає режим. Інакше
 * разом із ним губився б і стан полів усередині: набрана назва міста,
 * розгорнуті секції.
 *
 * Відкритим на широкому екрані він стає атрибутом `open`, а не `show()`:
 * `show()` переводить фокус у діалог, і сторінка щоразу при завантаженні
 * стрибала б до першого поля панелі.
 */
export const BocnaPloca = ({
  naslov,
  otvori,
  zatvori,
  children,
}: {
  /** Заголовок панелі — і назва діалогу для зчитувача екрана. */
  readonly naslov: string
  /** Підпис кнопки, що відкриває панель на вузькому екрані. */
  readonly otvori: string
  /** Доступна назва кнопки закриття. */
  readonly zatvori: string
  readonly children: ReactNode
}) => {
  const dijalog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const naslovId = `${id}-naslov`
  const [otvoreno, postaviOtvoreno] = useState(false)

  useLayoutEffect(() => {
    const element = dijalog.current
    if (element === null) return

    const siroki = window.matchMedia(SIROKI_ZASLON)

    const uskladi = () => {
      if (siroki.matches) {
        // Модальний лишатися не може: на широкому екрані він — колонка.
        if (element.matches(':modal')) element.close()
        element.setAttribute('open', '')
      } else {
        element.close()
        element.removeAttribute('open')
      }
      postaviOtvoreno(false)
    }

    // Клік по тлу модальної панелі влучає в сам `<dialog>`: його вміст
    // заповнює рамку цілком, тож будь-який клік усередині має іншу ціль.
    const klikPoTlu = (dogadaj: MouseEvent) => {
      if (dogadaj.target === element && element.matches(':modal')) element.close()
    }

    uskladi()
    siroki.addEventListener('change', uskladi)
    element.addEventListener('click', klikPoTlu)

    return () => {
      siroki.removeEventListener('change', uskladi)
      element.removeEventListener('click', klikPoTlu)
    }
  }, [])

  return (
    <>
      <button
        type="button"
        className="bocna__otvori"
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
          // Закрити колонку на широкому екрані нічим, крім Escape у браузері,
          // що трактує його й для немодального діалогу. Колонка повертається.
          if (window.matchMedia(SIROKI_ZASLON).matches) {
            dijalog.current?.setAttribute('open', '')
          }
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
