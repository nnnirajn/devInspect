# DevInspect v0.14.0 — Developer Intelligence Layer

Local-first, read-only companion to Chrome Lighthouse and DevTools — not a replacement audit engine.

## Install or update

1. Extract the ZIP; retain your v0.13.0 folder as a backup.
2. Open chrome://extensions and enable Developer mode.
3. Disable the previous DevInspect instance, then Load unpacked and select the new folder containing manifest.json.
4. Close and reopen DevTools on a normal HTTP(S) page. Select DevInspect (look in the overflow menu if needed). The header should say v0.14.0.

## What's new in v0.14.0 — Professional UI polish

The three existing workspaces remain inside Chrome DevTools. The redesigned panel is compact and keyboard-friendly, with system/light/dark themes, responsive grids, clearer text hierarchy and distinct labelled High/Medium/Review priority treatments. There are no remote fonts, images, dependencies, added permission requests or new scan operations.

- Live scan: elements visited, scan work and base traversal are shown separately. Page inventory/metadata is collapsed by default so findings can be reached sooner. The base traversal indicator is not a claim of complete audit coverage.
- Problems & solutions: pressed module filters indicate their active state; selecting a live module moves focus to the results. Search and priority filters show the visible count and offer a reset. More findings load in the existing 12-card batches, with focus on newly revealed content.
- Scan details: bounded or unavailable passes remain visible through a concise summary and an optional disclosure. Exports are available near the top of the problem list.
- Fix intelligence: the guide still has stack-specific examples, copy actions and verification checklists. Live fix jumps move focus to the guide and Back to findings returns to the problem list.
- Workspace keyboard navigation: Tab enters the selected workspace tab; Left/Right cycle tabs, Home/End select first/last, Enter/Space activates focused buttons. Changing tabs does not start a scan. Native inputs and disclosures remain keyboard-operable.

Run `node --test tests/*.test.mjs`. The test suite checks mocked DevTools interactions, ARIA references, palette contrast and source-level responsive rules. Actual Chrome rendering at narrow/wide widths, keyboard/screen reader behavior, forced colors and visual clipping must still be checked in Chrome. See `UI-QA.md`.

## What's new in v0.13.0 — Phase 13 quality assurance

No new tab or permission. All existing workflows and Problems & solutions remain intact.

- **More precise targets:** an absent SEO element no longer masquerades as the head/html node. Empty present metadata can still be located. Related findings now exclude document-only context anchors.
- **Less protocol noise:** the HTTP/1.1 review requires more than ten timing entries with an exposed transfer greater than 300 bytes. Cached or unexposed transfers are not counted for this heuristic. A protocol observation is never a proven bottleneck.
- **Transparent coverage:** top-level report limits include bounded independent scans, unavailable passes and resource inventory caps. Unknown timing fields and point-in-time coverage remain separate caveats.
- **More useful private exports:** finding counts, confidence, sample count/limits and shared modules are included without requiring paths. Identical target-redacted correlation groups are summarized with an occurrence count. Evidence paths remain opt-in and are redacted.
- **Scan duration:** Live page intelligence shows manual page-side elapsed scan work; JSON and HTML include timings for the combined scan and each pass. No logging, network, persistent tracking, periodic scanning, or active probes. Timings exclude panel rendering, bridge/queue delay and do not measure page load or Core Web Vitals. A failed/partial pass may still have an elapsed duration.

Run the regression suite with `node --test tests/*.test.mjs`. The synthetic benchmark is `node benchmarks/phase13.mjs`; optionally pass the absolute path to the old version's `src/live-snapshot.mjs` as the first argument for an A/B run. See `QA.md` and `benchmarks/phase13-results.json` for methodology and results. Actual Chrome extension smoke tests and real-device scan duration checks are still needed before a store release. Browser-specific accessibility, indexing, security and performance cannot be certified by this tool.

## What's new in v0.12.0 — Strict Security and Technical intelligence

Open **Live page intelligence → Scan live page → Security** or **Technical**. Both modules use one additional passive main-document pass. Its catalog contains 35 Security and 40 Technical rule types (including three enriched existing security rules). Shared SEO, performance and accessibility findings appear in appropriate filters without duplicating cards. All findings remain under **Problems & solutions**, with conditional fixes, manual verification and supported Locate in Elements actions. Element intelligence checks applicable selected-element markup only; import-only Lighthouse remains separate.

Security checks cover HTTP resource and form references, submit action/method overrides, password-related markup without reading values, explicit opener, credentials embedded in sampled URLs (credential evidence is omitted), cross-origin form and embed review, declared referrer/iframe policy settings, external script/stylesheet SRI markup, and selected meta CSP directives/delivery problems. These are defensive observations, not confirmed vulnerabilities. A missing CSP meta tag is not flagged as missing CSP: the actual response headers are not inspected. No exploit tests, secret scanning, credential discovery, form submissions or security score. Never infer cookie/session/authorization protections, dependency versions, actual response headers or TLS configuration from DOM markup.

Technical checks cover exact duplicate IDs among visited nodes, invalid IDs, quirks mode and document encoding, charset markup, current form/datalist/popover/command references, invalid native attribute values, script/link/resource markup, picture/source/track markup, obsolete elements, unresolved custom-element registration and local SVG fragment references. Browser HTML parsing can repair malformed raw source. Dynamic content, frames and shadow DOM require separate tests. Use a standards-aware validator and inspect source/Network/Console for full coverage. Broken links, actual HTTP resource status and timing are not fetched; supported previously observed performance response errors, failed images and SEO links are shared with Technical.

Limits: up to 4,000 elements/~120 ms cooperative traversal, up to 12 evidence targets per rule. Metadata values are bounded (max 8,192 characters per checked URL/CSP value, lower limits elsewhere); CSP parsing caps directives/tokens, ID equality uses bounded local values, and picture child traversal is capped at 80. Attribute/content limits or partial traversal are explicitly reported. No additional permission, network request, HTTP response-header read, cookies/storage, frame access, source/script-body inspection, event handler value read, form value read, DOM writes, background observers or layout measurements in this new pass. URLs shown are redacted; form/iframe destinations in security findings normally show only origin. Exact ID strings, CSP nonce/hash values, credential-bearing URLs, script and inline event code are not returned. The existing extension's other workflows remain bounded and local-first. Total scan overhead must be benchmarked; cooperative limits are not hard latency guarantees.

Expandable **Security manual verification** and **Technical manual verification** inside Problems & solutions cover real headers, cookies/TLS/authentication/authorization, deployment, source validity, request health and responsive/cross-browser testing. Marking a review is not a confirmed pass. Reference: [W3C CSP](https://www.w3.org/TR/CSP3/), [MDN SRI](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Subresource_Integrity), [MDN iframe](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe), [MDN Referrer Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy), [MDN id](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/id).

The included `examples/security-technical-strict.html` is an intentionally flawed **local test fixture**, not a production template. Do not input real credentials or submit the form. Automated checks exercise mocked DOM and DevTools workflows. Real Chrome extension testing, benchmarking, UI polish and Web Store review remain separate release steps.

## Changes introduced in v0.11.0 — Strict performance intelligence

Open **Live page intelligence → Scan live page → Performance**. The expanded pass has 49 investigation rule types (including enriched existing large/slow-resource findings): sampled image geometry, responsive sizing, eager/lazy loading cues, image priority hints, iframe/media loading, duplicate assets, potentially parser-blocking scripts, preload/preconnect review, DOM size/depth/children, navigation timing, known transfer sizes by resource type, observed render-blocking status, potential ineffective compression, exposed response errors, repeated transfers and request/origin/protocol budgets.

Findings are combined by rule ID with existing observations. All remain in **Problems & solutions**, with evidence, suggested fix and verification steps; supported selector matches offer Locate in Elements. Resource-only evidence has no invented element. Exact private URL identity is used only locally to match a timing entry to an observed DOM node when the traversal completes and there is one observed target for that URL. This does not establish actual request initiator or causality. Resource rows show available request wait, download duration, size, type or browser blocking status. Resource budgets are configurable-in-code review heuristics, not universal limits or score deductions. Element intelligence applies only element-specific checks, without navigation or page-wide resources.

The new pass checks up to 4,000 main-document elements/~120 ms cooperative traversal budget, samples up to 60 layout boxes and up to 300 existing resource timing entries/~45 ms cooperative reading budget. These are not hard latency guarantees; layout reads can trigger style/layout calculations, and individual operations/normalization take time. It reads browser-exposed data only; no observers, ongoing monitoring, new requests, new permissions, page changes, buffer reset, headers or response bodies. URL query strings and fragments are omitted from returned URL evidence, and exact private matches are never returned. Cached/restricted sizes are treated as unknown, not zero-byte transfers. The resource buffer may be incomplete even when its entire available prefix is examined. No speculative unused JS/CSS claims, cache-header diagnosis, LCP identification, CLS or INP estimates are made. Raw timing evidence remains separate from Lighthouse reports.

**Performance manual verification** within Problems & solutions covers real Core Web Vitals, traces, Coverage, actual cache/encoding headers, network waterfall, interactions and repeat measurements. Verify actual LCP, CLS and INP with appropriate tools and field data; navigation events and current viewport geometry are not CWV. Reference: [MDN Resource Timing](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming), [MDN Navigation and Resource Timing](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Navigation_and_resource_timings), [web.dev Optimize LCP](https://web.dev/articles/optimize-lcp). Use the included `examples/performance-strict.html` on a local HTTP server for manual markup/geometry checks; network timings depend on the environment. Automated tests include mocked DOM/DevTools paths. Actual Chrome extension integration and real-page performance benchmarks remain unverified.

## Changes introduced in v0.10.0 — Strict SEO intelligence

Open **Live page intelligence → Scan live page**, then select **SEO** in Problems & solutions. The new independent SEO pass has 64 rule types for title/description, canonical and robots metadata, headings and viewport, hreflang, crawlable links, same-page fragments, tracking URLs, generic alt/link wording, social preview tags, and limited inline JSON-LD and microdata checks. Shared accessibility/technical findings appear in the SEO filter as well without duplicate cards. Priorities describe investigation urgency, not ranking impact. Each finding has evidence, an actionable suggestion, verification steps, and a fix guide; supported, unambiguous selectors can be located in Elements. Missing markup cannot be located directly. Element intelligence performs applicable checks only on the selected element. Lighthouse remains an intelligence layer on the imported report, not a new Lighthouse run.

The SEO pass visits up to 4,000 main-document elements/~140 ms cooperative time, returns up to 12 example targets per rule, parses at most 16 inline JSON-LD blocks and 131,072 characters total, and limits nested object inspection. Raw structured data, page text and URL query/fragment values are not returned by the strict pass. Structured data property checks are narrow hints, not full schema validation. A large DOM, time budget, excessive metadata or a schema limit may produce incomplete results; completeness is reported in the SEO manual verification section. No additional permission, external API, extra request, background activity or automatic page modification is introduced.

**SEO manual verification** inside Problems & solutions covers actual indexing, crawlability, HTTP response status/headers, cross-page SEO, reciprocal hreflang, structured data validity, content quality, mobile behavior and field Core Web Vitals. A single rendered main-document snapshot cannot find every SEO problem. Use Google Search Console, an authorized crawler, source/Network inspection and manual checks for complementary coverage. For reference: [Google crawlable links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable), [robots meta directives](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag), [canonical guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls). No fixed title/description length guarantees, mandatory single H1 rule, or search ranking estimates are asserted.

Try the included local synthetic fixture on a local HTTP server: `examples/seo-strict.html`. Automated Node tests (including mocked DevTools and DOM) are provided; real Chrome compatibility and performance benchmarking remain to be verified.

## Changes introduced in v0.9.0 — Stronger accessibility

In **Live page intelligence**, click **Scan live page**, then choose **Accessibility** in Problems & solutions. The existing passive scan now also invokes an authored, bounded accessibility pass on the main document in the same manual operation. Element intelligence uses the same applicable checks for the current selected node only. Lighthouse imports remain separate reported findings.

The strict pass uses 40+ observation/review rules covering alternative text, naming and labels, ARIA roles/states/relationships/ID references, focusable content under aria-hidden, custom and nested controls, headings/landmarks, data table markup, viewport zoom declarations, media, estimated solid-color text contrast and sampled target size. Checks attach evidence, suggested solutions, relevant WCAG 2.2 criterion guidance where appropriate, Locate / Copy actions for supported selectors, and safe fix guides. Existing accessibility findings are merged by rule ID, not duplicated. Missing document title and heading order are also available in the Accessibility filter; shared checks can appear in multiple module filters. Not every review is a WCAG failure; best practices are called out.

The solid-color contrast estimate compares a sampled opaque RGB foreground with a detected opaque RGB background. It uses 4.5:1 for ordinary text or 3:1 for large text (24 CSS px, or about 18.67 CSS px with bold weight). It skips complex/unresolved backgrounds and transparency; actual overlays, images, exceptions and interaction states need manual checks. Small interactive boxes are review candidates against 24 CSS px, not conformance failures: size and spacing exceptions and actual hit area are not fully evaluated.

Scope and limits: the original live collector keeps its 2,500-element/~100 ms cooperative budget. The additional accessibility pass checks up to 4,000 main-document elements/~150 ms, with a separate ~80 ms visual sample capped at 180 candidates and 60 target-box measurements. These are cooperative limits, not hard latency guarantees. At most 12 example targets per strict rule are returned; counts can exceed examples. The visual pass may cause style/layout calculation. No continuous observers, focus changes, scrolling, form submission, viewport changes, form-value reads, new permission or external code/API. DOM text is checked only as a bounded local naming hint; strict results do not return that text. The inspected page can falsify DOM/eval results. Benchmarks on real pages are still needed.

Open **Accessibility manual verification** within Problems & solutions (or Element investigation) for keyboard, screen reader, zoom/reflow, media, interactive states, and frames/shadow-root test reminders. The checklist is session-only and is not counted as findings or a conformance score. The strict pass is custom curated rules, not axe-core or a full browser accessibility-tree implementation; real accessible names, complex CSS, inaccessible frame/shadow content and dynamic interaction states cannot be fully evaluated. A zero-finding result does not establish WCAG compliance. Partial/unavailable checks and bounded visual coverage are indicated. HTML/JSON export carries the available scan coverage and relevant rule guidance.

Test locally: serve the extracted folder over HTTP and visit examples/accessibility-strict.html. It contains deliberately flawed synthetic markup and CSS. Scan, filter Accessibility, expand a finding, locate a supported selector, inspect the example or guidance, and test manual checks. Real Chrome behavior and performance have not been verified for this release.

## Changes introduced in v0.8.3

- Only three tabs: Element intelligence, Lighthouse intelligence and Live page intelligence. The separate Advanced intelligence tab and analysis-source selector are removed.
- Live **Problems & solutions** reuses the same bounded live scan, with priority-ordered cards, related findings based on shared selectors or redacted resource paths, and resource ownership clues. The existing grouped fix roadmap informs related checks and remains in the export; there is no second roadmap list. Page-wide origin and WordPress indicators appear in a collapsed disclosure inside the first relevant performance card, or as informational context within Problems & solutions if there is no such problem. They never increase the finding count.
- **Export report** is an optional disclosure inside the active workspace's existing problem/investigation list. HTML and JSON use that workspace's current snapshot or selected Lighthouse report only. No source merging. Evidence inclusion resets on source changes.
- No changes to the inspected-page scan rules, locator safety, permissions, or manual-only operation.

## Changes introduced in v0.8.2

- **Lighthouse → Problems & solutions** contains the relevant LCP timing, discovery checks, layout shift rows, exact related resource evidence, shared findings, and safe Locate / Copy controls. These are expandable inside the respective finding. Additional good/unflagged metric evidence is labeled informational and does not increase the finding count. The recommended investigation order and before/after comparison are inside the same workspace.
- **Fix guide & code** expands locally within a Lighthouse problem card, with a project-stack selector, static code when supported, copy, checklist and verification. There is no standalone Lighthouse fix panel. When importing After fix with a baseline present, the baseline view stays selected so opened guides, stack choices and checklists remain accessible. Select After fix in the metric view to inspect new findings. Checklist state remains session-only.
- **Live page intelligence** now uses the same problem-first cards with suggested solutions, observed targets, resource details, Locate / Copy actions when supported, and a Fix guide & code button that selects the corresponding finding in the separate Fix intelligence section immediately below. Current DOM inventory and metadata remain. The standalone Available resource and navigation measurements and Coverage and limitations panels have been removed. The manual collector, bounded evidence, resource findings and normalized intelligence data are unchanged. Live scanning is a limited current-document snapshot, not a complete audit; see limitations below.
- Element and Lighthouse intelligence remain independent of Live. No new permissions, page writes, network requests or automatic scanning.

## Lighthouse intelligence

1. Run Lighthouse in Chrome and use the Lighthouse report menu -> Save as JSON.
2. In DevInspect, select Lighthouse intelligence and choose the Baseline report file.
3. The metric strip shows supported numeric measurements. Good LCP / CLS / INP values are not listed as findings merely because Lighthouse's continuous audit score is below 1. FCP, TBT and Speed Index are separate lab metrics; TBT is NOT INP. INP is only shown if present with a valid numeric unit. No field data or fresh measurement is fabricated.
4. Expand Why this was flagged & how to verify and Reported evidence to see supported resource URLs, selectors, reported sizes, cache TTLs, timing and savings fields, when present. Search and filter the findings. Selectors come from the report, not live DOM verification: use Elements search manually. URLs are not fetched or opened. Same origin means exactly the same scheme, host and port; external origin is not necessarily a third-party vendor.
5. Playbooks recognize common newer Lighthouse insight IDs and legacy audits, including cache-insight, image-delivery-insight, CLS culprits, LCP breakdown and discovery, render blocking, unused JS, accessibility and SEO. Guidance is conditional (e.g. WordPress or React/Next.js if applicable); it does not detect the framework or prove the exact root cause.
6. Implement the relevant manual fix in your own code. Rerun Lighthouse with the exact same settings and import the new file under After fix. Select Baseline or After fix to inspect that report's findings. Compare shared numeric metrics and changes in assessed audit coverage. Mismatched or unknown URLs, versions, recorded settings or modes trigger a comparison warning. Missing, manual, not-applicable and errored audits are not called fixed. Even matching recorded settings cannot prove causality: repeat multiple runs and control unrecorded conditions.

Use the synthetic example reports under examples/ to try the comparison without running Lighthouse. They are deliberately fabricated test fixtures, not real website results.

## Phase 4 — Cross-audit intelligence

Open Lighthouse intelligence and import a report. Cross-audit evidence is processed internally and used in Problems & solutions and Fix intelligence; the standalone detailed evidence section was removed in v0.8.1:
- Reads supported LCP breakdown / discovery and layout-shift informational insights, even when not scored. They do not inflate issue counts.
- Uses reported LCP subparts, if a recognized numeric timing schema is present, to guide the relevant problem card and fix plan. The available reported sum may differ from the entire LCP; a simulated LCP can differ from trace timing. Missing phases are not zero. Conflicting values are omitted rather than averaged. If no timing evidence exists, use the native Performance panel.
- Uses LCP-related and layout-shift reported selectors and resource URLs when available. An exact shared resource URL or selector connects image/cache/network/render-blocking evidence. Those links are not established dependencies or proof of root cause.
- Retains shared-resource and selector correlation for investigation without adding overlapping savings.
- **Locate in Elements** is available for simple bounded CSS paths on exact query-free HTTP(S) report URLs. It runs only on a click, checks the live URL and document size (20,000 nodes), requires exactly one match, and uses Chrome's inspect console utility. No DOM mutation, script injection into arbitrary tabs, or additional permissions. Complex selectors, mismatches, ambiguous matches, parameterized URLs, large pages, iframes and shadow DOM require manual Elements search. The inspected page can falsify results because the DevTools API executes in its context. The generated expression contains only a fixed program and JSON-serialized, validated selector/URL literals.
- Examples are synthetic fixtures designed to exercise common Lighthouse 13-style schemas. They do not certify every version's details structure. Unsupported report shapes show an explicit evidence limitation, not invented numbers.

## Phase 5 — Fix intelligence

After importing a baseline report, open **Fix guide & code** inside a Lighthouse problem card. The separate Fix intelligence section remains available for Element and Live analysis.
1. Select a finding and your project stack (HTML/CSS/JS, WordPress/PHP, React or Next.js). Stack selection is manual, not framework detection. Platform-neutral examples are labeled when no stack-specific alternative exists.
2. Read the reported evidence, target, preconditions and where to change your source code. For LCP, the largest *available* reported subpart chooses conditional render-delay, discovery or image-transfer guidance. If TTFB is largest or timing is missing, inspect first; no guessed code is provided. Partial timings cannot establish causality.
3. Copy the static example with **Copy fix code** (or select it manually if clipboard access is unavailable). The examples are illustrative, not generated replacements for your site. Replace placeholder paths, IDs, intrinsic sizes, selectors and content; validate dependencies, accessibility and security in your own test environment. No report-provided values are interpolated into snippets. No fix executes in the browser.
4. Mark implementation checklist steps as you complete them. Checklists are held only in panel memory for each imported report or current element snapshot; clearing a report, re-analyzing an element, or closing DevTools discards its checklist. Selecting steps is not verification.
5. Rerun Lighthouse with comparable configuration and import **After fix**. The baseline view stays selected when the after-fix report is imported. Switch to the Baseline view to revisit its fix plans and verification after viewing the after-fix report. Each baseline finding indicates whether it remains flagged, is no longer flagged, is not assessed, or cannot be compared. Repeat measurements manually to validate improvement. Element verification uses the existing same-document snapshot comparison.
6. Unsupported findings retain investigation guidance without speculative code. The sample code covers common image delivery/loading, layout shift, LCP render delay/discovery, scripts, fonts, SEO metadata/heading/link markup, accessibility labels/focus/contrast, link opener and secure form review, and narrow public versioned-asset caching. This is a curated rule engine, not an LLM or vulnerability scanner.

Quick test: import examples/synthetic-before.json, choose Largest Contentful Paint, select WordPress/PHP and inspect the sample. Mark a checklist item, then import examples/synthetic-after.json; the item remains checked and the comparable run no longer flags the LCP finding. The fixtures are synthetic, not real measured improvements.

## Phase 6 — Live page intelligence

1. Open DevTools → DevInspect → **Live page intelligence**. Click **Scan live page**. No Lighthouse JSON is required. The scan runs only when explicitly requested, on an ordinary HTTP(S) page.
2. Review the four module count buttons (counts are finding types, not scores). Click a button to filter Problems & solutions. Expand evidence for up to five sampled DOM targets per rule or up to twelve entries per resource finding. For supported structural CSS selectors on an exact query-free page URL, **Locate in Elements** uses the existing conservative locator. Otherwise use Elements search manually.
3. Review the observed DOM and SEO metadata inventory: title, first description length (capped), canonical destinations with queries/fragments hidden, recognized robots meta tokens, H1 count and JSON-LD/microdata presence. The v0.10.0 strict SEO pass separately parses bounded inline JSON-LD locally and checks selected properties; it does not perform full schema validation. Missing canonical/H1, multiple H1 and heading jumps are reviews, not ranking or conformance errors. Noindex can be intentional.
4. The original accessibility checks covered basic alt, language, tabindex, direct aria-hidden and label/name hints. The v0.9.0 additional pass expands these rules and samples solid-color contrast and target dimensions; it still does not establish true accessible names or WCAG compliance.
5. Performance checks use observed image conditions and buffered Resource Timing entries (first 300, HTTP(S) only). A review threshold of 256 KiB exposed transfer or one second observed duration is a deliberately simple prioritization heuristic, not a saving estimate or measured bottleneck. Zero transfer is unavailable (may be cache or cross-origin restrictions), not zero-byte proof. Navigation timing values are current-document response-start, DOMContentLoaded end and load end, not CWV. Resource buffers can omit earlier entries; sample sums are not total page weight.
6. Security checks are passive: HTTP document, HTTPS form targeting HTTP, selected HTTP resource attributes on HTTPS, explicit rel=opener on new-tab links. HTTP resource references may be upgraded or blocked; we do not test exploitation, submit forms, check server headers/cookies/certificates or assert a vulnerability. Use Chrome's Network and Security panels for confirmation.
7. **Fix intelligence** accepts the live finding list, keeps the existing stack-specific static examples and manual checklist, and offers guidance-only when no applicable example is available. Rescan after switching state or fixing the source. New scans replace the old snapshot/checklist. Navigation discards live results. Imported Lighthouse reports remain separate and retain Phase 4/5 functionality.

Live scanning is bounded to 2,500 visited elements and a cooperative ~100 ms traversal time budget (not a hard latency guarantee; individual DOM operations and reading existing resource entries may take additional time). The original DOM/resource collector does not request styles or layout measurements. The v0.9.0 additional accessibility pass requests bounded computed styles and target boxes as described above. The v0.10.0 SEO pass adds bounded local metadata and inline JSON-LD inspection. The v0.11.0 performance pass adds bounded timing and geometry observations as described above. The v0.12.0 Security/Technical pass adds bounded passive markup checks. It reads the main-document DOM in the inspected page's context using the existing fixed DevTools eval bridge; a hostile page can falsify the snapshot. Data is validated, bounded and rendered as text. No reads of form values, storage, cookies, response headers or bodies; no automatic page changes, observers, additional requests, background processes, external services, or new permissions. Form labels are treated as hints; no negative conclusion is drawn from a partial DOM traversal. URLs omit query strings/fragments/credentials, but paths/title/selectors can still be sensitive. Keep reports and screenshots private where appropriate.

Manual test: open a normal website you own or are allowed to inspect and scan. Alternatively serve the extracted directory via a local development HTTP server and open examples/live-page.html. It is deliberately synthetic and contains known review conditions. Scan it, select Accessibility, review the missing-alt evidence, then choose WordPress/PHP in Fix intelligence. Navigate to another page and ensure the live snapshot clears. Chrome integration still needs manual verification.

## Integrated intelligence (Phase 7 capabilities, simplified in v0.8.3)

After scanning a live page, review **Problems & solutions**. There is one primary card per finding, ordered by the existing investigation priority (using deterministic module tie-breaks). Expand Related findings on a card with shared selector or resource evidence; exact shared selectors support the same safe Locate / Copy controls. Redacted path matches are weaker and never establish one underlying request or common cause. The fix roadmap avoids counting a finding twice and is retained in HTML/JSON exports rather than repeated as a separate list.

Resource ownership clues identify observed origin and known WordPress path patterns for relevant resources. Page-wide resource clues are optional evidence in the problem list, not additional problems. Groups are bounded to 300 normalized observed timing entries and 24 origins or WordPress groups. Only exposed positive transfer bytes are summed, longest request duration is not total blocking time, and external origin is not necessarily a third-party vendor. Plugin/theme/media/core paths are not a verified CMS, installed component list, version scan or vulnerability assessment. No automatic removal or dequeueing.

**Export report** supports local HTML / JSON exports for the current selected element snapshot, live page snapshot or selected Lighthouse report. The default summary omits detailed evidence paths and selectors, and uses page origin. Tick Include evidence paths and selectors to include bounded samples; queries, fragments and credentials in structured URLs are omitted. Free-text titles, observations and path slugs can still be sensitive. Review before sharing. HTML is escaped, static and has no active scripts or remote assets. These are DevInspect reports, not re-importable Lighthouse JSON. Export requesting a download does not confirm its completion. The theme and evidence checkbox are session-only; the latter resets when the selected source changes.

Test: scan a normal page, inspect a resource finding's related evidence, filter and choose a fix, and expand any available origin/WordPress clues. Export and open both formats locally. Switch to Lighthouse or Element and confirm the export reflects that active source. Rescan or navigate to verify stale live evidence disappears.

## Phase 8 — Simplified Lighthouse workflow

The Lighthouse workspace now opens with import controls, interpreted metrics and **Problems & solutions** rather than requiring users to navigate the separate cross-audit and fix areas first:
1. Run Lighthouse in Chrome and import the JSON as Baseline. The metric cards show lab values and guidance labels. LCP, CLS and INP remain CWV threshold guidance applied to a lab run; FCP, TBT and Speed Index use the documented Lighthouse mobile/desktop lab thresholds when the report explicitly identifies the device. Unknown device retains the Lab metric label. All are lab data, never field-compliance claims.
2. Start with the priority-ordered issue cards. Each shows the problem, a conditional suggested solution, a relevant reported target (if available), a safe **Locate in Elements** action for supported selectors, a **Copy selector** fallback and a **Fix guide & code** button. LCP/CLS metric cards use matching informational evidence even if the metric audit has no direct detail rows. GIF advice is conditional on content/motion needs. Unknown audit types retain investigation guidance, not guessed code.
3. Use module chips or existing filters. Twelve issue cards are displayed per batch; Show more reveals remaining matching problems. Additional targets and technical explanation are expandable. Direct fix-guide buttons select the matching finding, including guidance for an explicitly selected after-fix finding; baseline remains the default independent plan and after-fix-only guidance does not claim a verified resolution.
4. The standalone cross-audit section is removed in v0.8.1. Related elements, resources and conditional solutions remain on their relevant problem cards; v0.8.2 restores supported deeper evidence in expandable details inside Problems & solutions; the original Lighthouse report remains the source for unsupported or capped rows.
5. Run Lighthouse again using the same device/settings and import After fix. Inspect comparison as before.

The locator still validates the selector, exact query-free HTTP(S) page URL, DOM-size bound and exactly one matching element, with no page changes. For a resource-only finding, complex selector, or URL mismatch, use the displayed manual Network/Elements instructions. Copy is explicitly user-triggered; no clipboard or other new extension permissions. Element, Live and Lighthouse workflows remain available; Element intelligence retains its existing arrangement.

## Priority and evidence policy

High/Medium/Review are DevInspect investigation priorities, not Lighthouse scores or security severity:
- High: measured poor CWV lab metric, at least 1 MiB reported byte-saving opportunity, or failed HTTPS audit.
- Medium: metric needs improvement, at least 100 KiB reported byte-saving opportunity, or failed automated accessibility check.
- Review: other reported findings. Evidence availability and actual user impact still need human assessment.
- Overlapping savings are never summed. A shared URL or selector connects findings for investigation only, not proof of common root cause.
- Good metric thresholds are website experience guidance applied to the single imported run; actual CWV criteria use the 75th percentile of real-user measurements. No field compliance claim.

Each report is capped at 5 MiB, 120 findings, 500 audit references per supported category, 50 normalized evidence rows per audit and bounded nested traversal. Supported category references and valid numeric scores only; manual/informational/error/not-applicable entries are not findings. Unsupported detail shapes may not produce rows. Evidence lists are rendered only when expanded.

## Element intelligence

Select an element in Chrome Elements, switch to DevInspect and Analyze selected element. Expand findings for guidance. After a manual edit on your own test page, analyze the same element again without reloading for best-effort comparison. Phase 2's read-only element analysis continues to work independently of imported reports.

## Security and privacy

No declared permissions, host permissions, service worker, content scripts, persistent storage, telemetry, remote code, outbound fetches or automatic page modifications. A restrictive extension CSP is declared. Manual analysis only; opening the panel reads page metadata, navigation invalidates element snapshots. The fixed authored DevTools expression needed for $0 executes in the inspected context; malicious pages can falsify returned data. All imported report and page text is untrusted and rendered with textContent, never as executable markup. Resource query strings, credentials and fragments are removed from displayed URLs; exact sanitized URLs including queries/fragments remain in memory briefly for comparison and correlation. Titles, paths, selectors, node labels and report-provided strings may still contain sensitive data. Imported JSON is never uploaded or persisted; clear the files to discard the in-memory reports.

Main document only; shadow roots and iframes unsupported in the element analyzer. Selected-element and Lighthouse workflows do not traverse the full DOM. Phase 6 live scanning uses an explicitly requested bounded main-document traversal; no continuous observers. Actual inspection has nonzero overhead; benchmark target pages before release. Security findings are passive indicators, not a penetration test or assurance of safety. Not Chrome Web Store reviewed or security certified. Live Chrome integration needs user verification for this version.

## Tests
Node.js 18+ (no dependencies): node --test tests/*.test.mjs
Tests cover engine rules, report import, metric thresholds, comparison, evidence bounds, malicious URL rejection and a mocked panel workflow, informational audit recovery, missing/conflicting evidence, exact resource correlation, restricted locator behavior, Phase 5 recipe selection and safe code boundaries, manual clipboard and checklist behavior (mocked), and report verification. Phase 6 tests exercise a synthetic DOM collector, time/node/resource bounds, redaction, live-rule normalization, live fix planning and mocked panel navigation/filter flow. Phase 7 tests exercise correlation identity, prioritization, deduplication, resource grouping, WordPress clues, escaped HTML and redacted summary exports, local download lifecycle with a mock, contextual export and theme selection. Phase 8 tests cover device-aware lab thresholds, issue-first LCP evidence, safe locate/copy fallbacks, CLS target guidance, removal of the standalone cross-audit UI, and the direct fix-guide and locator flow with a mocked panel. The v0.8.2 flow also tests evidence nested within Lighthouse cards, informational CLS evidence, inline stack/code/checklist persistence, after-fix switching, simplified Live problem cards and their fix-selection buttons, removed Live disclosures. The v0.8.3 tests cover the removed fourth tab, related findings and locator, WordPress and origin clues, unchanged finding counts and no extra scans, stale data clearing, and contextual export isolation. Phase 9 tests cover strict DOM and ARIA findings, inherited hidden focus, valid hidden referenced names, solid-color contrast and target-size review, selected-element integration, bounded scanning, malicious input rejection, and the merged panel and manual checklist. Live Chrome integration, actual local downloads in Chrome, Web Store review and real production-site changes have not been tested.

## References
https://web.dev/articles/vitals
https://web.dev/articles/lcp
https://web.dev/articles/cls
https://developer.chrome.com/docs/performance/insights/lcp-breakdown
https://developer.chrome.com/docs/performance/insights
https://developer.chrome.com/docs/extensions/how-to/devtools/extend-devtools
https://developer.chrome.com/docs/performance/insights/cache
https://developer.chrome.com/docs/performance/insights/image-delivery
https://developer.chrome.com/docs/lighthouse/overview
https://developer.chrome.com/docs/extensions/reference/api/devtools/inspectedWindow

https://web.dev/articles/optimize-lcp
https://www.w3.org/WAI/tutorials/images/decision-tree/
https://developer.wordpress.org/reference/functions/wp_enqueue_script/
https://developer.wordpress.org/reference/functions/wp_get_attachment_image/
https://nextjs.org/docs/app/api-reference/components/image
https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control

https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming/transferSize
https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Mixed_content
https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag
https://www.w3.org/WAI/tutorials/forms/labels/

https://developer.wordpress.org/reference/functions/wp_enqueue_script/
https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static
https://developer.mozilla.org/en-US/docs/Web/API/URL/revokeObjectURL_static

https://developer.chrome.com/docs/lighthouse/performance/first-contentful-paint
https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time
https://developer.chrome.com/docs/lighthouse/performance/speed-index

https://www.w3.org/WAI/test-evaluate/
https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum
https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum
https://www.w3.org/TR/wai-aria-1.2/
