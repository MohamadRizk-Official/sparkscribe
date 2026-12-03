# Appearance: theme and the Light / Dark switch (`src/lib/theme.js`, `src/lib/theme-toggle.js`)

SparkScribe has three appearance choices, **System**, **Light** and **Dark**. The choice is called the *preference*;
what is actually shown is always *light* or *dark* (the *resolved* theme).

## Where the state lives
| thing | where |
|---|---|
| the preference | `localStorage` key `sparkscribe.theme` (`system`, `light` or `dark`) |
| what is shown | `html[data-theme]` (`light` or `dark`) |
| the choice, for CSS or scripts | `html[data-theme-pref]` |
| the account copy | auth user metadata, written by `setThemePref` in `src/lib/prefs.js` when signed in |

## Defaults and fallbacks
- New visitors start in **Dark** (`THEME_DEFAULT`). System and Light are one click away.
- A missing, unknown or unreadable stored value (private mode, blocked storage) falls back to Dark.
- `System` resolves from the device's `prefers-color-scheme: light` setting and follows it live.

## No flash on load
`THEME_BOOT` is a small plain-ES5 script that `vite.config.js` inlines at the top of every page's `<head>`. It sets
`data-theme` and `data-theme-pref` before the first paint. It reads the same storage key and default as the module.

## Changing the theme
- `applyTheme(pref)` sets both attributes and, only if the shown theme changed, fires a `sparkscribe:theme` event on
  `window` (detail: `'light'` or `'dark'`). The top-bar button listens to it and repaints.
- Another tab changing the key (the `storage` event) re-applies the theme here too.
- `setThemePref(v)` validates `v`, saves it, applies it, then (signed in) saves it to the account. If the account
  call fails the choice stays saved in this browser.
- When a signed-in person opens a browser with a different stored value, the **account's** choice wins
  (`adoptAccountPrefs`).

## The top-bar button (`theme-toggle.js`)
- `mountThemeToggle(anchor)` adds one `button.theme-btn` just before the account slot. It does nothing if the bar
  already has one or there is no bar. In dark mode it shows a sun and offers "Switch to light mode"; in light mode a
  moon and "Switch to dark mode".
- It also updates `<meta name="theme-color">` so the phone's browser bar follows the theme.
- `switchTheme(btn, next)` animates the change as a circle growing out of the button (View Transitions API). It
  changes the theme **instantly** instead when: the resolved theme would not change, the browser has no
  `startViewTransition`, the person prefers reduced motion, or the page is not visible. If a transition never starts
  painting, a 300 ms fallback applies the theme anyway. The `theme-vt` class on `<html>` is removed when it ends.

Covered by `tests/theme-test.mjs`, `tests/theme-switch-test.mjs`, `tests/theme-toggle-mount-test.mjs` and
`tests/theme-boot-run-test.mjs`.
