import { calculateDecision } from './finance-logic.ts';
import type { FilingStatus, DebtType, AssetClass, InputParams } from './finance-logic.ts';

// Helper to parse arguments, e.g., --income=100000
function parseArgs(): Record<string, string> {
  const args: Record<string, string> = {};
  process.argv.forEach((val) => {
    if (val.startsWith('--')) {
      const parts = val.substring(2).split('=');
      const key = parts[0];
      const value = parts.slice(1).join('=');
      args[key] = value;
    }
  });
  return args;
}

function printUsage() {
  console.log(`
Tax-Drag Estimator - CLI Tool (2026 Tax Rules)
==============================================
Use this tool to calculate custom scenarios for Reddit commenters in real-time.

Usage:
  node run-calc.ts [options]

Options:
  --income=<number>            Adjusted Gross Income (default: 100000)
  --status=<status>            single | married_joint | married_separate | head_of_household (default: single)
  --stateTax=<number>          State marginal tax rate as decimal (default: 0.05)
  --stateRetireExempt=<bool>   true | false (default: false, meaning state taxes retirement withdrawals)
  --itemize=<bool>             true | false (default: false)
  --salt=<number>              SALT tax paid (default: 0)
  --charity=<number>           Charitable donations (default: 0)
  --efMonths=<number>          Emergency fund months buffer (default: 6)
  --years=<number>             Time horizon years (default: 10)
  --debtBalance=<number>       Total debt balance (default: 15000)
  --debtRate=<number>          Nominal debt interest rate as decimal (default: 0.06)
  --debtType=<type>            consumer | student_loan | mortgage | car_loan (default: car_loan)
  --debtInterestPaid=<number>  Annual interest paid on debt (default: 1000)
  --investReturn=<number>      Nominal investment return as decimal (default: 0.08)
  --assetClass=<class>         hysa | cd | tbill | taxable_stocks | roth_ira | traditional_ira (default: hysa)

Example:
  node run-calc.ts --income=120000 --status=single --debtRate=0.045 --debtType=car_loan --investReturn=0.05 --assetClass=hysa
  `);
}

function main() {
  const args = parseArgs();

  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    printUsage();
    return;
  }

  // Parse parameters with defaults
  const params: InputParams = {
    income: parseFloat(args.income || '100000'),
    filingStatus: (args.status || 'single') as FilingStatus,
    stateTaxRate: parseFloat(args.stateTax || '0.05'),
    stateTaxOnRetirement: args.stateRetireExempt === 'true' ? false : true,
    itemizeDeductions: args.itemize === 'true',
    saltPaid: parseFloat(args.salt || '0'),
    charitableContributions: parseFloat(args.charity || '0'),
    emergencyFundMonths: parseFloat(args.efMonths || '6'),
    timeHorizonYears: parseFloat(args.years || '10'),
    
    debtBalance: parseFloat(args.debtBalance || '15000'),
    debtRate: parseFloat(args.debtRate || '0.06'),
    debtType: (args.debtType || 'car_loan') as DebtType,
    annualInterestPaid: parseFloat(args.debtInterestPaid || '1000'),
    
    investmentExpectedReturn: parseFloat(args.investReturn || '0.08'),
    assetClass: (args.assetClass || 'hysa') as AssetClass,
  };

  try {
    const res = calculateDecision(params);

    console.log('\n==================================================');
    console.log('              TAX-DRAG ESTIMATOR RESULTS          ');
    console.log('==================================================\n');

    console.log(`Filing Status:   ${params.filingStatus.toUpperCase()}`);
    console.log(`Taxable Income:  $${params.income.toLocaleString()}`);
    console.log(`Federal Bracket: ${(res.baselineFederalTaxRate * 100).toFixed(1)}%`);
    console.log(`State Tax Rate:  ${(params.stateTaxRate * 100).toFixed(1)}%`);
    console.log(`NIIT Applied:    ${res.niitApplies ? 'YES (3.8%)' : 'NO'}`);
    console.log(`Liquidity Check: ${res.liquidityScore.toUpperCase()}`);
    console.log('--------------------------------------------------\n');

    console.log(`Debt Type:       ${params.debtType.toUpperCase()}`);
    console.log(`Nominal Debt:    ${(params.debtRate * 100).toFixed(2)}%`);
    console.log(`Effective Debt:  ${(res.effectiveDebtRate * 100).toFixed(2)}% (After Tax Deductions)`);
    console.log('--------------------------------------------------\n');

    console.log(`Invest Asset:    ${params.assetClass.toUpperCase()}`);
    console.log(`Nominal Return:  ${(params.investmentExpectedReturn * 100).toFixed(2)}%`);
    console.log(`Effective Yield: ${(res.effectiveInvestmentRate * 100).toFixed(2)}% (After Tax Drag)`);
    console.log('--------------------------------------------------\n');

    const sign = res.netGainAnnualizedPercent >= 0 ? '+' : '';
    console.log(`Net Annual Spread: ${sign}${(res.netGainAnnualizedPercent * 100).toFixed(2)}%`);
    console.log(`Compounded Value Difference ($10k over ${params.timeHorizonYears} yrs): $${res.netGainCompoundedDollars.toLocaleString(undefined, { maximumFractionDigits: 2 })}`);
    console.log('--------------------------------------------------\n');

    console.log('RECOMMENDATION:');
    console.log(res.recommendation);
    console.log('\nHOW THE MATH WORKS:');
    res.mathExplanation.forEach((line) => console.log(` - ${line}`));
    console.log('\n==================================================\n');

  } catch (err: any) {
    console.error('Error running calculations:', err.message);
  }
}

main();
