# Artwork

Discover AI Kids looks like a comic: ink lines, flat bright colours, halftone dots and speech bubbles. Explorers get a bouncy Sunday comic, Innovators a tighter graphic novel. Everything is drawn in code or bundled; nothing is downloaded.

## Lines: light by default

A page where everything has a heavy outline is hard to read. There are three weights, set in `src/lib/design/tokens.css`:

| Use | Line | Colour |
|---|---|---|
| Cards, notes, chips, inputs, Bit's comments | `--w-thin` (1.5 px, or 1 px for Innovators), or none | `--edge-quiet` |
| Things you press: buttons, answers, step cards | `--w-line` (2 px, or 1.5 px) | `--edge` |
| The one main panel or speech bubble on a screen | `--w-bold` (2.5 px, or 2 px) | `--edge` |

- `--shadow-sm`, `--shadow` and `--shadow-lg` are for things that already have a border. `--pop-sm`, `--pop` and `--pop-lg` add a thin outline to things that don't. Both are pale, hard-edged tints; never use a black shadow, because it makes the outline look twice as thick.
- Don't put a line between a coloured picture area and the text beside it. The change of colour is enough.
- Check both themes: in dark mode the ink is pale.

## Paper

Both editions share the same background, set by `--bg` in `src/lib/design/tokens.css`:

| | Background | Cards |
|---|---|---|
| Light | Paper white `#f8f9fd` | White `#ffffff` |
| Dark | Ocean navy `#0a1c38` | `#14305a` |

The iPad's launch screen uses the same two colours, from `src-tauri/gen/apple/Assets.xcassets/LaunchBackground.colorset`. If you change `--bg`, change them too, or the app will flash as it opens.

## The opening

`Intro.svelte` letters the app's name for about two and a half seconds when the app starts. It is silent on purpose: the first screen, and Bit's first words, wait until it has gone. A tap or a key skips it, a page reload doesn't repeat it, and with reduced motion the name simply appears.

## Building blocks

| Piece | What it does |
|---|---|
| `.panel-art` (`base.css`) | Coloured comic panel with rays and halftone. Set `--c` for the colour and `--ray-x` / `--ray-y` for the centre. |
| `Scene.svelte` | 16 drawn backdrops. `sceneFor(moduleId)` picks one for a World or Lab. |
| `ComicArt.svelte` | Turns one to three emoji into big tilted stickers. |
| `SpeechBubble.svelte` | Bubble with a tail on the `left`, `top` or `bottom`, or `none`. |
| `Burst.svelte` | Spiky sound effect ("Yes!"). Use it only to answer something the child did. |
| `Inked.svelte` | Gives a group of SVG shapes one ink outline round the outside. Use it for objects drawn from several shapes. |
| `Bit.svelte` | Bit, with every mood, hat and antenna. |
| `visuals/parts/Figure.svelte` | Frame for a concept picture the child can poke: the drawing, its controls, and a line saying what happened. |

`ShapeHunt` has no ink lines on purpose: its shapes must have plain colour edges, because finding edges is the lesson.

## Lettering

| | Explorers | Innovators |
|---|---|---|
| Titles | Lilita One | Londrina Solid |
| Small headings and labels | Fredoka | Lexend |
| Speech bubbles | Comic Neue Bold | Comic Neue Bold |
| Sound effects | Bangers | Bangers |
| Reading text | Andika | Atkinson Hyperlegible |

Comic lettering is for titles, bubbles and sound effects only, never for lesson text. The **easy-read letters** setting replaces all of it with Atkinson Hyperlegible.

## The pictures (emoji)

Every emoji in the app is drawn by our own colour font, `src/lib/design/comic-emoji.woff2`, so it looks the same on Windows, Mac and iPad. Write emoji as normal text in content and components.

**After using a new emoji, run:**

```sh
npm run art              # draws every picture the app uses and packs the font
npm run art -- --check   # only lists pictures that are missing
```

`src/lib/design/art.test.ts` fails if one is missing. The first run needs Python 3 and sets up its tools in `.tools/art` (git-ignored). The finished font is committed, so building the app doesn't need Python.

How `scripts/art/build_emoji.py` draws a picture:

1. It starts from Microsoft's flat Fluent Emoji, or from our own drawing if there is one.
2. It snaps the colours to one small set of inks.
3. It adds an outline that is slightly heavier at the lower right, then a shadow, halftone dots and a highlight.
4. It stores two colour sets: one for light pages, and one with a pale edge for dark pages.

To change the weight of the outline, edit `OUTER` (round the picture) and `INNER` (between its parts), then run `npm run art`.

**To draw one yourself**, save a 32 × 32 SVG as `scripts/art/originals/<code points>.svg` (for example `1f916.svg` for 🤖). It replaces the Fluent drawing. Shapes only: `path`, `rect`, `circle`, `ellipse` and `g`, with plain fills. Leave out the outline, because the script adds it.

## Licences

Fluent Emoji is under the MIT licence and the fonts are under the SIL Open Font License. Both ask for their notices to travel with the app: they are in `src/lib/licences.txt`, shown to grown-ups under **Privacy and about → Credits and licences**. Add to that file if you add a font or artwork.
