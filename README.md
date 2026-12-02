# GridGit

**Drop any data or file. Get every corporate chart in under a second. Present to leadership or save your workspace.**

GridGit is a fast, zero-setup visual analytics and presentation workspace built for companies, founders, analysts, and teams. Paste raw numbers, drop a spreadsheet, or type plain-English tweaks to immediately generate interactive visuals, customize boardroom slides, and save reusable workspaces—without writing formulas or configuring complex tools.

---

## Key Features

### 1. Instant Data & File Ingestion (< 1 Second)
* **Universal Input:** Drop `.xlsx`, `.xls`, `.csv`, or `.json` files, paste spreadsheet tables, or enter plain-text key-value data (e.g., `Q1 Revenue: 120000, Q2 Revenue: 155000, Q3 Revenue: 190000`).
* **Client-Side Parsing:** Structured files and numeric inputs parse instantaneously in the browser via SheetJS so charts render on every keystroke, paste, or file drop.
* **AI Fallback & Data Tweaks:** Use the built-in **"Ask GridGit AI..."** bar to parse unstructured text or run instant transformations (*"Sort highest to lowest"*, *"Add 18% GST column"*, *"Calculate variance % vs target"*).

### 2. Complete Corporate Chart Suite
Every dataset automatically renders a synchronized, interactive gallery of corporate visuals:
* **KPI Metric Strip:** Auto-calculated Total, Average, Peak, Lowest, and Growth / Variance %.
* **Comparison & Ranking:** Barbell / Dumbbell gap charts, Vertical Column charts, Horizontal Ranked leaderboards, and Stacked Bar charts.
* **Part-to-Whole & Hierarchy:** Pie charts, Donut charts with center totals, and Treemaps.
* **Trends & Flows:** Multi-series Line charts, Area charts, Waterfall variance bridges, and Stage-by-Stage Conversion Funnels.
* **Distribution & Multi-Axis:** Radar / Spider scorecards and Scatter plots.
* **Chart Controls:** Export any visual as a high-resolution PNG, expand fullscreen, or pin key visuals directly to your presentation deck.

### 3. Boardroom Presentation Mode
* **One-Click Slide Deck:** Switch to **"Present to Leadership"** for a clean, distraction-free widescreen presentation of pinned charts.
* **Corporate Themes & Export:** Choose from executive color presets (*Executive Navy*, *Slate Minimal*, *Emerald Growth*), navigate slides interactively with live hover tooltips, and export directly to PDF or print.

### 4. Save & Load Workspaces
* **Persistent Projects:** Save datasets, pinned charts, and presentation themes to **"My Saved Projects"** via local browser storage.
* **Portable Project Files:** Export and re-import complete workspaces as `.json` or `.xlsx` files anytime.

---

## Security & Architecture

* **Server-Side AI Proxy:** Gemini API keys remain strictly on the server—never exposed to the client bundle.
* **Resilient Execution:** Built-in payload validation, automatic exponential backoff retries, and model fallback handling.
* **Safe Rendering:** All user-supplied data and AI-generated outputs render strictly through safe React bindings.

---

## Tech Stack

* **Frontend:** React, TypeScript, Tailwind CSS
* **Data Parsing:** SheetJS (`xlsx`) + fast client-side tabular/text parsers
* **Visualization:** Responsive interactive SVG / Canvas charting engine
* **AI Engine:** Server-side Gemini API integration

---

## Getting Started

1. **Clone the repository**
   ```bash
   git clone [https://github.com/rehans252004/GridGit.git](https://github.com/rehans252004/GridGit.git)
   cd GridGit
