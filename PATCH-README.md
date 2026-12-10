# OptiPath Wavy Background Responsive Fix

## What this fixes

The Dark theme wave background must not be attached to `.screen-content`, because that element is the scrolling page pane and other late CSS rules may reset its `background` shorthand. This patch moves the background stack to `.app-main-column`, the shared shell behind the scrollable content.

The user's `public/wavy.png` is loaded with the public-root URL `/wavy.png`. A bundled `src/assets/brand/optipath-dark-waves.svg` remains as a fallback. The page content panes stay transparent so the background can be seen behind Home and other sections. Cards, forms, navigation, and other foreground surfaces retain their own backgrounds.

Responsive adjustments are included for widths at or below 899px and 520px. The background is static while the page content scrolls, avoiding mobile `background-attachment: fixed` issues.

## Apply

1. Back up the current project.
2. Extract this patch.
3. Replace only `src/styles/home-dashboard-layout.css` with the file in this archive.
4. Confirm the custom image is exactly at `public/wavy.png` (lowercase, not nested under `src`).
5. Stop and restart Vite: `Ctrl+C`, then `npm run dev`.
6. Open `http://localhost:5173/wavy.png` to verify the asset is served.
7. Switch OptiPath to Dark mode and hard-refresh with `Ctrl+Shift+R`.

## Scope

- CSS-only; no React, API, backend, database, or user preference changes.
- Light theme is untouched.
- Does not replace or delete `public/wavy.png`.
- The image itself was not included in this patch because it already belongs to the user's project.

If the direct image URL loads but is still not visually prominent, share the actual `wavy.png` file or a screenshot of the result so its crop and opacity can be tuned to the artwork itself.
