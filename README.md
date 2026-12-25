# Ginko Web for Obsidian (archived)

An Obsidian plugin that converts a vault into Markdown for a Nuxt Content website.

> [!IMPORTANT]
> **This project is archived and not maintained.** We published the code so others can use and change it. There are no updates, no security fixes and no support. For current work on Nuxt content, see [lupinum-dev/ginko](https://github.com/lupinum-dev/ginko).

> [!CAUTION]
> **Processing deletes files.** "Ginko Process" empties `content/` and `public/_assets/` in the website folder and builds them again from the vault. Keep nothing there that exists only there. Commit your website to Git and back up your vault first.

## What it does

- Watches the vault and writes changed notes to `content/<language>/…` in the website.
- Copies files from `_assets/` folders to `public/_assets/` and names them by content hash.
- Rewrites image, video, audio, download and note links to components.
- Converts block syntax, such as tabs and callouts, to [MDC](https://content.nuxt.com/docs/files/markdown) components.
- Supports several languages, with translated folder names from `_meta.md`.

It does not include the Vue components. Your website must provide them (see [Components](#components)).

## Install

You need Node.js and pnpm. Last checked with Node.js 24 and pnpm 11.

```bash
pnpm install
pnpm run build
```

Copy `main.js`, `manifest.json` and `styles.css` to `<vault>/.obsidian/plugins/ginko-web/`. Then enable **Ginko Web** in Obsidian under **Settings → Community plugins**.

The plugin needs the desktop app because it writes files outside the vault.

## Set up

In **Settings → Ginko Web**:

1. **Framework:** choose any entry. The output is always for Nuxt; the other frameworks in the list were never finished.
2. **Language:** one language (always `en`), or a main language plus others.
3. **Path:** your website folder. It must contain a `package.json`. "Standard" means the folder two levels above the vault.
4. **Content (optional):** folders and files to ignore, such as `private, templates`.

Then click **Ginko Process** (upload icon) in the left ribbon for the first full build. After that, the plugin processes changes as you save.

## Vault structure

```text
docs/
├── _meta.md                      slug__en: docs, slug__de: doku
├── _assets/
│   └── photo.png
└── 1. Intro - a1b2c3d4+/         number, title, 8-character ID, plus sign
    ├── Intro__en.md
    └── Einleitung__de.md
```

`Intro__en.md` becomes `content/en/docs/1.intro-a1b2c3d4.md`.

## Syntax

````md
![Alt text](docs/_assets/photo.png)

[Another note](docs/2.%20Next%20-%20b2c3d4e5+/Next__en.md)

==highlighted==

::note
--title A title
Text
::

::tabs
--tab First
Text
--tab Second
Text
::

::steps
--step First step
Text
::

::layout
--col
Left
--col
Right
::
````

Callout types include `note`, `info`, `tip`, `warning` and `danger`. There are also `::quiz`, `::file-tree` and `::snippet` blocks. The tests in `tests/` show more examples.

## Components

The output uses these components. Add the ones you need to your website, for example in `components/content/`:

| Syntax | Components |
|---|---|
| Links | `ginko-link` |
| Assets | `ginko-image`, `ginko-video`, `ginko-audio`, `ginko-download` |
| Callouts | `ginko-callout` |
| Tabs | `ginko-tabs`, `ginko-tab` |
| Steps | `ginko-steps`, `ginko-step` |
| Layout | `ginko-layout`, `ginko-column`, `ginko-center` |
| Quiz | `ginko-quiz` |
| Snippets | `ginko-snippet`, `ginko-snippet-source` |
| File tree | `ginko-file-tree` |

`ginko-link` gets a path with the note's ID, such as `/docs/b2c3d4e5`. Your website must find the page for that ID.

## Known limits

- Wiki links (`[[Note]]`) and embeds (`![[image.png]]`) are not converted. In Obsidian, turn off **Files and links → Use [[Wikilinks]]** and set **New link format** to **Absolute path in vault**.
- Asset paths must be the full path from the vault root.
- Dependencies were last updated in December 2026. Known advisories remain, mostly in development tools.

## Development

```bash
pnpm test
```

## License

[MIT](LICENSE) © 2025 Lupinum OG
