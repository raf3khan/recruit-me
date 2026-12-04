# Design system: where we stand and the options

Written 4 Dec 2026 for Rafay. One page. The goal is to keep our own look (soft gradients, the dawn-sky background, rounded cards, one typeface) and make it cheaper to keep consistent in Arabic and English.

## Where it stands today

What works:
- **Tokens.** About 30 CSS variables sit at the top of `src/app/globals.css`: colours, the four gradients (peach, mint, sky, lilac), radii (`--r-sm` to `--r-xl`), two shadows and the font. Light and dark themes are both defined.
- **Classes.** About 60 reusable classes in the same 324-line file cover the whole app: `.card`, `.option`, `.tag`, `.btn-cta`, `.sheet`, `.chips`, `.warnbox`, `.reminder`, `.empty` and so on. New screens can be built almost entirely from them, as this round's email flow was (it added 20 lines of CSS).
- **RTL.** The CSS is logical (`inline-start/end`), and direction icons mirror through `.ico-dir`. The smoke test checks `dir`, the font, sideways scroll and arrow glyphs on every page.

Gaps:
1. **No scales.** The CSS has 22 different font sizes and 39 different `gap`/`padding` values, picked by eye. Nothing names "small text" or "card padding", so screens drift apart.
2. **191 inline `style={{…}}` props** in the components. They repeat the same few layouts (`flex: 1, minWidth: 0`, `display: "block"`, `margin: 0`), and they're where physical CSS slips in (`marginTop`, `paddingLeft`, `textAlign: "left"`).
3. **Untokenised colours.** The error colours `#fde8e6`/`#b42318` and the sticky-foot shadow are hard-coded and have no dark-theme value. The dark theme block is written out twice (once for the system setting, once for the manual switch).
4. **Few React components.** Only ten files live in `src/components`. Patterns like the option row, the sheet with its head, and labelled fields are copied as markup. The sheet's focus handling is hand-written in each place it's used.
5. **No catalogue.** There is no page that shows every component in Arabic and English, so a reviewer finds drift only by walking the app.
6. **Tailwind 4 is installed but not used.** It's in `devDependencies` but never imported. Either use it or remove it.

## Options

**A. Keep hand-written CSS and formalise it.**
- What it involves:
  - Split `globals.css` into `tokens.css` and `components.css`.
  - Add a type scale (5 sizes), a spacing scale (6 steps) and tokens for error and success colours.
  - Write the dark theme once, using `light-dark()` or one shared block.
  - Add about eight small React primitives (`Option`, `Tag`, `Sheet`, `SheetHead`, `Field`, `Button`, `Empty`, `Notice`) to replace most of the inline styles.
  - Add a test-mode-only `/[lang]/dev/kit` page that renders each primitive in both directions, and let `npm run smoke` screenshot it.
  - Add a stylelint rule that rejects physical properties.
- Cost: about 2–3 days, no new runtime dependency.
- What it buys: full control of RTL and the single font, the same look, and a much smaller surface for drift.

**B. Move the tokens into a typed theme file.**
- What it involves: `src/design/tokens.ts` becomes the source of truth, and a small script generates the CSS variables from it.
- Cost: about 1 day plus a build step.
- What it buys: type-checked token names in TSX, for example plan colours or chart values. Most styling here is class-based, so the gain is modest. It's worth doing only together with A, and only if TS code starts reading tokens often.

**C. Add an unstyled component library (React Aria or Radix) and style it with our own CSS.**
- What it involves: the library supplies behaviour only, and we keep our classes for the look.
- Cost: one dependency and about 3–5 days to move the sheet, the contact radio group, the select and the tabs over.
- What it buys: dialogs with a proper focus trap, Escape to close and scroll lock, plus keyboard-correct radio groups, tabs and toasts. React Aria in particular is built for internationalisation: it handles RTL arrow-key direction, Arabic locales and number formatting. That matters more as the sheet gains steps (outreach in 2b) and as screen reader users arrive.

**D. Use utility CSS (Tailwind 4, already installed).**
- What it involves: map our tokens into `@theme`, use the logical utilities (`ms-`, `pe-`, `start-`) and the `rtl:` variant, and replace the inline styles with class strings.
- Cost: rewriting the 324 lines of CSS and 191 inline styles bit by bit (about a week), plus a lint rule. The physical utilities (`ml-`, `left-`) are one keystroke away from their logical twins. Markup gets long class strings.
- What it buys: an enforced spacing and type scale and no dead CSS. It doesn't change the look by itself. Our app is small and phone-only, so most of Tailwind's advantages are things A also gives us.

## Recommendation

1. **Do A now.** Start with the next round: add the scales and error tokens, add the `Option`, `Sheet` and `Field` primitives, set up the dev kit page, and add the logical-CSS lint rule.
2. **Add C (React Aria) only for the complex controls.** That means the sheet/dialog, the radio group and the select, starting when round 2b adds the Gmail and Outlook connect steps.
3. Skip B for now, and remove the unused Tailwind packages unless you'd rather go with D. Choose between D and A rather than running both.
