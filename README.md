# 📊 Pay Off Debt or Invest Calculator — Tax-Adjusted (2026)

A premium, high-trust capital allocation simulator designed to mathematically determine whether a user should pay off debts (mortgage, student loans, car loans, consumer debt) or invest capital across major asset classes.

**🌐 Live Website:** [https://debt-vs-invest-calculator.pages.dev/](https://debt-vs-invest-calculator.pages.dev/)

---

## 🚀 Key Features

*   **Interactive Decision Hub:** A glowing concentric dial dashboard displaying localized percentage spreads and guaranteed payoff returns.
*   **Marginal Tax-Drag Engine:** real-time calculations using **2026 post-TCJA tax brackets**, standard deductions, and Net Investment Income Tax (NIIT) thresholds.
*   **Deduction Cap Simulators:**
    *   **OBBBA Car Loan Deductions:** Step-wise phase-outs for US-assembled vehicles.
    *   **Student Loan Phase-outs:** Bracket restrictions based on Filing Status.
    *   **Mortgage Interest Itemization Caps:** Real-time SALT limitations and high-earner reduction formulas.
*   **Asset Class Yield Comparisons:** Compares nominal yields against tax drags side-by-side (HYSA, T-Bills, Taxable Stocks with capital gains deferral, Roth IRA, and Traditional IRA).
*   **Visual FAQs Accordion:** Answers key user queries (e.g., *"Is mortgage interest tax deductible in 2026?"*, *"Does HYSA interest get taxed?"*).
*   **URL Scenario Sharing:** Every slider adjustment updates browser query parameters in real time for instant scenario sharing.
*   **Unit Tested Math:** Tested logic checks ensuring bulletproof bracket lookups.

---

## 🛠️ Technology Stack

*   **Framework:** Astro (Static Site Generation for fast load times & Core Web Vitals)
*   **UI Components:** React (Hydrated islands for dynamic sliders)
*   **Styling:** Tailwind CSS v4 (Stark Vercel/Groww off-white developer grid theme)
*   **Icons:** Lucide React

---

## 💻 Local Development Setup

To run this project locally, execute the following commands in the workspace root:

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Development Server
Launches local hot-reloading server at [http://localhost:4321](http://localhost:4321):
```bash
npm run dev
```

### 3. Run Math Logic Unit Tests
Runs Vitest test cases validating the marginal tax engine calculations:
```bash
npm test
```

### 4. Build Static Site For Production
Compiles static HTML pages and compressed assets into `./dist/`:
```bash
npm run build
```

---

## 📂 Codebase Architecture

```text
/
├── public/
│   ├── og-image.png             # 1200x630px social media share preview card
│   ├── sitemap.xml              # Crawl sitemap index
│   └── robots.txt               # Crawler accessibility settings
├── src/
│   ├── components/
│   │   └── CalculatorDashboard.tsx   # React interactive sliders, dial UI, and tables
│   ├── layouts/
│   │   └── Layout.astro              # Main HTML frame, SEO meta tags, and structured schemas
│   ├── pages/
│   │   └── index.astro               # Onboarding landing page and FAQ accordion sections
│   ├── finance-logic.ts              # Post-TCJA 2026 tax tables & logic engine
│   └── finance-logic.test.ts         # Math logic validation test suite
```

---

## ⚖️ Disclaimer
*This tool is provided for educational and illustrative purposes only, and does not constitute financial, investment, legal, or tax advice.*
