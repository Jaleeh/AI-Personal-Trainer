# UI style

How the app looks and why. [today-screen.html](today-screen.html) is the reference mock-up of the Today screen, in light and dark mode. Once the real screen is in Storybook, Storybook replaces it.

## Principles

- **One question per screen.** The Today screen answers "Am I on track today?" with one number and one sentence.
- **Words before numbers.** Nutrients show a status ("On track", "A little low"). Grams appear only under "Details".
- **Detail on tap.** Anything beyond the headline is one tap away, never on screen by default.
- **Colour has a meaning.** Each nutrient has one colour, used everywhere that nutrient appears. Other colour is for structure, not decoration.

## Layout

- A deep background holds the date, navigation and secondary actions, such as the next training session.
- The day's main information sits on one light card on that background: the calorie arc, the nutrient rows and "Details".
- The calorie arc is a semicircle split into protein, carbs and fat. The number of calories left sits inside it.
- Primary actions, such as "Log a meal", use the card colour so they read as part of the main information.

## Colour

Light mode uses the Aubergine palette and dark mode uses Night stone. The app follows the device setting.

| Token | Use | Light (Aubergine) | Dark (Night stone) |
|---|---|---|---|
| `frame` | Deep background | `#34293B` | `#111315` |
| `frame-raised` | Cards on the background, such as the next session | `#43364B` | `#1F2326` |
| `on-frame` | Text on the background | `#EEE8F1` | `#ECEAE5` |
| `on-frame-muted` | Secondary text on the background | `#BBAFC2` | `#A7ABB0` |
| `bg` | Main card | `#E9E8E6` | `#25292D` |
| `surface` | Rows inside the card | `#F5F4F2` | `#30353A` |
| `ink` | Text on the card | `#24212A` | `#ECEAE5` |
| `muted` | Secondary text on the card | `#5A5660` | `#A7ABB0` |
| `track` | Empty part of the arc | `#D6D3D0` | `#40464C` |
| `protein` | Protein | `#B5653F` | `#D88A63` |
| `carbs` | Carbs | `#6E7F45` | `#A9B46A` |
| `fat` | Fat | `#50688A` | `#8FA3B8` |

These are the design tokens in `apps/web/src/styles/tokens.css`. They are the Tailwind theme, so each token is a utility such as `bg-frame` or `text-ink`, and dark mode sets the same variables to the Night stone values.

## Type

Manrope for all text. Numbers use tabular figures so they line up.

| Token | Use | Size |
|---|---|---|
| `eyebrow` | Small label above a title, such as the app name | 13 px |
| `button` | Button text | 16 px |
| `title` | Screen title | 28 px |

Body text uses the browser default of 16 px. No other text sizes are available.

## Accessibility

- Every text pair passes WCAG AA (4.5:1) in both modes. The lowest is `muted` on `surface` in dark mode, at 5.4:1.
- Every nutrient colour passes 3:1 against the card in both modes, as WCAG requires for chart parts.
- In light mode, protein and carbs are close in lightness, so colour is never the only cue: each nutrient row carries its name and status in words.
- Touch targets are at least 44 px. Motion uses `transform` and `opacity` only, and stops when the device asks for reduced motion.
