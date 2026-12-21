<div align="center">

# 🔍 DevInspect

### Developer Intelligence for Chrome DevTools

**Inspect smarter. Understand issues. Fix with confidence.**

![Chrome](https://img.shields.io/badge/Chrome-DevTools-4285F4?logo=googlechrome&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?logo=javascript&logoColor=black)
![Manifest](https://img.shields.io/badge/Manifest-V3-2563EB)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![Privacy](https://img.shields.io/badge/Privacy-Local_First-16A34A)

[Features](#features) · [Installation](#installation) · [How to use](#how-to-use) · [Privacy](#privacy--security)

</div>

---

## What is DevInspect?

DevInspect is a local-first Chrome DevTools extension that turns website diagnostics into actionable developer guidance. It connects observed issues with evidence, suggested solutions, stack-specific code examples and manual verification steps.

It complements Chrome Lighthouse and DevTools rather than replacing their audit engines.

## Features

| Module | What you can investigate |
| :--- | :--- |
| ♿ Accessibility | Alternative text, labels, ARIA, headings, contrast and target-size review |
| 🔎 Technical SEO | Metadata, canonical URLs, robots directives, headings and structured data hints |
| ⚡ Performance | Resource timing, image sizing, loading hints, scripts and DOM complexity |
| 🛡️ Security | Mixed-content references, form destinations, SRI and selected CSP markup |
| 🧩 Technical | Duplicate IDs, invalid attributes, unresolved references and document markup |
| 💡 Fix intelligence | Conditional solutions, stack-specific examples and verification checklists |
| 📊 Reporting | Local HTML and JSON exports, with optional evidence paths |

## Three dedicated workspaces

*Browser-rendered screenshots of the actual panel HTML and CSS in its initial workspace states. They do not represent completed live audits.*

### 1. Element Intelligence

Inspect an individual element and review applicable findings, evidence and suggested fixes.

![element workspace](docs/screenshots/element-workspace.png)



### 2. Lighthouse Intelligence

Import Lighthouse JSON, interpret reported metrics and investigate prioritized findings. Compare baseline and after-fix reports using comparable settings.

![lighthouse workspace](docs/screenshots/lighthouse-workspace.png)



### 3. Live Page Intelligence

Manually scan the current page without importing a Lighthouse report. Filter findings by module or priority, inspect evidence and open fix guides.

![live workspace](docs/screenshots/live-workspace.png)



## Installation

1. Clone or download this repository.
2. Open `chrome://extensions` in Google Chrome.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the directory containing `manifest.json`.
5. Open a normal HTTP(S) website and launch DevTools.
6. Select **DevInspect** (check the overflow menu if necessary).

## How to use

**Inspect an element:** In Chrome Elements, select a node. Switch to DevInspect → Element intelligence → Analyze selected element.

**Analyze Lighthouse:** Run Lighthouse in Chrome, export its JSON report and import it as Baseline in Lighthouse intelligence. Review findings, make changes in your own code and import a comparable After fix report.

**Scan a live page:** Open Live page intelligence → Scan live page. Select a module, expand a finding and inspect its evidence. Use Locate in Elements where supported, or copy the selector and inspect manually.

**Resolve findings:** Open Fix guide & code, choose an applicable stack, review the suggested solution and follow the verification checklist. Rescan after making changes.

**Export:** Choose HTML or JSON from the active workspace. Review the report before sharing; evidence paths are optional.

## How it works

```mermaid
flowchart LR
 A[Selected element] --> D[DevInspect]
 B[Lighthouse JSON] --> D
 C[Manual live scan] --> D
 D --> E[Prioritized findings]
 E --> F[Evidence and fix guidance]
 F --> G[Manual verification]
 E --> H[HTML or JSON report]
```

## Technology stack

- HTML5, CSS3 and modern JavaScript ES modules
- Chrome Extension Manifest V3 and DevTools APIs
- Native browser DOM and Performance APIs
- Node.js built-in test runner
- No external API or paid service required

## Privacy & security

DevInspect runs locally and performs user-triggered, bounded, read-only inspection. It does not declare host permissions, use telemetry, persist imported reports, submit forms or automatically modify pages. Reports can still contain sensitive titles, paths or selectors; review them before sharing.

## Testing

Requires Node.js 18 or later.

```bash
node --test tests/*.test.mjs
```

Automated tests cover rule logic, evidence handling, report import/export and mocked DevTools workflows. Real Chrome integration and manual accessibility checks remain important before release.

## License

Distributed under the [MIT License](LICENSE).

## Limitations

DevInspect is an investigation aid, not a compliance certificate, penetration test, full crawler or replacement for Lighthouse. Live scans are bounded to the main document; frames and shadow roots are not fully covered. Lab metrics are not field Core Web Vitals. Security findings are passive observations, and suggested fixes require human verification.

---

<div align="center">

**Built by [Niraj Narkhede](https://github.com/nnnirajn)**

Made for developers who care about the quality of the web.

</div>
