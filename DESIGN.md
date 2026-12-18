# Design

Direction: [Seline Analytics](https://styles.refero.design/style/7967c6d9-e50c-42b5-b4d1-74003ba41781) on Refero Styles ("Quiet analyst's desk on warm paper").

The reference is a calm editorial analytics page: warm paper, one blue accent, hairline borders, and headings set at a normal weight. This file records the rules we actually use. The components are ours. Footer structure follows the directory pattern at [footer.design](https://footer.design): link columns, a newsletter band, then a legal line. The newsletter band follows the plain call-to-action pattern at [cta.gallery](https://cta.gallery): one heading, one sentence, one field, one button. No scroll shaders. No looping animation.

## What we changed from the reference

- Display type is Inter, not Roobert. Roobert is a proprietary face. Figures use JetBrains Mono.
- The reference cyan `#3ba6f1` fails WCAG AA for white text and for text on the paper. Links and the filled button use `#0369a1` (white text, about 5.9:1). On the dark theme the accent is `#7dd3fc` with near-black text.
- `#a8a29e` is not used for text. It fails AA on the paper. Secondary text is `#44403c`. Captions are `#57534e`.
- President bands stay blue and red at low opacity. They mark who held office. They are not a brand color.
- No mascot and no drop shadow. Structure is the 1px border.
- Light is the default. Dark uses the same stone scale, inverted.

## Color

Light (default)

| Role | Value | Use |
| --- | --- | --- |
| Canvas | `#fafaf9` | Page background |
| Card | `#ffffff` | Cards, inputs |
| Border | `#e8e6e5` | Hairline on cards, nav, tables, inputs |
| Border strong | `#d6d3d1` | Hover and separators |
| Ink | `#0c0a09` | Headings |
| Body | `#44403c` | Paragraphs |
| Caption | `#57534e` | Source lines, axis captions |
| Accent | `#0369a1` | Links, filled button |
| Accent pressed | `#075985` | Button hover |
| On accent | `#ffffff` | Text on the filled button |

Dark

| Role | Value | Use |
| --- | --- | --- |
| Canvas | `#1c1917` | Page background |
| Card | `#292524` | Cards |
| Border | `#44403c` | Hairlines |
| Ink | `#fafaf9` | Headings |
| Body | `#d6d3d1` | Paragraphs |
| Caption | `#a8a29e` | Source lines. This gray passes AA on the dark canvas. |
| Accent | `#7dd3fc` | Links, filled button |
| On accent | `#0c0a09` | Text on the filled button |

Chart fills and lines are separate from the accent. Each one passes 3:1 against both canvases (most pass 4.5:1). The light set is `#44403c`, `#1d4ed8`, `#1e3a8a`, `#0f766e`, `#4338ca`, `#b45309`, `#9a3412`, `#57534e`. The dark set is the lighter pair of the same hues.

## Type

Inter for text. JetBrains Mono for figures, with tabular numbers.

| Role | Size | Weight | Line height | Tracking |
| --- | --- | --- | --- | --- |
| Home title | 36px, 48px from 640px | 400 | 1.15 | -0.02em |
| Page title | 30px, 36px from 640px | 400 | 1.2 | -0.02em |
| Section | 24px | 400 | 1.25 | -0.015em |
| Body | 16px | 400 | 1.6 | 0 |
| Table and UI | 14px | 400 | 1.5 | 0 |
| Caption | 12px | 400 | 1.45 | 0 |

Do not set headings at 600 or 700. Size carries the hierarchy.

## Spacing and shape

Base unit 4px. Content width 1200px.

| Use | Value |
| --- | --- |
| Page padding | 16px, 24px from 640px |
| Section gap | 64px, 96px from 640px |
| Card padding | 24px |
| Stack gap | 8px |
| Card radius | 10px |
| Input radius | 6px |
| Button radius | pill |

## Components

- Card: white surface, 1px border, 10px radius, no shadow.
- Filled button: accent background, one per band. Outline button for everything else.
- Tables: hairline row borders, mono figures, numeric columns aligned right.
- Charts: one component. Unit caption on the axis. Tooltip shows the series name, the exact value, and the unit. No draw animation. President bands when the chart already uses them. Under every chart: publisher, direct link, data vintage, and the date retrieved.
- Footer: page links, publishers, a short note, then the newsletter band, then the legal line.
- Newsletter: the heading "Stat of the week", one sentence, an email field, and Sign up.
- Home does not open on a chart. It states what the site is, then lists the sections.

## Copy

Customer-facing sentences do not use em dashes or en dashes. Ranges use "to".
