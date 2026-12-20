import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Той самий механізм, що в сусідньому застосунку, з однією різницею: цей
// живе в підкаталозі сайту, а не в корені. Тому базовий шлях приходить
// змінною цілком — воркфлоу складає його з шляху Pages і назви каталогу.
const { BASE_PATH, JEDAN_FAJL } = process.env
const base = BASE_PATH ?? '/'

// Другий режим збірки: усе в одному файлі. Сторінка без бекенда й без
// мережевих запитів — ставки, межі й реєстр громад лежать у бандлі, — тож
// каталог із трьох файлів існує лише тому, що так усталено. Об'єктне сховище
// на кшталт R2 роздає ключі, а не сайт: там один файл без сусідів і без
// відносних шляхів переживає будь-яку розкладку відра.
const jedanFajl = JEDAN_FAJL === '1'

const escapeRegExp = (tekst: string) => tekst.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// `</script>` усередині рядка в коді закрив би тег раніше за парсер, а не за
// JS. Екранований слеш нічого не змінює для JS і розриває послідовність для
// HTML — те саме роблять збирачі, коли вбудовують код у розмітку.
const bezZatvaranjaTaga = (kod: string) => kod.replace(/<\/(script|style)/gi, '<\\/$1')

// Vite позначає маркером порядок стилів і знімає його у власному пізнішому
// хуку — до якого вбудований стиль уже не доживає. Знімається тут: без цього
// у файлі лишається `/*$vite$:1*/`, єдина відмінність від звичайної збірки.
const BILJEG_REDOSLIJEDA = /\/\*\$vite\$:\d+\*\//g

const KRAJ_TIJELA = '</body>'

const dekodiraj = (izvor: string | Uint8Array) =>
  typeof izvor === 'string' ? izvor : new TextDecoder().decode(izvor)

/**
 * Вбудовує єдиний чанк і єдиний стиль у розмітку й прибирає їх із бандлу.
 *
 * Заміна йде через функцію, а не через рядок: у мінімізованому React повно
 * `$$typeof`, а `String.prototype.replace` читає `$$` у рядку заміни як
 * керівну послідовність і мовчки псує код.
 */
const ugradiSve = (): Plugin => ({
  name: 'hr-tax:jedan-fajl',
  enforce: 'post',
  generateBundle(_opcije, bundle) {
    const stavke = Object.values(bundle)
    const html = stavke.find((stavka) => stavka.fileName.endsWith('.html'))
    if (html === undefined || html.type !== 'asset') {
      throw new Error('Збірка одним файлом не знайшла index.html у бандлі')
    }

    let razmetka = dekodiraj(html.source)

    for (const stavka of stavke) {
      if (stavka === html) continue

      const naziv = escapeRegExp(stavka.fileName)

      if (stavka.type === 'chunk') {
        const tag = new RegExp(`\\s*<script[^>]*\\bsrc="[^"]*${naziv}"[^>]*>\\s*</script>`)
        if (!tag.test(razmetka) || !razmetka.includes(KRAJ_TIJELA)) {
          throw new Error(`Розмітка не посилається на чанк ${stavka.fileName}`)
        }
        // Тег переїжджає з `<head>` у кінець `<body>`, а не вбудовується на
        // місці. Vite ставить його в голову, і модульному скрипту це байдуже —
        // модуль відкладений за визначенням. Вбудований класичний скрипт
        // виконується там, де стоїть, тобто до того, як браузер дочитає
        // розмітку до `#root`, — і застосунок падає на порожньому кореневому
        // елементі. Ціна `file://` — саме цей переїзд.
        const kod = bezZatvaranjaTaga(stavka.code)
        razmetka = razmetka.replace(tag, '')
        razmetka = razmetka.replace(
          KRAJ_TIJELA,
          () => `  <script>${kod}</script>\n  ${KRAJ_TIJELA}`,
        )
      } else if (stavka.fileName.endsWith('.css')) {
        const tag = new RegExp(`<link[^>]*\\bhref="[^"]*${naziv}"[^>]*>`)
        if (!tag.test(razmetka)) {
          throw new Error(`Розмітка не посилається на стиль ${stavka.fileName}`)
        }
        const stil = bezZatvaranjaTaga(dekodiraj(stavka.source))
          .replace(BILJEG_REDOSLIJEDA, '')
          .trim()
        razmetka = razmetka.replace(tag, () => `<style>${stil}</style>`)
      } else {
        throw new Error(
          `Збірка одним файлом лишила зовнішній ресурс ${stavka.fileName}: вбудувати його нема куди`,
        )
      }

      delete bundle[stavka.fileName]
    }

    html.source = razmetka
  },
})

export default defineConfig({
  base: jedanFajl ? './' : base,
  plugins: jedanFajl ? [react(), ugradiSve()] : [react()],
  build: jedanFajl
    ? {
        outDir: 'dist-single',
        // Мапа джерел важить уп'ятеро більше за сам застосунок, а вбудувати
        // її нема куди: окремий файл поруч — це вже не один файл.
        sourcemap: false,
        cssCodeSplit: false,
        // Асети менші за ліміт Vite вбудовує сам; нескінченність знімає ліміт,
        // і плагінові лишається тільки код і стилі. Якщо колись з'явиться
        // шрифт чи картинка, вони приїдуть у розмітку як `data:`, а не файлом.
        assetsInlineLimit: Number.POSITIVE_INFINITY,
        // `modulepreload` тягнув би тегом файл, якого вже не буде.
        modulePreload: false,
        rollupOptions: {
          output: {
            // IIFE замість модуля — щоб файл відкривався і з `file://`, де
            // браузер відмовляє модульним скриптам через CORS. Заразом це
            // вимикає розбиття на чанки, тож один файл на виході — вимога
            // формату, а не збіг.
            format: 'iife',
          },
        },
      }
    : {
        outDir: 'dist',
        sourcemap: true,
      },
})
