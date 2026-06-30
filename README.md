# Debt vs. Invest Calculator

A premium, high-trust, tax-adjusted capital allocation simulator built with **AstroJS, React, Tailwind CSS v4, and Lucide Icons**. 

This microtool calculates the mathematically correct choice between paying off debts (student loans, car loans, mortgages) and investing across 5 major asset classes, factoring in W-2 income brackets, state tax presets, and IRS deductions in real-time.

---

## 🚀 Key Features

*   **3-Step Onboarding Hero Section:** A welcoming layout introducing the value of tax-drag analysis and orienting users before presenting the interactive sliders.
*   **Verdict Console Centerpiece:** A glowing concentric dial inspired by high-stress emergency response hubs:
    *   🟢 **Green Glow:** Investing is preferred (displays the exact positive annualized spread).
    *   🔴 **Red Glow:** Paying off debt is preferred (displays the guaranteed payoff advantage).
*   **Emergency Fund Reserves Alert:** Displays inline status warning badges (`[ 🔴 Danger ]`, `[ 🟡 Caution ]`, `[ 🟢 Safe ]`) next to the emergency fund slider, prompting users to prioritize liquidity before investment spreads.
*   **Dynamic Yield Grid Table:** Compares nominal rates, federal tax drags, state tax drags, and effective after-tax yields side-by-side for:
    *   HYSA / CD
    *   T-Bills (3-Month, State Tax Exempt)
    *   Taxable Index Fund Stocks (Compounded dividend drag + deferred capital gains)
    *   Roth IRA / HSA (Tax-Free Growth)
    *   Traditional IRA (Deferred Growth + Retirement distributions)
*   **URL State Syncing:** Automatically synchronizes every slider change with browser query parameters (`?income=100000&status=single...`) for instant scenario sharing.
*   **Step-by-Step Math Log:** An expandable accordion displaying the precise mathematical operations, brackets, and deduction phase-outs used by the finance engine.

---

## 🔬 Core Tax Engine & Math Formulas

The calculator accounts for advanced US tax codes to find the exact net spreads:

1.  **Marginal Income Tax Brackets:** Matches 2026 federal brackets based on Filing Status (Single, married joint, married separate, head of household) to assess ordinary taxes on interest income.
2.  **Net Investment Income Tax (NIIT):** Assesses a `3.8%` tax surcharge on passive income when AGI exceeds thresholds ($200k Single / $250k MFJ).
3.  **Qualified Stock Drag:** Models stock compounding by applying a `1.3%` annual qualified dividend tax drag + deferred capital gains tax paid at liquidation at the end of the time horizon, annualized back.
4.  **Traditional IRA Deferral:** Compounds growth tax-free, exempts interest from NIIT, and applies state tax on retirement distributions (exempting states like PA, IL, and MS).
5.  **OBBBA Car Loan Deductions (2025–2028):** Models the above-the-line deduction up to $10,000, phasing out in step-wise $200 reductions per $1,000 of MAGI between $100k–$150k (Single/MFS) and $200k–$250k (Joint) on US-assembled vehicles.
6.  **Mortgage Interest Itemization Cap:** Models federal itemized deduction limits based on AGI levels, reducing mortgage deductibility benefits when exceeding the 37% bracket threshold.

---

## 🛠️ Project Setup

All commands are run from the project root:

### 1. Install Dependencies
```sh
npm install
```

### 2. Run Local Development Server
Starts the dev server at [http://localhost:4321](http://localhost:4321) with hot-reloading:
```sh
npm run dev
```

### 3. Run Production Build
Compiles static HTML pages and bundles assets into the `./dist/` directory:
```sh
npm run build
```

### 4. Preview Production Build Locally
Verify the production-compiled pages locally:
```sh
npm run preview
```

### 5. Run Calculations Unit Tests
Runs the Vitest engine verifying the tax math brackets and calculation logic:
```sh
npm test
```

---

## 📂 Project Structure

```text
/
├── src/
│   ├── components/
│   │   └── CalculatorDashboard.tsx   # React calculator UI, Verdict dial, and inputs
│   ├── layouts/
│   │   └── Layout.astro              # Main HTML skeleton, Google fonts, and grid pattern
│   ├── pages/
│   │   └── index.astro               # Landing Page entry with Onboarding Hero cards
│   ├── styles/
│   │   └── global.css                # Global CSS stylesheet & Tailwind imports
│   ├── finance-logic.ts              # Core tax engine calculations & logic library
│   └── run-calc.ts                  # Local CLI math testing runner
├── package.json                      # Project scripts & dependencies
└── tsconfig.json                     # TypeScript compiler configuration
```

---

## 🎨 Design System
The visual styling is built on a clean, modern, off-white background with a technical grid overlay, matching the high-trust layout guidelines of **Vercel** and **Groww**:
*   **Primary Text:** Stark near-black (`#171717`)
*   **Canvas Canvas:** Pure White (`#ffffff`)
*   **Borders:** Subtle hairlines (`#ebebeb` / `border-neutral-200`)
*   **Green Accent:** `#00D09C` / `#10B981` (high-trust Groww Green)
*   **Red Accent:** `#D32F2F` (high-priority warnings & error boundaries)
*   **Fonts:** `Plus Jakarta Sans` for clean, geometric sans-serif headlines; `Geist Mono` for financial metrics.
