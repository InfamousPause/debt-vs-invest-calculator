/**
 * Centralized Financial Logic Engine (TypeScript)
 * Incorporating 2026 IRS Tax Tables (post-OBBBA permanent TCJA levels)
 */

export type FilingStatus = 'single' | 'married_joint' | 'married_separate' | 'head_of_household';
export type DebtType = 'consumer' | 'student_loan' | 'mortgage' | 'car_loan';
export type AssetClass = 'hysa' | 'cd' | 'tbill' | 'taxable_stocks' | 'roth_ira' | 'traditional_ira';

export interface TaxBracket {
  rate: number;
  min: number;
  max: number;
}

export interface InputParams {
  income: number; // MAGI / Taxable Income
  filingStatus: FilingStatus;
  stateTaxRate: number; // Input as decimal, e.g., 0.05 for 5%
  stateTaxOnRetirement: boolean; // true if home state taxes retirement withdrawals (IRA/401k)
  itemizeDeductions: boolean;
  saltPaid: number; // State and local taxes paid
  charitableContributions: number;
  emergencyFundMonths: number;
  timeHorizonYears: number;
  
  // Debt parameters
  debtBalance: number;
  debtRate: number; // Input as decimal, e.g., 0.06 for 6%
  debtType: DebtType;
  annualInterestPaid: number;

  // Investment parameters
  investmentExpectedReturn: number; // Input as decimal, e.g., 0.08 for 8%
  assetClass: AssetClass;
}

export interface CalculationResult {
  effectiveDebtRate: number;
  effectiveInvestmentRate: number;
  baselineFederalTaxRate: number;
  capitalGainsTaxRate: number;
  niitApplies: boolean;
  netGainAnnualizedPercent: number; // Investment rate - Debt rate
  netGainCompoundedDollars: number; // Value difference over N years on $10k principal
  liquidityScore: 'safe' | 'warning' | 'danger';
  recommendation: string;
  mathExplanation: string[];
}

// 2026 Standard Deductions
export const STANDARD_DEDUCTION: Record<FilingStatus, number> = {
  single: 16100,
  married_joint: 32200,
  head_of_household: 24150,
  married_separate: 16100,
};

// 2026 Federal Income Tax Brackets (Marginal)
export const FEDERAL_BRACKETS: Record<FilingStatus, TaxBracket[]> = {
  single: [
    { rate: 0.10, min: 0, max: 12400 },
    { rate: 0.12, min: 12400, max: 50400 },
    { rate: 0.22, min: 50400, max: 105700 },
    { rate: 0.24, min: 105700, max: 201775 },
    { rate: 0.32, min: 201775, max: 256225 },
    { rate: 0.35, min: 256225, max: 640600 },
    { rate: 0.37, min: 640600, max: Infinity },
  ],
  married_joint: [
    { rate: 0.10, min: 0, max: 24800 },
    { rate: 0.12, min: 24800, max: 100800 },
    { rate: 0.22, min: 100800, max: 211400 },
    { rate: 0.24, min: 211400, max: 403550 },
    { rate: 0.32, min: 403550, max: 512450 },
    { rate: 0.35, min: 512450, max: 768700 },
    { rate: 0.37, min: 768700, max: Infinity },
  ],
  head_of_household: [
    { rate: 0.10, min: 0, max: 17700 },
    { rate: 0.12, min: 17700, max: 67450 },
    { rate: 0.22, min: 67450, max: 105700 },
    { rate: 0.24, min: 105700, max: 201750 },
    { rate: 0.32, min: 201750, max: 256200 },
    { rate: 0.35, min: 256200, max: 640600 },
    { rate: 0.37, min: 640600, max: Infinity },
  ],
  married_separate: [
    { rate: 0.10, min: 0, max: 12400 },
    { rate: 0.12, min: 12400, max: 50400 },
    { rate: 0.22, min: 50400, max: 105700 },
    { rate: 0.24, min: 105700, max: 201775 },
    { rate: 0.32, min: 201775, max: 256225 },
    { rate: 0.35, min: 256225, max: 384350 },
    { rate: 0.37, min: 384350, max: Infinity },
  ],
};

// 2026 Long-Term Capital Gains Tax Brackets
export const CAP_GAINS_BRACKETS: Record<FilingStatus, TaxBracket[]> = {
  single: [
    { rate: 0.00, min: 0, max: 49450 },
    { rate: 0.15, min: 49450, max: 545500 },
    { rate: 0.20, min: 545500, max: Infinity },
  ],
  married_joint: [
    { rate: 0.00, min: 0, max: 98900 },
    { rate: 0.15, min: 98900, max: 613700 },
    { rate: 0.20, min: 613700, max: Infinity },
  ],
  head_of_household: [
    { rate: 0.00, min: 0, max: 66200 },
    { rate: 0.15, min: 66200, max: 579600 },
    { rate: 0.20, min: 579600, max: Infinity },
  ],
  married_separate: [
    { rate: 0.00, min: 0, max: 49450 },
    { rate: 0.15, min: 49450, max: 306850 },
    { rate: 0.20, min: 306850, max: Infinity },
  ],
};

// 2026 NIIT MAGI Thresholds
export const NIIT_THRESHOLDS: Record<FilingStatus, number> = {
  single: 200000,
  married_joint: 250000,
  head_of_household: 200000,
  married_separate: 125000,
};

/**
 * Returns the federal marginal tax rate for ordinary income.
 */
export function getFederalOrdinaryMarginalRate(income: number, status: FilingStatus): number {
  const brackets = FEDERAL_BRACKETS[status];
  for (const b of brackets) {
    if (income > b.min && income <= b.max) {
      return b.rate;
    }
  }
  return 0.37;
}

/**
 * Returns the federal marginal capital gains tax rate.
 */
export function getFederalCapitalGainsMarginalRate(income: number, status: FilingStatus): number {
  const brackets = CAP_GAINS_BRACKETS[status];
  for (const b of brackets) {
    if (income > b.min && income <= b.max) {
      return b.rate;
    }
  }
  return 0.20;
}

/**
 * Calculates the Net Investment Income Tax (NIIT) rate addition if income exceeds the threshold.
 */
export function getNIITRateAddition(income: number, status: FilingStatus): number {
  const threshold = NIIT_THRESHOLDS[status];
  return income > threshold ? 0.038 : 0;
}

/**
 * Calculates the effective debt interest rate taking into account US tax deductions.
 */
export function calculateEffectiveDebtRate(
  debtRate: number,
  debtType: DebtType,
  annualInterestPaid: number,
  income: number,
  filingStatus: FilingStatus,
  fedTaxRate: number,
  stateTaxRate: number,
  itemizeDeductions: boolean,
  saltPaid: number,
  charitableContributions: number
): { rate: number; details: string[] } {
  const details: string[] = [];

  if (debtType === 'consumer') {
    details.push('Consumer debt interest (except qualifying car loans) is never tax-deductible.');
    return { rate: debtRate, details };
  }

  if (debtType === 'car_loan') {
    // 2026 OBBBA Car Loan interest deduction: up to $10,000 deductible above-the-line
    // Phases out between $100k-$150k (Single/HoH/MFS) and $200k-$250k (MFJ)
    const startPhase = filingStatus === 'married_joint' ? 200000 : 100000;
    const endPhase = filingStatus === 'married_joint' ? 250000 : 150000;

    if (income >= endPhase) {
      details.push(`Car loan interest deduction is fully phased out for income over $${endPhase.toLocaleString()} (MAGI: $${income.toLocaleString()}).`);
      return { rate: debtRate, details };
    }

    const maxDeduction = Math.min(annualInterestPaid, 10000);
    
    if (income > startPhase) {
      // Step-down reduction: reduced by $200 for every $1,000 (or fraction thereof) of excess MAGI
      const excess = income - startPhase;
      const steps = Math.ceil(excess / 1000);
      const reduction = steps * 200;
      const effectiveCap = Math.max(0, 10000 - reduction);
      const allowedDeduction = Math.min(annualInterestPaid, effectiveCap);
      const taxSavings = allowedDeduction * fedTaxRate;
      const netInterestPaid = annualInterestPaid - taxSavings;
      const effectiveRate = annualInterestPaid > 0 ? (netInterestPaid / annualInterestPaid) * debtRate : debtRate;

      details.push(`Car loan interest deduction is partially phased out ($200 per $1,000 excess MAGI). Effective cap: $${effectiveCap.toLocaleString()}. Saved $${taxSavings.toFixed(0)} in federal taxes.`);
      return { rate: effectiveRate, details };
    } else {
      const taxSavings = maxDeduction * fedTaxRate;
      const netInterestPaid = annualInterestPaid - taxSavings;
      const effectiveRate = annualInterestPaid > 0 ? (netInterestPaid / annualInterestPaid) * debtRate : debtRate;

      details.push(`Deducted $${maxDeduction.toFixed(0)} of car loan interest (OBBBA). Saved $${taxSavings.toFixed(0)} in federal taxes.`);
      details.push(`Effective car loan rate reduced from ${(debtRate * 100).toFixed(2)}% to ${(effectiveRate * 100).toFixed(2)}%.`);
      return { rate: effectiveRate, details };
    }
  }

  if (debtType === 'student_loan') {
    if (filingStatus === 'married_separate') {
      details.push('Student loan interest deduction is not allowed when filing as Married Filing Separately.');
      return { rate: debtRate, details };
    }

    // 2026 Student Loan MAGI Phase-out limits
    const startPhase = filingStatus === 'married_joint' ? 175000 : 85000;
    const endPhase = filingStatus === 'married_joint' ? 205000 : 100000;

    if (income >= endPhase) {
      details.push(`Student loan interest deduction is fully phased out for income over $${endPhase.toLocaleString()} (MAGI: $${income.toLocaleString()}).`);
      return { rate: debtRate, details };
    }

    const maxDeduction = Math.min(annualInterestPaid, 2500);
    let deductionFactor = 1.0;

    if (income > startPhase) {
      deductionFactor = 1.0 - (income - startPhase) / (endPhase - startPhase);
      details.push(`Student loan interest deduction is partially phased out. Allowed deduction factor: ${(deductionFactor * 100).toFixed(1)}%.`);
    }

    const allowedDeduction = maxDeduction * deductionFactor;
    // Federal ordinary tax savings only (above-the-line deduction)
    const taxSavings = allowedDeduction * fedTaxRate;
    const netInterestPaid = annualInterestPaid - taxSavings;
    const effectiveRate = annualInterestPaid > 0 ? (netInterestPaid / annualInterestPaid) * debtRate : debtRate;

    details.push(`Deducted $${allowedDeduction.toFixed(0)} of student loan interest. Saved $${taxSavings.toFixed(0)} in federal taxes.`);
    details.push(`Effective student loan rate reduced from ${(debtRate * 100).toFixed(2)}% to ${(effectiveRate * 100).toFixed(2)}%.`);
    return { rate: effectiveRate, details };
  }

  if (debtType === 'mortgage') {
    if (!itemizeDeductions) {
      details.push('Mortgage interest is not deductible because you are claiming the Standard Deduction.');
      return { rate: debtRate, details };
    }

    // 2026 SALT Cap: $40,400 base with phase-down starting at $500,000 MAGI ($252,500 for MFS)
    let saltCap = 40400;
    let saltThreshold = 500000;
    let saltFloor = 10000;
    if (filingStatus === 'married_separate') {
      saltCap = 20200;
      saltThreshold = 252500;
      saltFloor = 5000;
    }

    const saltReduction = 0.30 * Math.max(0, income - saltThreshold);
    const allowedSaltCap = Math.max(saltFloor, saltCap - saltReduction);
    const saltDeduction = Math.min(saltPaid, allowedSaltCap);

    const stdDeduction = STANDARD_DEDUCTION[filingStatus];
    const deductionsWithoutMortgage = saltDeduction + charitableContributions;

    const baseDeduction = Math.max(stdDeduction, deductionsWithoutMortgage);
    const withMortgageDeduction = Math.max(stdDeduction, deductionsWithoutMortgage + annualInterestPaid);

    // exact OBBBA Top Bracket Itemized Cap:
    // Deductions are reduced by 2/37ths of the lesser of (a) total deductions or (b) income above 37% bracket start
    const getNetFederalDeduction = (totalDeductions: number, taxableIncome: number, status: FilingStatus) => {
      const threshold37 = FEDERAL_BRACKETS[status].find(b => b.rate === 0.37)?.min || 640600;
      if (taxableIncome <= threshold37) {
        return totalDeductions;
      }
      const excess = taxableIncome - threshold37;
      const reduction = (2 / 37) * Math.min(totalDeductions, excess);
      return totalDeductions - reduction;
    };

    const netFedWithMortgage = getNetFederalDeduction(deductionsWithoutMortgage + annualInterestPaid, income, filingStatus);
    const netFedWithoutMortgage = getNetFederalDeduction(baseDeduction, income, filingStatus);
    const incrementalFedDeduction = Math.max(0, netFedWithMortgage - netFedWithoutMortgage);

    const federalTaxSavings = incrementalFedDeduction * fedTaxRate;
    const stateTaxSavings = Math.max(0, (deductionsWithoutMortgage + annualInterestPaid) - baseDeduction) * stateTaxRate;
    const taxSavings = federalTaxSavings + stateTaxSavings;

    const netInterestPaid = annualInterestPaid - taxSavings;
    const effectiveRate = annualInterestPaid > 0 ? (netInterestPaid / annualInterestPaid) * debtRate : debtRate;

    if (incrementalFedDeduction <= 0 && stateTaxSavings <= 0) {
      details.push('Mortgage interest did not exceed standard deduction limitations; no additional tax savings were generated.');
      return { rate: debtRate, details };
    }

    if (fedTaxRate === 0.37) {
      details.push('High Earner limitation applied (OBBBA): federal tax benefit of itemized deductions reduced by 2/37ths of the lesser of deductions or excess income.');
    }
    details.push(`Itemized deductions total $${(deductionsWithoutMortgage + annualInterestPaid).toLocaleString()} (SALT cap: $${allowedSaltCap.toLocaleString()}) vs Standard Deduction of $${stdDeduction.toLocaleString()}.`);
    details.push(`Mortgage interest created an incremental tax deduction of $${incrementalFedDeduction.toFixed(0)}, saving $${taxSavings.toFixed(0)} in combined ordinary taxes.`);
    details.push(`Effective mortgage rate reduced from ${(debtRate * 100).toFixed(2)}% to ${(effectiveRate * 100).toFixed(2)}%.`);
    return { rate: effectiveRate, details };
  }

  return { rate: debtRate, details };
}

/**
 * Calculates the effective after-tax return rate for investments.
 */
export function calculateEffectiveInvestmentRate(
  expectedReturn: number,
  assetClass: AssetClass,
  income: number,
  filingStatus: FilingStatus,
  fedTaxRate: number,
  stateTaxRate: number,
  timeHorizonYears: number,
  stateTaxOnRetirement: boolean = true
): { rate: number; details: string[] } {
  const details: string[] = [];
  const totalOrdinaryTax = fedTaxRate + stateTaxRate;
  const niitRate = getNIITRateAddition(income, filingStatus);
  const capGainsRate = getFederalCapitalGainsMarginalRate(income, filingStatus);

  if (assetClass === 'roth_ira' || assetClass === 'hsa') {
    details.push('Roth IRA / HSA investments grow 100% tax-free with zero tax drag.');
    return { rate: expectedReturn, details };
  }

  if (assetClass === 'hysa' || assetClass === 'cd') {
    const taxDrag = totalOrdinaryTax + niitRate;
    const effectiveReturn = expectedReturn * (1 - taxDrag);
    details.push(`Interest on HYSA/CD is taxed annually as ordinary income (${(totalOrdinaryTax * 100).toFixed(1)}% ordinary tax + ${(niitRate * 100).toFixed(1)}% NIIT).`);
    details.push(`Effective yield reduced from ${(expectedReturn * 100).toFixed(2)}% to ${(effectiveReturn * 100).toFixed(2)}%.`);
    return { rate: effectiveReturn, details };
  }

  if (assetClass === 'tbill') {
    // Exempt from state tax, subject to federal + NIIT
    const taxDrag = fedTaxRate + niitRate;
    const effectiveReturn = expectedReturn * (1 - taxDrag);
    details.push(`T-Bills are exempt from state tax. Taxed annually under federal ordinary rates (${(fedTaxRate * 100).toFixed(1)}%) + NIIT (${(niitRate * 100).toFixed(1)}%).`);
    details.push(`Effective yield reduced from ${(expectedReturn * 100).toFixed(2)}% to ${(effectiveReturn * 100).toFixed(2)}%.`);
    return { rate: effectiveReturn, details };
  }

  if (assetClass === 'traditional_ira') {
    // Tax deferred compounding. We assume ordinary tax is paid at the end. (NIIT does not apply to IRA withdrawals).
    // State tax varies based on state rules
    const ordinaryTaxForIRA = fedTaxRate + (stateTaxOnRetirement ? stateTaxRate : 0);
    const compoundedPreTax = Math.pow(1 + expectedReturn, timeHorizonYears);
    // Tax paid on full withdrawal at the end
    const netValueAtEnd = compoundedPreTax * (1 - ordinaryTaxForIRA);
    const effectiveAnnualizedRate = Math.pow(netValueAtEnd, 1 / timeHorizonYears) - 1;

    details.push(`Traditional IRA/401k provides tax-deferred growth. Taxes are paid as ordinary income (exempt from NIIT) upon withdrawal at the end of the holding period.`);
    if (!stateTaxOnRetirement) {
      details.push('Your home state is exempt from state taxes on retirement withdrawals.');
    }
    details.push(`Effective annualized return (accounting for tax deferral over ${timeHorizonYears} years): ${(effectiveAnnualizedRate * 100).toFixed(2)}%.`);
    return { rate: effectiveAnnualizedRate, details };
  }

  if (assetClass === 'taxable_stocks') {
    // S&P 500 approximation:
    // Assume 1.3% dividend yield (taxed annually as qualified dividend)
    // and the rest is capital appreciation (tax-deferred, taxed at capital gains rates at sale)
    const dividendYield = 0.013;
    const capAppreciationYield = expectedReturn - dividendYield;

    if (capAppreciationYield < 0) {
      // If expected return is extremely low or negative, fall back to ordinary capital gains reduction
      const drag = capGainsRate + niitRate;
      const rate = expectedReturn * (1 - drag);
      details.push(`Low expected return: applied capital gains rate drag of ${(drag * 100).toFixed(1)}%.`);
      return { rate, details };
    }

    const dividendTaxRate = capGainsRate + niitRate; // Qualified dividends taxed at capital gains rates
    const annualDividendTaxDrag = dividendYield * dividendTaxRate;
    
    // Net growth rate inside the account (compounds with annual dividend tax drag)
    const netGrowthRateInside = expectedReturn - annualDividendTaxDrag;
    const finalBalanceBeforeSale = Math.pow(1 + netGrowthRateInside, timeHorizonYears);
    
    // Calculate deferred capital gains tax at the end of holding period
    const totalGains = finalBalanceBeforeSale - 1;
    const finalTaxAtSale = totalGains * (capGainsRate + niitRate);
    const finalNetValue = finalBalanceBeforeSale - finalTaxAtSale;
    
    const effectiveAnnualizedRate = Math.pow(finalNetValue, 1 / timeHorizonYears) - 1;

    details.push(`Taxable Stocks: Assumed 1.3% qualified dividend yield (taxed annually at ${(dividendTaxRate * 100).toFixed(1)}%) with capital gains (${(capGainsRate * 100).toFixed(1)}% + ${(niitRate * 100).toFixed(1)}% NIIT) deferred until sale at year ${timeHorizonYears}.`);
    details.push(`Effective annualized return (accounting for compounding + deferral): ${(effectiveAnnualizedRate * 100).toFixed(2)}%.`);
    return { rate: effectiveAnnualizedRate, details };
  }

  return { rate: expectedReturn, details };
}

/**
 * Run the core decision engine calculations.
 */
export function calculateDecision(params: InputParams): CalculationResult {
  const fedTaxRate = getFederalOrdinaryMarginalRate(params.income, params.filingStatus);
  const capGainsRate = getFederalCapitalGainsMarginalRate(params.income, params.filingStatus);
  const niitApplies = getNIITRateAddition(params.income, params.filingStatus) > 0;

  const { rate: effDebt, details: debtDetails } = calculateEffectiveDebtRate(
    params.debtRate,
    params.debtType,
    params.annualInterestPaid,
    params.income,
    params.filingStatus,
    fedTaxRate,
    params.stateTaxRate,
    params.itemizeDeductions,
    params.saltPaid,
    params.charitableContributions
  );

  const { rate: effInvest, details: investDetails } = calculateEffectiveInvestmentRate(
    params.investmentExpectedReturn,
    params.assetClass,
    params.income,
    params.filingStatus,
    fedTaxRate,
    params.stateTaxRate,
    params.timeHorizonYears,
    params.stateTaxOnRetirement
  );

  const netGainAnnualized = effInvest - effDebt;
  
  // Compounded value difference over N years on a hypothetical $10,000 principal
  const principal = 10000;
  const valDebtCompounded = principal * Math.pow(1 + effDebt, params.timeHorizonYears);
  const valInvestCompounded = principal * Math.pow(1 + effInvest, params.timeHorizonYears);
  const netGainCompounded = valInvestCompounded - valDebtCompounded;

  // Liquidity assessment
  let liquidityScore: 'safe' | 'warning' | 'danger' = 'safe';
  if (params.emergencyFundMonths <= 0) {
    liquidityScore = 'danger';
  } else if (params.emergencyFundMonths < 3) {
    liquidityScore = 'warning';
  }

  // Recommendations and explanations
  const mathExplanation = [...debtDetails, ...investDetails];
  
  let recommendation = '';
  const rateDiffPct = (Math.abs(netGainAnnualized) * 100).toFixed(2);

  if (liquidityScore === 'danger') {
    recommendation = `DANGER: Regardless of the mathematical winner, safety dictates building an emergency fund. You have 0 months of expenses saved. Do not invest or pay extra on low-interest debt until you have at least 3 months of emergency reserves.`;
  } else {
    if (netGainAnnualized > 0.005) {
      recommendation = `Math favors investing in ${params.assetClass.toUpperCase()} by ${rateDiffPct}% annually. Your tax-adjusted investment return of ${(effInvest * 100).toFixed(2)}% beats the tax-adjusted debt rate of ${(effDebt * 100).toFixed(2)}%.`;
    } else if (netGainAnnualized < -0.005) {
      recommendation = `Math strongly favors paying off your ${params.debtType} debt. Doing so guarantees an effective, tax-free return of ${(effDebt * 100).toFixed(2)}%, beating the tax-adjusted investment yield of ${(effInvest * 100).toFixed(2)}% by ${rateDiffPct}%.`;
    } else {
      recommendation = `The options are mathematically neck-and-neck (difference is only ${rateDiffPct}%). The standard financial advice is to pay off the debt for the psychological relief and risk mitigation of a guaranteed return.`;
    }

    if (liquidityScore === 'warning') {
      recommendation += ` (Note: Your emergency fund is only ${params.emergencyFundMonths} months. Consider boosting it to 3–6 months before dedicating capital to long-term plans).`;
    }
  }

  return {
    effectiveDebtRate: effDebt,
    effectiveInvestmentRate: effInvest,
    baselineFederalTaxRate: fedTaxRate,
    capitalGainsTaxRate: capGainsRate,
    niitApplies,
    netGainAnnualizedPercent: netGainAnnualized,
    netGainCompoundedDollars: netGainCompounded,
    liquidityScore,
    recommendation,
    mathExplanation,
  };
}
