# Phase 14 — UI QA

## Automated verification

- All Phase 13 scanner, report, privacy and integration regressions remain in the package.
- Mocked panel test now exercises ARIA tab keyboard navigation, filter activation/reset, scan-stat presentation, guide jump/back focus, 12-card batches through a 25-finding report, search and existing workflows.
- Static tests check all ID/ARIA/label references, local-only assets, no new extension permissions and light/dark palette text and key control-boundary contrast.
- CSS includes responsive grids for widths 680, 540 and 360 px, local scrolling for wide tables/code and forced-color focus/selection rules. These are source checks, not visual screenshots or proof of full WCAG compliance.
- Only panel HTML/CSS/JS, tests, documentation, and version metadata changed from v0.13.0. The inspection engines are byte-identical; no new inspected-page calls, permissions, network dependencies or UI framework.

Run: `node --test tests/*.test.mjs`.

## Manual Chrome UI acceptance

Install v0.14.0, open DevTools, select DevInspect, and verify:

1. **Docked panel widths:** drag to around 320, 420, 600 and 800 CSS px; then dock bottom/full width. Verify no viewport-level horizontal overflow, clipped text, trapped controls or overlapping content. Long selectors/URLs wrap; wide evidence tables and code scroll in their own containers.
2. **Themes:** select Light, Dark, System. Check hover, keyboard focus, disabled inputs, badge labels and contrast in each. Test OS high contrast / forced colors and browser zoom (200%, where supported). System follows the panel's color-scheme setting; the explicit choice remains session-only.
3. **Keyboard:** Tab to workspace controls. Use Left/Right, Home/End; active tab and its visible panel must agree. Scan button should not run on tab switch. Tab through selectors, copy buttons, details, search, export and checklist. When choosing a live module, focus should move to the problem heading; selecting Fix guide & code and Back to findings should move focus to the corresponding section. Use a screen reader to verify the names/states and logical order.
4. **Live page:** scan an authorized site. Confirm separate visit count, Scan work and base traversal. Page inventory opens on demand. Choose SEO, Accessibility, Performance, Security, Technical; pressed state and results must match, and shared issue totals can overlap. Combine priority and search, then reset. Verify Show more loads the next batch and keeps focus in new content.
5. **Element:** inspect a known element and analyze; all previous evidence and fix options remain available.
6. **Lighthouse:** import baseline and after-fix JSON, change report selection, navigate findings, open related evidence and inline guide, confirm code copy/checklists and comparison. Export HTML/JSON with paths off, then opt in only if safe.
7. **Limitations:** partial/unknown observations are never silently treated as passing. A live timing value is page-side work, not navigation or field CWV. Check console for errors and ensure there are no new permissions.
8. **Release:** Phase 13 real-page testing plus this manual UI acceptance remain required before Web Store packaging.

This build was checked with Node regression tests and static CSS/HTML checks. The local Chrome executable was unavailable, so no actual visual screenshot or browser-based accessibility audit of this release was performed.
