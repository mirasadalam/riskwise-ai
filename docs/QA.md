# RiskWise AI review

The Windows test run used Chrome 159 and axe-core 4.14.1 with a temporary SQLite database. Screenshots show fictional sample records. The configured AI indicator in the screenshots reflects a test stub.

| Check | Result |
|---|---|
| Python unit and integration tests | 10 passed, including scoring, validation, storage and PDF output |
| Browser accessibility | 72 scans, zero automated violations under the selected WCAG A/AA and best-practice rules |
| Reflow | No page overflow detected at 320, 390, 540, 768, 900, 901, 1024, 1280 or 1440 CSS pixels |
| Gauge contrast | Score and scale measured 16.19 and 6.37 to 1 in light mode, 15.43 and 9.06 to 1 in dark mode |

The suite scanned overview, scoring guide, register, risk details, editing, history, comparison and creation in both themes at 390 and 1440 pixels. Sixteen scans covered saved views, selection, bulk editing and risk tooltips. Eight scans covered suggestion review and rejection, and four covered the collapsed sidebar and mobile More dialog. Two scans checked the open mobile menu after scrolling in light and dark mode. Five additional scans covered empty search, an empty register, a history chart and two failure states. The SVG gauge prevented axe from identifying the background, so the suite checked both text colours against the card surface separately.

Keyboard checks included heatmap activation, panel scrolling, Escape and focus restoration. Other checks covered filtering, comparison swaps, failed requests, retries, saving and reopening records. The PDF priority summary now excludes mitigated risks.

Additional menu checks passed at 540 by 710, 556 by 714, 844 by 390 and 320 by 480 pixels, including resizing to desktop with the menu open. No unexpected HTTP errors or uncaught page exceptions occurred. The two simulated failures returned the expected 502 and 503 responses.

The suite also checked that Next risks omits the highest priority, empty cells omit severity text, token usage appears in the scoring guide and mobile comparison exports target the correct assessment. Some contrast checks behind overlays and the sticky header remained inconclusive.

Saved filters were reapplied after reloading. CSV tests compared selected and filtered row counts and verified quoting and spreadsheet formula escaping. A three-risk owner and status update persisted after reload. Invalid selections and unsupported fields were rejected in backend tests.

Four scans covered reviewer confidence in the detail panel and one covered a sorted tie. Tests verified evidence requirements, change history, restoration, bulk edits, persistence, CSV labels and both confidence sort orders on two 20/25 risks.

## Review limits

Automated checks cannot establish full WCAG conformance. Screen reader sessions, physical phones, Firefox, Safari and live Groq responses remain unverified in this run. Follow the README to repeat the tests.
