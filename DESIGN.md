# Design

Direction B: Our World in Data and Financial Times charts, anchored to [Monocle](https://styles.refero.design/style/9165ecb1-f068-4093-8783-1f3c98898b8a) on Refero Styles ("Quality broadsheet on cream paper").

The reference is a print broadsheet brought to the web: warm paper, serif headlines with tight tracking, uppercase eyebrows, hairline rules, and almost no radius or shadow. This site keeps that rhythm for a neutral data page. Monocle's signal yellow is dropped. One deep slate accent is reserved for links, the filled button, and chart hover. Charts follow the OWID and FT habit: a dotted horizontal grid, a crisp baseline, direct labels when they fit, and a source line under every chart. Color identifies a series. It does not identify a party, and it does not mean good or bad.

## What we changed from the reference

- Display type is Source Serif 4, not Plantin. Plantin is proprietary. The reference names Source Serif as a free substitute. Body, navigation, and controls use Inter. Figures, eyebrows, and source captions use JetBrains Mono with tabular numbers.
- Signal yellow `#ffc500` is not used. The accent is deep slate `#3a5a8c`.
- Desk blue `#64d5ff` is not used.
- The canvas is `#fff8f0`, warmer than the reference newsprint `#fdfcf3`. Cards are `#ffffff`. The secondary editorial surface is `#fdfbe4`.
- Caption gray on this palette is `#66605a`, which clears WCAG AA on the paper and on white. The reference `#6e6e6e` is not used.
- President terms are thin vertical rules in `#c7bdb2`, with a mono surname at the top of the term. Blue and red party bands are not used.
- Series colors are a muted Tableau 10 set. A second, lighter set is used on the dark canvas so the same hues stay readable.
- Radius is 0px to 2px. Structure is the 1px rule. There is no drop shadow.
- Motion plays once when a block enters the view. It does not loop. `prefers-reduced-motion: reduce` renders the final state with no animation and no transition.
- Light is the default. Dark uses the same editorial roles on a warm near-black canvas.

## Color

Light (default)

| Role | Value | Use |
| --- | --- | --- |
| Canvas | `#fff8f0` | Page background |
| Card | `#ffffff` | Cards, inputs, chart plots |
| Secondary surface | `#fdfbe4` | Latest-update strip, elevated editorial blocks |
| Hairline | `#e0d6cc` | Rules, gridlines, input outlines |
| Hairline strong | `#cfc3b6` | Hover rules |
| Ink | `#1a1a1a` | Headlines, chart baseline |
| Body | `#333333` | Paragraphs |
| Caption | `#66605a` | Eyebrows, source lines, axis captions |
| Term rule | `#c7bdb2` | President term markers |
| Accent | `#3a5a8c` | Links, filled button, chart hover |
| Accent pressed | `#2c476f` | Button hover |
| On accent | `#ffffff` | Text on the filled button |

Dark

| Role | Value | Use |
| --- | --- | --- |
| Canvas | `#161410` | Page background |
| Card | `#221f1b` | Cards, chart plots |
| Secondary surface | `#2a261f` | Elevated blocks |
| Hairline | `#3c342c` | Rules and gridlines |
| Ink | `#f6f1ea` | Headlines, chart baseline |
| Body | `#d9d1c7` | Paragraphs |
| Caption | `#c8bfb4` | Source lines. This gray passes AA on the dark canvas. |
| Term rule | `#8a7d72` | President term markers |
| Accent | `#a9c0e0` | Links, filled button, chart hover |
| On accent | `#161410` | Text on the filled button |

### Series

Categorical palette, Tableau 10 muted, in order. These colors name a series. They are not a scale of good to bad, and red paired with green is not used for that meaning.

| Order | Light | Dark |
| --- | --- | --- |
| 1 | `#4E79A7` | `#7BA3D0` |
| 2 | `#F28E2B` | `#F5B06A` |
| 3 | `#76B7B2` | `#9DCFCB` |
| 4 | `#59A14F` | `#8FCB86` |
| 5 | `#EDC948` | `#E6C85A` |
| 6 | `#B07AA1` | `#D4A8CC` |

Two further Tableau 10 neutrals cover an eighth and ninth series when a stack needs them: `#9C755F` and `#BAB0AC` in light, `#C4A484` and `#C8C0B8` in dark. Known electricity series keep a stable slot: coal, natural gas, nuclear, hydro, wind, solar, then petroleum and other.

Yellow, orange, and teal are light on cream paper. They are still the specified series colors. Stacked areas read as fills. End labels are omitted when a line color or a crowd of series would make the label hard to read, and the legend remains.

## Type

Source Serif 4 for page titles and editorial headlines. Inter for body, navigation, and controls. JetBrains Mono for figures, for uppercase eyebrows, and for source captions. Mono and figures use `tabular-nums`.

| Role | Face | Size | Weight | Line height | Tracking |
| --- | --- | --- | --- | --- | --- |
| Home title | Source Serif 4 | 40px, 48px from 640px | 400 | 1.20 | -0.02em |
| Page title | Source Serif 4 | 32px, 40px from 640px | 400 | 1.20 | -0.02em |
| Section | Source Serif 4 | 24px | 400 | 1.25 | -0.02em |
| Body | Inter | 16px | 400 | 1.6 | 0 |
| Table and UI | Inter | 14px | 400 | 1.5 | 0 |
| Eyebrow | JetBrains Mono | 13px | 400 | 1.4 | 0.075em, uppercase |
| Caption | JetBrains Mono | 12px | 400 | 1.45 | 0 |

Do not set editorial headlines at 600 or 700. Size and the serif carry the hierarchy.

## Spacing and shape

Base unit 4px. Content width 1200px.

| Use | Value |
| --- | --- |
| Page padding | 16px, 24px from 640px |
| Section gap | 48px, 80px from 640px |
| Card padding | 16px, 24px from 640px |
| Stack gap | 8px |
| Radius | 0px to 2px |
| Rule | 1px hairline |
| Shadow | none |

## Charts

One line chart and one stacked chart. Both read the shared theme.

- Horizontal gridlines are dotted `#e0d6cc` (dark: the hairline token). No vertical grid.
- The baseline is a 1.5px rule in the ink color. The y axis has no spine.
- Hover and the active point use the slate accent.
- End-of-line series labels appear when there are three or fewer series, the names are short, the last points are separated, and the viewport is at least 640px wide. Otherwise the legend is the fallback. Stacked charts keep the legend.
- President markers, when the chart already uses them, are vertical rules at the first point of each term. A mono surname sits at the top when the term is wide enough. Narrow screens keep the rules and drop the surnames. The markers are not a claim about cause.
- Under every chart: publisher, direct source link, data vintage, and a Last updated line.
- Lines draw once over 800ms, `cubic-bezier(0.22, 1, 0.36, 1)`. Bars rise once over 600ms on the same curve. Areas fade once over 600ms. Count-up on numbers is not used.

## Page rhythm

- The front page opens with an uppercase mono kicker, a Source Serif 4 title, and a short neutral introduction.
- A Latest update strip shows figures from the saved energy snapshot. It does not invent numbers.
- The sections list is a set of broadsheet rows separated by hairlines: Energy (live, with a sparkline from that snapshot), Data centers (planned), Chips (planned), AI (planned). Planned rows have a status word and no chart.
- Other published pages use the same row, with a Live status and no sparkline.
- Energy, sources, and updates use the same type, rules, and section gap. Each keeps its Last updated and Next update line.

## Motion

CSS first, plus one IntersectionObserver helper. Every entrance animation runs once when the block enters the view.

| Element | Motion | Duration | Curve |
| --- | --- | --- | --- |
| Chart line | Draw along the stroke | 800ms | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Chart bar | Rise from the baseline | 600ms | same |
| Stat tile, editorial row | Fade in and rise 6px | 300ms | ease-out |
| Row, card, link hover | Color and rule | 150ms | ease-out |

No looping entrance. A loading spinner may rotate until a request finishes, and it stops under reduced motion. `prefers-reduced-motion: reduce` disables animations and transitions and shows the final values immediately.

## Components

- Card: white surface, 1px hairline, 2px radius, no shadow.
- Filled button: accent background, 2px radius, one per band. Outline button for the rest.
- Tables: hairline row borders, mono figures, numeric columns aligned right.
- Footer: page links, publishers, a short note, then the newsletter band, then the legal line.
- Newsletter: the heading "Stat of the week", one sentence, an email field, and Sign up.

## Copy

Customer-facing sentences do not use em dashes or en dashes. Ranges use "to".
