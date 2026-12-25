# Ginko for Obsidian (archived)

An Obsidian plugin that converts a vault into Markdown for a Nuxt website. This is version **0.1.11**.

> [!IMPORTANT]
> **This project is archived and not maintained.** We published the code so others can use and change it. There are no updates, no security fixes and no support. For current work on Nuxt content, see [lupinum-dev/ginko](https://github.com/lupinum-dev/ginko).

> [!CAUTION]
> **"Reset and Resync" deletes files.** It empties `content/` and `public/_assets/` in the website folder and builds them again from the vault. Keep nothing there that exists only there. Commit your website to Git and back up your vault first.
>
> **Image compression changes your vault.** It overwrites images and can rename them to another format. By default it first copies the originals to `_originals/`.

## Versions

| Version | Plugin ID | Where |
|---|---|---|
| 0.1.11 | `ginko` | this branch, tag [`0.1.11`](https://github.com/lupinum-dev/ginko-obsidian/tree/0.1.11) |
| 0.0.6 | `ginko-web` | tag [`0.0.6`](https://github.com/lupinum-dev/ginko-obsidian/tree/0.0.6) |

They are separate code bases with different syntax and output. Both are under the MIT license.

## Install

You need Node.js and pnpm. Last checked with Node.js 24 and pnpm 11.

```bash
pnpm install
pnpm run build
```

Copy `dist/main.js` and `manifest.json` to `<vault>/.obsidian/plugins/ginko/`. Then enable **Ginko** in Obsidian under **Settings → Community plugins**.

The plugin needs the desktop app because it writes files outside the vault.

## Set up

In **Settings → Ginko**:

1. **Framework:** keep "Ginko". The other entries were never finished.
2. **Target Path Mode:** your website folder. It must contain a `package.json`. "Standard" means the folder two levels above the vault.
3. **Core Locale Settings:** the default language and all supported languages.
4. **Only Copy Published Files:** on by default. Only notes with `published: true` in the frontmatter are converted.

Run the command **Reset and Resync** for the first full build. Turn on **Enable Live Sync** to convert changes as you save.

## Vault structure

A folder name that ends with `+` holds one note in all its languages. `__en` and `__de` mark the language. `_meta.md` sets translated folder names with `slug`, `slug__en` and `slug__de`.

```text
docs/
├── _meta.md
├── _assets/
│   └── photo.png
└── 1. Intro+/
    ├── Intro__en.md
    └── Einleitung__de.md
```

Folders named `_work`, `_drafts`, `_temp` and `_originals` are ignored by default.

## Syntax

Blocks start with `::name` and end with `::`. Parts inside a block start with `--name`.

```md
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
```

This becomes [MDC](https://content.nuxt.com/docs/files/markdown):

```md
::ginko-callout{type="note" title="A title"}
Text
::

::ginko-tabs
:::ginko-tab{label="First"}
Text
:::
:::ginko-tab{label="Second"}
Text
:::
::
```

- **Blocks:** callouts (`note`, `info`, `tip`, `warning`, `danger`, `quote`, `question`), `tabs`, `steps`, `layout`, `cards`, `cards-image`, `gallery`, `before-after`, `snippet` and `quiz`.
- **Nuxt UI blocks:** `nuxtui-accordion`, `nuxtui-cards`, `nuxtui-field`, `nuxtui-fields`, `nuxtui-steps`, `nuxtui-tabs`.
- **Media:** Markdown images, audio and video become `ginko-image`, `ginko-audio` and `ginko-video`.
- **Unknown blocks** pass through unchanged, so your website can add its own components.

The tests in `src/frameworks/ginko/modifiers/__tests__/` show input and output for the blocks.

The plugin does not include the Vue components. Your website must provide them.

## Reuse without Obsidian

The conversion of a note's content does not need Obsidian. Start with `GinkoContentConverter` in `src/frameworks/ginko/content-converter.ts`. File access, file watching and settings are in `src/core/`, `src/main.ts` and `src/settings.ts`.

## Known limits

- Wiki links (`[[Note]]`) and embeds (`![[image.png]]`) are not converted. In Obsidian, turn off **Files and links → Use [[Wikilinks]]**.
- `tsc` reports type errors in some files. The build and the tests do not depend on them.
- We did not test this build inside the Obsidian app.

## Development

```bash
pnpm test
```

## License

[MIT](LICENSE) © 2025 Lupinum OG. Bundled libraries keep their own licenses.
