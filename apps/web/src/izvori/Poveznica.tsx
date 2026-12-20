import type { ReactNode } from 'react'
import { tekst } from './tekst.ts'

/**
 * Посилання на текст джерела за межами сайту.
 *
 * Зовнішність позначена двічі: стрілкою назовні для ока і словами в назві
 * посилання для зчитувача екрана. Стрілка — SVG тієї самої товщини лінії, що
 * й решта значків, а не символ шрифту, і прихована від зчитувача.
 *
 * `naziv` — повна назва цілі (акт зі статтею, видавець із публікацією).
 * Видимий текст посилання коротший, бо назва акта вже стоїть у заголовку
 * групи; проте в доступну назву вона повертається, бо посиланням «čl. 19»
 * поза контекстом скористатися не можна.
 */
export const Poveznica = ({
  url,
  naziv,
  children,
}: {
  readonly url: string
  readonly naziv: string
  readonly children: ReactNode
}) => (
  <a
    className="izvori-poveznica"
    href={url}
    target="_blank"
    rel="noreferrer"
    aria-label={`${naziv} — ${tekst.vanjskaPoveznica}`}
  >
    {children}
    <svg
      className="izvori-poveznica__znak"
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5.5 10.5 10.5 5.5M6.5 5.5h4v4" />
    </svg>
  </a>
)
