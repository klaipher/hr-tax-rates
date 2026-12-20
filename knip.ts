import type { KnipConfig } from 'knip'

/**
 * Залежності, на які посилається лише CSS.
 *
 * Шрифт спільної мови дизайну під'їжджає з `url()` у `@hr-tax/dizajn`, а не з
 * імпорту в коді. Вбудованого компілятора для звичайного CSS у knip немає —
 * лише для Tailwind, — тож без цього шрифт рахувався б зайвою залежністю.
 * Компілятор перекладає `@import` і `url()` з назвою пакета на імпорти, які
 * knip уже вміє зіставляти з `package.json`. Відносні шляхи й `data:` він
 * пропускає: вони не залежності.
 */
const POSILANJE_IZ_CSS = /@import\s+["']([^"']+)["']|url\(\s*["']?([^"')]+?)["']?\s*\)/g

const izCss = (tekst: string) =>
  [...tekst.matchAll(POSILANJE_IZ_CSS)]
    .map((pogodak) => pogodak[1] ?? pogodak[2] ?? '')
    .filter((put) => /^@?[a-z]/.test(put) && !put.startsWith('data:'))
    .map((put) => `import '${put}'`)
    .join('\n')

const config: KnipConfig = {
  ignoreExportsUsedInFile: true,
  includeEntryExports: true,
  compilers: {
    css: izCss,
  },
  workspaces: {
    '.': {
      entry: ['scripts/*.ts!'],
      // `css` у шаблоні лише тому, що компілятор вище глобальний: без нього
      // knip попереджає, що в корені він нічого не прочитає. Стилів у
      // скриптах немає — шаблон їх просто не виключає.
      project: ['scripts/**/*.{ts,css}!'],
    },
  },
}

export default config
