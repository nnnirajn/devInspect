# Phase 13 — QA and release gate

## Automated validation

Run `node --test tests/*.test.mjs` from the unpacked extension folder.
All 69 previously existing tests plus 6 new regression tests passed in the QA environment (75 total). The new tests cover a representative mixed 351-node page, duplicate finding protection, absence versus existing empty metadata, shared-target correlation, cached/unknown HTTP/1.1 timing entries, redacted summary aggregation, independent scan limits, scan timing, and a failed scan pass. Fixtures fail on attempted sensitive reads, extra network calls or page mutations; these are regression checks, not a proof of security for arbitrary websites.

## Synthetic benchmark (Node VM)

15 measured iterations per version/size after three warm-ups, alternating version order. Mock DOM fixtures contain representative images, scripts, links, form controls and metadata; the 351-node case has 47 timing entries. Timing uses a real monotonic clock. It measures VM evaluation; it does **not** simulate Chrome style recalculation/layout costs, extension startup, DevTools UI, real hardware, or CWV. No production URLs or user audit data are bundled.

| Fixture elements | v0.12.0 median | v0.13.0 median | v0.13.0 p95 | Partial traversals (v0.13.0) |
|---:|---:|---:|---:|---:|
| 351 | 13.59 ms | 15.04 ms | 28.44 ms | 0/15 |
| 1,500 | 39.97 ms | 40.06 ms | 54.19 ms | 0/15 |
| 4,000 | 100.42 ms | 91.75 ms | 114.23 ms | 15/15 |
| 6,000 | 88.30 ms | 96.00 ms | 115.83 ms | 15/15 |

With 15 samples, nearest-rank p95 is effectively the sample maximum. No speed-up claim: variation and cooperative scan truncation affect timing. Partial traversal counts refer to base or strict DOM passes, not all possible visual/attribute/resource limits. The base cap is 2,500; extended passes are individually bounded. Raw measurements are in `benchmarks/phase13-results.json`. In Chrome the synchronous, on-demand scan may still cause main-thread work; do not run while collecting an independent performance baseline.

## Manual Chrome acceptance checklist (pending)

1. Extract the extension, disable previous DevInspect, Load unpacked in Chrome, close/reopen DevTools. Confirm v0.13.0, no additional permission prompt, no console errors.
2. On a normal public WordPress page (or authorized staging page), open Live page intelligence → Scan live page. Confirm Problems & solutions displays grouped findings, counts, suggested fixes, and Locate in Elements only when a supported element exists.
3. Scan the same settled page three or more times; record scan work durations, browser/device, viewport and page state. Export each JSON with evidence paths OFF by default. This captures page-side duration only. If inspecting individual false positives on an authorized page, opt in to evidence only when safe to share.
4. Repeat on React/SPA after route navigation and interaction, and a static/HTML page. Check navigation resets stale live data, and repeat with different viewports. Verify selectors against current Elements.
5. Test the included local fixtures using a local HTTP server (e.g. `python -m http.server 8000` from the folder; open `http://localhost:8000/examples/phase13-qa.html`). Missing description is a page-level finding; empty actual meta remains locatable when added. An unlabeled input and unnamed link should be flagged for verification; the labelled input and named button should not trigger the corresponding name-hint checks. Check only current rendered state and manually verify actual accessibility tree.
6. Import the bundled Lighthouse BEFORE/AFTER examples. Verify existing comparison, issue-card guidance, inline fixes and evidence actions. Confirm no reinterpretation as live or real-user measurements.
7. Export summary JSON and HTML; confirm counts without evidence paths. When appropriate, opt into evidence and confirm queries/fragments are redacted. The HTML report is inert. Do not share credentials, private page metadata or confidential paths.
8. For a real browser overhead check, record a Performance trace around one manual scan on an authorized non-sensitive test page and repeat with DevInspect idle, under comparable conditions. Inspect main-thread tasks and measure panel response separately. Avoid running DevInspect during the Lighthouse benchmark. Repeat with large pages and report any long tasks or nonresponsive UI.
9. Security and technical findings remain passive review observations; actual header, TLS, authentication, cookie and security behavior need authorized manual verification. Test keyboard, screen reader, visual contrast and page states manually; DOM scans are not conformance checks.

Release gate: unresolved Chrome compatibility, false-positive verification on representative real sites, actual browser performance, UI polish, and store review. Passing Node regression tests does not complete those gates.
