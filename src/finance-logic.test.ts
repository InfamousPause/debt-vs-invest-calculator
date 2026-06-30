import test from 'node:test';
import assert from 'node:assert';
import {
  calculateDecision,
  getFederalOrdinaryMarginalRate,
  getFederalCapitalGainsMarginalRate,
  getNIITRateAddition,
  calculateEffectiveDebtRate,
  calculateEffectiveInvestmentRate
} from './finance-logic.ts';
import type { InputParams } from './finance-logic.ts';

test('Tax Bracket Marginal Rate Lookups', () => {
  // Single, 2026 ordinary income
  assert.strictEqual(getFederalOrdinaryMarginalRate(10000, 'single'), 0.10);
  assert.strictEqual(getFederalOrdinaryMarginalRate(30000, 'single'), 0.12);
  assert.strictEqual(getFederalOrdinaryMarginalRate(80000, 'single'), 0.22);
  assert.strictEqual(getFederalOrdinaryMarginalRate(150000, 'single'), 0.24);
  assert.strictEqual(getFederalOrdinaryMarginalRate(220000, 'single'), 0.32);
  assert.strictEqual(getFederalOrdinaryMarginalRate(300000, 'single'), 0.35);
  assert.strictEqual(getFederalOrdinaryMarginalRate(700000, 'single'), 0.37);

  // MFJ, 2026 ordinary income
  assert.strictEqual(getFederalOrdinaryMarginalRate(20000, 'married_joint'), 0.10);
  assert.strictEqual(getFederalOrdinaryMarginalRate(80000, 'married_joint'), 0.12);
  assert.strictEqual(getFederalOrdinaryMarginalRate(150000, 'married_joint'), 0.22);
  assert.strictEqual(getFederalOrdinaryMarginalRate(300000, 'married_joint'), 0.24);
});

test('NIIT Appears Only Above Thresholds', () => {
  assert.strictEqual(getNIITRateAddition(180000, 'single'), 0);
  assert.strictEqual(getNIITRateAddition(220000, 'single'), 0.038);
  assert.strictEqual(getNIITRateAddition(240000, 'married_joint'), 0);
  assert.strictEqual(getNIITRateAddition(260000, 'married_joint'), 0.038);
});

test('Student Loan Interest Phaseouts for 2026', () => {
  const debtRate = 0.06;
  const annualInterest = 2000;
  const stateTax = 0.05;

  // Single below phaseout ($85,000 threshold)
  const below = calculateEffectiveDebtRate(
    debtRate, 'student_loan', annualInterest, 70000, 'single', 0.12, stateTax, false, 0, 0
  );
  assert.ok(Math.abs(below.rate - 0.0528) < 0.0001);

  // Single in phaseout range ($85,000 - $100,000) -> $92,500 is exactly midpoint (50% deduction)
  const partial = calculateEffectiveDebtRate(
    debtRate, 'student_loan', annualInterest, 92500, 'single', 0.22, stateTax, false, 0, 0
  );
  assert.ok(Math.abs(partial.rate - 0.0534) < 0.0001);

  // Single above phaseout ($100,000+)
  const above = calculateEffectiveDebtRate(
    debtRate, 'student_loan', annualInterest, 110000, 'single', 0.24, stateTax, false, 0, 0
  );
  assert.strictEqual(above.rate, debtRate);
});

test('OBBBA Car Loan Deduction for 2026 (Including Step-Down & MFS)', () => {
  const debtRate = 0.06;
  const annualInterest = 3000;

  // Single below phaseout ($100,000 threshold)
  const below = calculateEffectiveDebtRate(
    debtRate, 'car_loan', annualInterest, 90000, 'single', 0.22, 0.05, false, 0, 0
  );
  // Allowed full deduction of 3000. Savings = 3000 * 0.22 = 660.
  // Effective Rate = ((3000 - 660) / 3000) * 0.06 = 0.0468 (4.68%)
  assert.ok(Math.abs(below.rate - 0.0468) < 0.0001);

  // Single in phaseout step-down ($100,000 - $150,000)
  // Income is $120,500. Excess = $20,500.
  // Steps = Math.ceil(20500 / 1000) = 21 steps.
  // Reduction = 21 * 200 = $4,200.
  // Effective Cap = 10000 - 4200 = $5,800.
  // Since annual interest is $3,000 (below cap), full deduction of $3,000 is allowed!
  const partialBelowCap = calculateEffectiveDebtRate(
    debtRate, 'car_loan', annualInterest, 120500, 'single', 0.24, 0.05, false, 0, 0
  );
  assert.ok(Math.abs(partialBelowCap.rate - 0.0456) < 0.0001); // 3000 * (1 - 0.24) = 2280 net interest, effective rate = 4.56%

  // Single in phaseout where Cap cuts interest deduction
  // Income is $135,500. Excess = $35,500.
  // Steps = Math.ceil(35500 / 1000) = 36 steps.
  // Reduction = 36 * 200 = $7,200.
  // Effective Cap = 10000 - 7200 = $2,800.
  // Allowed deduction = Math.min(3000, 2800) = 2800.
  // Tax savings = 2800 * 0.24 = 672.
  // Net interest = 3000 - 672 = 2328.
  // Effective rate = (2328/3000) * 0.06 = 0.04656 (4.656%)
  const partialCutByCap = calculateEffectiveDebtRate(
    debtRate, 'car_loan', annualInterest, 135500, 'single', 0.24, 0.05, false, 0, 0
  );
  assert.ok(Math.abs(partialCutByCap.rate - 0.04656) < 0.0001);

  // Single at boundary check ($150,001) - returns exactly $0 deduction (no residual)
  const aboveBoundary = calculateEffectiveDebtRate(
    debtRate, 'car_loan', annualInterest, 150001, 'single', 0.32, 0.05, false, 0, 0
  );
  assert.strictEqual(aboveBoundary.rate, debtRate);

  // Married Filing Separately - allowed, uses Single limits ($100k-$150k)
  const mfsBelow = calculateEffectiveDebtRate(
    debtRate, 'car_loan', annualInterest, 90000, 'married_separate', 0.22, 0.05, false, 0, 0
  );
  assert.ok(mfsBelow.rate < debtRate);
});

test('Mortgage Interest Deduction Itemization & Exact OBBBA 37% Bracket Limit', () => {
  const debtRate = 0.05;
  const annualInterest = 15000;
  const stateTax = 0.05;
  const fedTax = 0.22;

  // Case 1: Standard Deduction is used (does not itemize)
  const stdDec = calculateEffectiveDebtRate(
    debtRate, 'mortgage', annualInterest, 100000, 'single', fedTax, stateTax, false, 5000, 2000
  );
  assert.strictEqual(stdDec.rate, debtRate);

  // Case 2: exact 37% bracket reduction logic
  // Taxpayer income: $700,000 (top 37% bracket, threshold starts at $640,600).
  // Excess income above threshold: 700000 - 640600 = 59400.
  // SALT cap reduced to floor of 10000.
  // Charity: 10000. Base deductions = 20000. Standard deduction is 16100.
  // Mortgage interest: 10000. Total itemized = 30000.
  // Deductions are reduced by 2/37 of the lesser of (a) total deductions or (b) income excess.
  // Base deductions (no mortgage) = 20000. Excess is 59400.
  // Reduction without mortgage = (2/37) * min(20000, 59400) = (2/37) * 20000 = 1081.08
  // Net base deduction = 20000 - 1081.08 = 18918.92
  // With mortgage = 30000.
  // Reduction with mortgage = (2/37) * min(30000, 59400) = (2/37) * 30000 = 1621.62
  // Net with mortgage deduction = 30000 - 1621.62 = 28378.38
  // Incremental federal deduction = 28378.38 - 18918.92 = 9459.46
  // Federal tax savings = 9459.46 * 0.37 = 3500.00
  // State savings = 10000 * 0.05 = 500.00
  // Total tax savings = 3500 + 500 = 4000.00
  // Net interest paid = 10000 - 4000 = 6000.00
  // Effective rate = (6000/10000) * 0.05 = 0.03 (3.00%)
  const exceedsTopBracket = calculateEffectiveDebtRate(
    debtRate, 'mortgage', 10000, 700000, 'single', 0.37, stateTax, true, 20000, 10000
  );
  assert.ok(Math.abs(exceedsTopBracket.rate - 0.03) < 0.0001);
});

test('Investment Tax Drag, Horizonal Edge Cases & State Retire Exemption', () => {
  const returnRate = 0.08;
  const stateTax = 0.06;
  const fedTax = 0.24;
  const totalTax = fedTax + stateTax;

  // $0 HYSA yield - doesn't crash, returns 0
  const zeroHysa = calculateEffectiveInvestmentRate(0, 'hysa', 120000, 'single', fedTax, stateTax, 10);
  assert.strictEqual(zeroHysa.rate, 0);

  // Negative expected return on stocks (capAppreciationYield < 0) - tests guard fallback
  const negativeStock = calculateEffectiveInvestmentRate(-0.02, 'taxable_stocks', 120000, 'single', fedTax, stateTax, 10);
  // Applied flat capital gains drag: -0.02 * (1 - (0.15 + 0)) = -0.02 * 0.85 = -0.017
  assert.ok(Math.abs(negativeStock.rate - (-0.017)) < 0.0001);

  // Time horizon of 1 year on Traditional IRA - does not blow up
  const oneYearIra = calculateEffectiveInvestmentRate(0.08, 'traditional_ira', 120000, 'single', 0.22, 0.05, 1, true);
  // (1.08)^1 * (1 - 0.27) = 1.08 * 0.73 = 0.7884. Effective return = 0.7884 - 1 = -0.2116 (-21.16%)
  assert.ok(Math.abs(oneYearIra.rate - (-0.2116)) < 0.0001);

  // State Tax retirement exemption flag (e.g. Pennsylvania PA IRA withdrawal)
  const exemptStateRetire = calculateEffectiveInvestmentRate(0.08, 'traditional_ira', 120000, 'single', 0.22, 0.05, 10, false);
  // Excluded state tax (only 22% federal tax applied). (1.08)^10 = 2.158925. Net = 2.158925 * (1 - 0.22) = 1.68396.
  // Annualized return = (1.68396)^(1/10) - 1 = 0.05347 (5.347%)
  assert.ok(Math.abs(exemptStateRetire.rate - 0.05347) < 0.0005);
});

test('Comprehensive Decision Outputs & Liquidity Alerts', () => {
  const params: InputParams = {
    income: 90000,
    filingStatus: 'single',
    stateTaxRate: 0.05,
    stateTaxOnRetirement: true,
    itemizeDeductions: false,
    saltPaid: 0,
    charitableContributions: 0,
    emergencyFundMonths: 0, // DANGER
    timeHorizonYears: 10,
    debtBalance: 15000,
    debtRate: 0.07,
    debtType: 'consumer',
    annualInterestPaid: 1050,
    investmentExpectedReturn: 0.08,
    assetClass: 'hysa'
  };

  const dangerResult = calculateDecision(params);
  assert.strictEqual(dangerResult.liquidityScore, 'danger');
  assert.ok(dangerResult.recommendation.startsWith('DANGER:'));

  // Switch to safe emergency fund
  params.emergencyFundMonths = 6;
  const safeResult = calculateDecision(params);
  assert.strictEqual(safeResult.liquidityScore, 'safe');
  assert.ok(safeResult.effectiveInvestmentRate < safeResult.effectiveDebtRate);
  assert.ok(safeResult.recommendation.includes('Math strongly favors paying off your consumer debt'));
});
