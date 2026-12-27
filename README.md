# RiskWise AI

A local workspace for drafting and reviewing business risks. Compare a payment launch with a retail migration, or start a new assessment. The sample ratings are fictional. A high score helps prioritize questions and does not establish a probability, legal finding or expected loss.

![Digital payments sample dashboard](docs/overview.png)

[Mobile risk details in dark mode](docs/detail.png) · [Accessibility and test results](docs/QA.md)

## Run locally

Use Python 3.11–3.13. On Windows double-click **start.bat** and open http://127.0.0.1:8765 in your browser. On a new machine the first run downloads the dependencies. Alternatively run these commands from this folder in PowerShell.

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python app.py
```

Keep the terminal open while using the app. Press Ctrl+C in that terminal to stop it. The server only listens on the loopback address. It has no user authentication. Use it on a trusted computer and do not expose it publicly. Local history is stored in an unencrypted riskwise.db in this folder. Changes to sample assessments also persist. Keep the database, exports and .env private.

## Try a two-minute demo

1. Open Digital payments launch. In the heatmap select likelihood 5 and impact 4 to see Payment gateway outage.
2. Open the risk, read the assumptions and choose Edit risk. Assign an owner and change the likelihood to 2 after a hypothetical successful failover test. The score moves from 20 to 8. This is a manual judgment.
3. Compare distributions across scenarios. Compare percentages alongside counts because register sizes differ. Export PDF includes all recorded risks even when a filter is active.
4. Select New assessment and Manual entry to add your own risks without sending data to a model.

## Review and export

- Open a risk to see its calculation, review state and recorded changes. Accept a suggestion, edit its ratings or add evidence, or reject it. Rejected suggestions leave the totals and can be restored from the register. Pending and unverified entries count while active.
- Use **Save view** to store the search text, filters and sort order for this assessment in this browser. **Saved views** lets you apply or remove a view. Clearing site storage removes saved views.
- Select matching rows and choose **Edit selected** to update owners or statuses together. Review the selection before applying. Changing filters clears selection.
- **Export CSV** includes selected rows or all matches in the current order. Spreadsheet formula prefixes are escaped. Keep downloads private because they include reviewer evidence, owners and assumptions. PDF covers the whole register.
- On mobile, **More** opens the scoring guide and PDF export. Theme settings are in the navigation menu. Use the information buttons for risk definitions.

## Enable optional Groq drafts

Copy .env.example to .env, enter a private GROQ_API_KEY locally and restart the server. Set GROQ_MODEL to a chat model available in your account. Never paste a key in the notebook. The Groq option sends the scenario and model-generated context to Groq. Use synthetic or anonymized data. API use can incur charges. The token count appears when the model returns usage metadata and covers the original draft only.

## How it works

Open RiskWise.ipynb in VS Code with the project interpreter for a no-key exercise. The real workflow is in engine.py.

1. PromptTemplate formats the scenario. ChatGroq produces a short summary and StrOutputParser returns text.
2. RunnablePassthrough.assign preserves the original scenario and attaches context. A second prompt requests a JSON register with reasons, owner roles and mitigations.
3. Pydantic rejects malformed data before SQLite saves it. The model suggests ratings, never the final score. No external evidence is retrieved. Human review is required.
4. Python multiplies likelihood by impact. Both are integers from 1 to 5. Low spans 1–4, moderate 5–9, high 10–16 and critical 17–25. These project thresholds are illustrative. Marking an item mitigated preserves its rating until someone reassesses it.
5. app.py handles SQLite, HTTP and ReportLab exports. The browser uses plain HTML, CSS and JavaScript. Reports use a deterministic executive summary. Windows Arial supports the sample currency symbol. Other systems may lack some glyphs.

## Tests

Run `.venv\Scripts\python -m unittest -v` on Windows. The tests cover scoring, validation, simulated chain responses and a temporary database with a PDF round trip. They do not measure the quality of live model predictions.

For browser checks, install Node.js and Google Chrome, then run the following from the project directory. The suite uses an isolated database and simulated AI. Screenshots and the audit JSON go to `qa-results/`.

```powershell
npm ci --ignore-scripts
.venv\Scripts\python check_ui.py
```
