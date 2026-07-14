import React, { useState, useEffect, useRef } from 'react';
import { calculateDecision, calculateEffectiveDebtRate, calculateEffectiveInvestmentRate, getFederalOrdinaryMarginalRate, getFederalCapitalGainsMarginalRate, getNIITRateAddition } from '../finance-logic.ts';
import type { FilingStatus, DebtType, AssetClass, InputParams } from '../finance-logic.ts';
import { ShieldAlert, AlertTriangle, CheckCircle, Info, Share2, BookOpen, ChevronDown, ChevronUp, HelpCircle, X } from 'lucide-react';

const STATE_TAX_PRESETS: Record<string, number> = {
  'None (TX, FL, WA, etc.)': 0.00,
  'New York State': 0.0585,
  'New York City (Combined)': 0.09726,
  'California (Mid)': 0.08,
  'California (Top)': 0.133,
  'Illinois': 0.0495,
  'Pennsylvania (Retirement Exempt)': 0.0307,
  'New Jersey': 0.0637,
  'Massachusetts': 0.05,
  'Custom': 0.05,
};

// 1. Sleek Hover Tooltip Component
function Tooltip({ text }: { text: string }) {
  return (
    <span className="group relative inline-block cursor-pointer text-neutral-400 hover:text-neutral-600 ml-1.5 align-middle select-none">
      <HelpCircle size={13} className="inline" />
      <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-56 -translate-x-1/2 rounded-lg bg-neutral-900 p-2.5 text-[10px] text-white opacity-0 transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 font-sans font-normal leading-normal shadow-lg">
        {text}
        {/* Tooltip arrow */}
        <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-neutral-900"></span>
      </span>
    </span>
  );
}

// 2. Custom Select Dropdown Component (Groww/Vercel styling)
function CustomSelect({
  value,
  onChange,
  options,
  className = ""
}: {
  value: string;
  onChange: (val: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const activeLabel = options.find(o => o.value === value)?.label || value;

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between bg-[#fafafa] border border-neutral-200 text-neutral-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-400 font-sans text-left transition-all hover:bg-neutral-100 hover:border-neutral-300"
      >
        <span className="truncate pr-2">{activeLabel}</span>
        <ChevronDown size={14} className={`text-neutral-500 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && (
        <div className="absolute left-0 right-0 z-40 mt-1 max-h-60 overflow-y-auto bg-white border border-neutral-200 rounded-lg shadow-lg py-1 font-sans text-sm animate-fade-in">
          {options.map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(opt.value);
                setIsOpen(false);
              }}
              className={`w-full text-left px-3 py-2 transition-colors hover:bg-neutral-50 ${opt.value === value ? "bg-neutral-100 font-semibold text-black" : "text-neutral-700"}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CalculatorDashboard() {
  // 1. Core State Parameters
  const [income, setIncome] = useState(100000);
  const [filingStatus, setFilingStatus] = useState<FilingStatus>('single');
  const [statePreset, setStatePreset] = useState('New York State');
  const [stateTaxRate, setStateTaxRate] = useState(0.0585);
  const [emergencyFundMonths, setEmergencyFundMonths] = useState(3);
  
  // Debt Parameters
  const [debtRate, setDebtRate] = useState(0.06);
  const [debtType, setDebtType] = useState<DebtType>('car_loan');
  const [annualInterestPaid, setAnnualInterestPaid] = useState(1000);

  // Advanced Toggles & Sliders (Collapsed by default)
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [stateTaxOnRetirement, setStateTaxOnRetirement] = useState(true);
  const [itemizeDeductions, setItemizeDeductions] = useState(false);
  const [saltPaid, setSaltPaid] = useState(10000);
  const [charitableContributions, setCharitableContributions] = useState(0);
  const [timeHorizonYears, setTimeHorizonYears] = useState(10);
  const [investmentExpectedReturn, setInvestmentExpectedReturn] = useState(0.08);

  // Selected asset class to compare verdict against
  const [comparedAsset, setComparedAsset] = useState<AssetClass>('hysa');

  // Other Interactive Settings
  const [carAssembledInUS, setCarAssembledInUS] = useState(true);
  const [showMathLog, setShowMathLog] = useState(false);
  const [showShareAlert, setShowShareAlert] = useState(false);
  const [showDisclosures, setShowDisclosures] = useState(false);

  // 2. Read URL Parameters on Mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const query = new URLSearchParams(window.location.search);
    
    if (query.get('income')) setIncome(parseFloat(query.get('income')!));
    if (query.get('status')) setFilingStatus(query.get('status') as FilingStatus);
    if (query.get('stateTax')) setStateTaxRate(parseFloat(query.get('stateTax')!));
    if (query.get('statePreset')) setStatePreset(query.get('statePreset')!);
    if (query.get('stateRetireExempt')) setStateTaxOnRetirement(query.get('stateRetireExempt') === 'true');
    if (query.get('itemize')) setItemizeDeductions(query.get('itemize') === 'true');
    if (query.get('salt')) setSaltPaid(parseFloat(query.get('salt')!));
    if (query.get('charity')) setCharitableContributions(parseFloat(query.get('charity')!));
    if (query.get('efMonths')) setEmergencyFundMonths(parseFloat(query.get('efMonths')!));
    if (query.get('years')) setTimeHorizonYears(parseFloat(query.get('years')!));
    if (query.get('debtRate')) setDebtRate(parseFloat(query.get('debtRate')!));
    if (query.get('debtType')) setDebtType(query.get('debtType') as DebtType);
    if (query.get('annualInterest')) setAnnualInterestPaid(parseFloat(query.get('annualInterest')!));
    if (query.get('investReturn')) setInvestmentExpectedReturn(parseFloat(query.get('investReturn')!));
    if (query.get('usCar')) setCarAssembledInUS(query.get('usCar') === 'true');
    if (query.get('compare')) setComparedAsset(query.get('compare') as AssetClass);

    if (
      query.get('salt') || query.get('charity') || query.get('itemize') === 'true' ||
      query.get('years') || query.get('investReturn')
    ) {
      setShowAdvanced(true);
    }
  }, []);

  // 3. Write URL Parameters on State Change
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    
    url.searchParams.set('income', income.toString());
    url.searchParams.set('status', filingStatus);
    url.searchParams.set('stateTax', stateTaxRate.toString());
    url.searchParams.set('statePreset', statePreset);
    url.searchParams.set('stateRetireExempt', stateTaxOnRetirement.toString());
    url.searchParams.set('itemize', itemizeDeductions.toString());
    url.searchParams.set('salt', saltPaid.toString());
    url.searchParams.set('charity', charitableContributions.toString());
    url.searchParams.set('efMonths', emergencyFundMonths.toString());
    url.searchParams.set('years', timeHorizonYears.toString());
    url.searchParams.set('debtRate', debtRate.toString());
    url.searchParams.set('debtType', debtType);
    url.searchParams.set('annualInterest', annualInterestPaid.toString());
    url.searchParams.set('investReturn', investmentExpectedReturn.toString());
    url.searchParams.set('usCar', carAssembledInUS.toString());
    url.searchParams.set('compare', comparedAsset);

    window.history.replaceState({}, '', url.toString());
  }, [
    income, filingStatus, stateTaxRate, statePreset, stateTaxOnRetirement,
    itemizeDeductions, saltPaid, charitableContributions, emergencyFundMonths,
    timeHorizonYears, debtRate, debtType, annualInterestPaid,
    investmentExpectedReturn, carAssembledInUS, comparedAsset
  ]);

  // Handle Preset Changes
  const handlePresetChange = (preset: string) => {
    setStatePreset(preset);
    if (preset !== 'Custom') {
      setStateTaxRate(STATE_TAX_PRESETS[preset]);
    }
    if (preset.includes('Pennsylvania')) {
      setStateTaxOnRetirement(false);
    } else {
      setStateTaxOnRetirement(true);
    }
  };

  // 4. Perform Main Calculations
  const adjustedDebtRate = (debtType === 'car_loan' && !carAssembledInUS) ? 'consumer' : debtType;
  
  const fedTaxRate = getFederalOrdinaryMarginalRate(income, filingStatus);
  const capGainsRate = getFederalCapitalGainsMarginalRate(income, filingStatus);
  const niitRate = getNIITRateAddition(income, filingStatus);

  const nominalInvestRate = 
    comparedAsset === 'hysa' ? 0.04 :
    comparedAsset === 'tbill' ? 0.0415 :
    investmentExpectedReturn;

  const decisionParams: InputParams = {
    income,
    filingStatus,
    stateTaxRate,
    stateTaxOnRetirement,
    itemizeDeductions,
    saltPaid,
    charitableContributions,
    emergencyFundMonths,
    timeHorizonYears,
    debtBalance: 10000,
    debtRate,
    debtType: adjustedDebtRate as DebtType,
    annualInterestPaid,
    investmentExpectedReturn: nominalInvestRate,
    assetClass: comparedAsset
  };

  const decision = calculateDecision(decisionParams);

  // Calculate yield drag data for display
  const getGridRow = (targetClass: AssetClass, nominalReturn: number) => {
    const investNiit = getNIITRateAddition(income, filingStatus);
    let fedDrag = '0.0%';
    let stateDrag = '0.0%';
    let niitDrag = '0.0%';

    if (targetClass === 'roth_ira' || targetClass === 'hsa') {
      // no drag
    } else if (targetClass === 'hysa' || targetClass === 'cd') {
      fedDrag = `${(fedTaxRate * 100).toFixed(1)}%`;
      stateDrag = `${(stateTaxRate * 100).toFixed(1)}%`;
      niitDrag = `${(investNiit * 100).toFixed(1)}%`;
    } else if (targetClass === 'tbill') {
      fedDrag = `${(fedTaxRate * 100).toFixed(1)}%`;
      stateDrag = '0.0% (Exempt)';
      niitDrag = `${(investNiit * 100).toFixed(1)}%`;
    } else if (targetClass === 'traditional_ira') {
      const compoundedPreTax = Math.pow(1 + nominalReturn, timeHorizonYears);
      const ordinaryTaxForIRA = fedTaxRate + (stateTaxOnRetirement ? stateTaxRate : 0);
      const netValueAtEnd = compoundedPreTax * (1 - ordinaryTaxForIRA);
      const effectiveAnnualizedRate = Math.pow(netValueAtEnd, 1 / timeHorizonYears) - 1;
      const drag = nominalReturn - effectiveAnnualizedRate;
      
      const ratio = nominalReturn > 0 ? drag / nominalReturn : 0;
      fedDrag = `${(ratio * fedTaxRate / ordinaryTaxForIRA * 100).toFixed(1)}% (Deferred)`;
      if (stateTaxOnRetirement) {
        stateDrag = `${(ratio * stateTaxRate / ordinaryTaxForIRA * 100).toFixed(1)}% (Deferred)`;
      } else {
        stateDrag = '0.0% (Exempt)';
      }
    } else if (targetClass === 'taxable_stocks') {
      const dividendYield = 0.013;
      const dividendTaxRate = capGainsRate + investNiit;
      const annualDivDrag = dividendYield * dividendTaxRate;
      
      const netGrowthInside = nominalReturn - annualDivDrag;
      const finalBeforeSale = Math.pow(1 + netGrowthInside, timeHorizonYears);
      const gains = finalBeforeSale - 1;
      const taxAtSale = gains * (capGainsRate + investNiit);
      const finalNet = finalBeforeSale - taxAtSale;
      const effectiveAnnualized = Math.pow(finalNet, 1 / timeHorizonYears) - 1;
      const totalDrag = nominalReturn - effectiveAnnualized;

      fedDrag = `${((totalDrag - annualDivDrag) * 100).toFixed(1)}% (Cap Gains Def)`;
      stateDrag = '0.0% (Cap Gains Exempt)';
      niitDrag = `${(annualDivDrag * 100).toFixed(1)}% (Div Tax)`;
    }

    const { rate: effReturn } = calculateEffectiveInvestmentRate(
      nominalReturn, targetClass, income, filingStatus, fedTaxRate, stateTaxRate, timeHorizonYears, stateTaxOnRetirement
    );

    const netSpread = effReturn - decision.effectiveDebtRate;
    const sign = netSpread >= 0 ? '+' : '';

    return {
      id: targetClass,
      name: targetClass === 'hysa' ? 'HYSA / CD' : targetClass === 'tbill' ? 'T-Bills (3-Mo)' : targetClass === 'taxable_stocks' ? 'Taxable Stocks' : targetClass === 'roth_ira' ? 'Roth / HSA' : 'Traditional IRA',
      nominal: `${(nominalReturn * 100).toFixed(2)}%`,
      fedDrag,
      stateDrag,
      niitDrag,
      effective: `${(effReturn * 100).toFixed(2)}%`,
      spread: `${sign}${(netSpread * 100).toFixed(2)}%`,
      spreadValue: netSpread
    };
  };

  // Compare Assets Grid mapping
  const assetsToCompare: { id: AssetClass; rate: number }[] = [
    { id: 'hysa', rate: 0.04 },
    { id: 'tbill', rate: 0.0415 },
    { id: 'taxable_stocks', rate: investmentExpectedReturn },
    { id: 'roth_ira', rate: investmentExpectedReturn },
    { id: 'traditional_ira', rate: investmentExpectedReturn },
  ];

  const gridRows = assetsToCompare.map(a => getGridRow(a.id, a.rate));

  // Determine Overall mathematical recommendation spread
  const selectedRow = gridRows.find(r => r.id === comparedAsset);
  const isPayoffBetter = selectedRow ? selectedRow.spreadValue < 0 : false;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-8 space-y-8 font-sans selection:bg-neutral-100 selection:text-black relative z-10">
      
      {/* SHARE ALERT WINDOW */}
      {showShareAlert && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 bg-[#171717] text-white px-4 py-3 rounded-lg shadow-xl animate-fade-in text-xs font-mono">
          <CheckCircle className="text-[#00D09C]" size={16} />
          <span>LINK_COPIED_TO_CLIPBOARD</span>
        </div>
      )}

      {/* METHODOLOGY & LEGAL DISCLOSURES MODAL (Deployment Ready) */}
      {showDisclosures && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white border border-neutral-200 rounded-t-2xl w-full max-w-3xl max-h-[85vh] overflow-y-auto p-6 shadow-2xl space-y-6 relative animate-slide-up">
            
            {/* Header */}
            <div className="flex justify-between items-center border-b border-neutral-100 pb-3">
              <h3 className="text-lg font-bold text-neutral-800">Methodology & Regulatory Disclosures</h3>
              <button 
                onClick={() => setShowDisclosures(false)}
                className="text-neutral-400 hover:text-neutral-700 p-1 rounded-lg hover:bg-neutral-50 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Content body */}
            <div className="space-y-4 text-xs md:text-sm text-neutral-600 leading-relaxed font-sans">
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-500 text-[11px] mb-4">
                <strong>Disclaimer:</strong> This calculator is an educational model and simulation tool. It does NOT constitute financial advice, tax auditing representation, or investment advice. Always consult a Certified Public Accountant (CPA) or Registered Investment Advisor (RIA) before executing tax filings, debt settlements, or capital placements.
              </div>

              <h4 className="font-bold text-neutral-800">1. Tax-Drag Calculation Model</h4>
              <p>
                Marginal calculations are assessed dynamically based on IRS 2026 standard deduction levels ($16,100 Single / $32,200 MFJ) and tax brackets. Passive interest income (HYSA, CDs, T-Bills) is taxed annually at your marginal ordinary rate. 
              </p>
              <ul className="list-disc pl-4 space-y-1.5 text-xs text-neutral-500">
                <li><strong>State Tax preset:</strong> Subject to Preset multipliers. Pennsylvania accounts for local retirement tax exemptions.</li>
                <li><strong>Net Investment Income Tax (NIIT):</strong> A 3.8% surtax applies to investment income when ordinary MAGI exceeds $200k (Single) or $250k (Married Joint).</li>
                <li><strong>T-Bill State Exemption:</strong> Automatically models state income tax exemptions for US Treasury Bills, leaving them subject only to federal ordinary + NIIT brackets.</li>
                <li><strong>Qualified Dividend Drag (Taxable Stocks):</strong> Assumes a 1.3% qualified dividend drag taxed annually. Long-term capital gains tax is deferred until the final horizon liquidation sale, then annualized back.</li>
              </ul>

              <h4 className="font-bold text-neutral-800">2. OBBBA Deductions Formulas</h4>
              <p>
                Calculations apply statutory thresholds for deductible interest payments:
              </p>
              <ul className="list-disc pl-4 space-y-1.5 text-xs text-neutral-500">
                <li><strong>OBBBA Car Loan Deduction:</strong> Maximum above-the-line deduction of $10,000 on US-assembled vehicles. Phase-outs are calculated in step-wise $200 reductions per $1,000 of MAGI between $100k–$150k (Single/MFS) and $200k–$250k (Joint).</li>
                <li><strong>Mortgage Interest deduction Itemization:</strong> Subject to standard itemized logic. High-earner limits apply a 2/37ths reduction to deduction benefits when MAGI exceeds the 37% bracket threshold ($640,600 Single / $768,700 MFJ).</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* DYNAMIC TWO COLUMN GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
        
        {/* COLUMN 1: MINIMAL CONTROLS (40% width) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-[#ffffff] border border-neutral-200 rounded-xl p-6 space-y-6 hover:shadow-[0_4px_24px_rgba(0,0,0,0.015)] transition-shadow">
            
            {/* Control Header */}
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <span className="text-xs font-mono text-neutral-400 uppercase tracking-widest">01 / Inputs</span>
              <span className="text-xs text-neutral-400 font-medium flex items-center gap-1.5">
                {emergencyFundMonths === 0 ? (
                  <span className="inline-flex items-center gap-1 text-red-500 font-mono font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping"></span> CRITICAL
                  </span>
                ) : emergencyFundMonths < 3 ? (
                  <span className="inline-flex items-center gap-1 text-amber-500 font-mono font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span> CAUTION
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#00D09C] font-mono font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00D09C]"></span> SAFE
                  </span>
                )}
              </span>
            </div>

            {/* Income Input Slider & Type Box */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm items-center">
                <label htmlFor="incomeInput" className="text-neutral-700 font-semibold flex items-center">
                  Your AGI (W-2 Income)
                  <Tooltip text="Adjusted Gross Income. Found on Line 11 of Form 1040. Determines your marginal tax bracket." />
                </label>
                <div className="flex items-center gap-1">
                  <span className="text-neutral-500 font-mono text-xs">$</span>
                  <input 
                    id="incomeInput"
                    type="number" 
                    value={income} 
                    onChange={(e) => setIncome(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-24 text-right bg-[#fafafa] border border-neutral-200 text-neutral-800 rounded px-1.5 py-0.5 font-mono text-xs focus:outline-none focus:border-neutral-400"
                  />
                </div>
              </div>
              <input 
                aria-label="AGI W-2 Income range slider"
                type="range" 
                min="10000" 
                max="500000" 
                step="5000"
                value={income} 
                onChange={(e) => setIncome(parseFloat(e.target.value))}
                className="w-full accent-[#171717] bg-neutral-100 h-1 rounded-lg appearance-none cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-neutral-500 font-mono">
                <span>$10,000</span>
                <span>$500,000</span>
              </div>
            </div>

            {/* Custom Filing Status Select */}
            <div className="space-y-1">
              <label className="text-xs text-neutral-500 font-medium block">
                Filing Status
                <Tooltip text="Defines standard deductions and tax bracket boundaries." />
              </label>
              <CustomSelect
                value={filingStatus}
                onChange={(val) => setFilingStatus(val as FilingStatus)}
                options={[
                  { value: 'single', label: 'Single' },
                  { value: 'married_joint', label: 'Married Filing Jointly' },
                  { value: 'married_separate', label: 'Married Filing Separately' },
                  { value: 'head_of_household', label: 'Head of Household' }
                ]}
              />
            </div>

            {/* Custom State Preset Select */}
            <div className="space-y-1">
              <label className="text-xs text-neutral-500 font-medium block">
                State Tax Preset
                <Tooltip text="Taxes investment yield under state rates. PA, IL, MS exclude retirement distributions." />
              </label>
              <CustomSelect
                value={statePreset}
                onChange={handlePresetChange}
                options={Object.keys(STATE_TAX_PRESETS).map(p => ({ value: p, label: p }))}
              />
            </div>

            {/* Custom State Tax Slider */}
            {statePreset === 'Custom' && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs items-center">
                  <label htmlFor="stateTaxInput" className="text-neutral-700 font-medium">Custom State Tax Rate</label>
                  <input 
                    id="stateTaxInput"
                    type="number" 
                    step="0.01"
                    value={parseFloat((stateTaxRate * 100).toFixed(2))}
                    onChange={(e) => setStateTaxRate((parseFloat(e.target.value) || 0) / 100)}
                    className="w-16 text-right bg-[#fafafa] border border-neutral-200 rounded px-1.5 py-0.5 font-mono text-xs focus:outline-none"
                  />
                </div>
                <input 
                  aria-label="Custom State Tax rate range slider"
                  type="range" 
                  min="0" 
                  max="0.15" 
                  step="0.001"
                  value={stateTaxRate} 
                  onChange={(e) => setStateTaxRate(parseFloat(e.target.value))}
                  className="w-full accent-[#171717] bg-neutral-100 h-1 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            )}

            {/* Emergency Fund Months */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm items-center">
                <label htmlFor="emergencyFundInput" className="text-neutral-700 font-semibold flex items-center">
                  Emergency Reserves
                  <Tooltip text="Months of living expenses held in cash. Safety limits prioritize liquid reserves over spreadsheets." />
                </label>
                <input 
                  id="emergencyFundInput"
                  type="number" 
                  value={emergencyFundMonths}
                  onChange={(e) => setEmergencyFundMonths(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-16 text-right bg-[#fafafa] border border-neutral-200 rounded px-1.5 py-0.5 font-mono text-xs focus:outline-none"
                />
              </div>
              <input 
                aria-label="Emergency Reserves months range slider"
                type="range" 
                min="0" 
                max="12" 
                step="1"
                value={emergencyFundMonths} 
                onChange={(e) => setEmergencyFundMonths(parseInt(e.target.value))}
                className="w-full accent-[#171717] bg-neutral-100 h-1 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            {/* Custom Debt Category Select */}
            <div className="space-y-1">
              <label className="text-xs text-neutral-500 font-medium block">
                Debt Category
                <Tooltip text="Models tax deduction rules. Car loans (OBBBA) & mortgages can generate deductions." />
              </label>
              <CustomSelect
                value={debtType}
                onChange={(val) => setDebtType(val as DebtType)}
                options={[
                  { value: 'car_loan', label: 'OBBBA Car Loan (2025–2028)' },
                  { value: 'student_loan', label: 'Student Loan' },
                  { value: 'mortgage', label: 'Mortgage' },
                  { value: 'consumer', label: 'Consumer Debt (Credit Card / Personal)' }
                ]}
              />
            </div>

            {/* Car Origin Checkbox */}
            {debtType === 'car_loan' && (
              <div className="flex items-start gap-2.5 p-3 bg-neutral-50 border border-neutral-200 rounded-lg">
                <input 
                  type="checkbox" 
                  id="carOriginCheck" 
                  checked={carAssembledInUS}
                  onChange={(e) => setCarAssembledInUS(e.target.checked)}
                  className="rounded border-neutral-300 bg-white text-[#171717] focus:ring-0 mt-0.5 cursor-pointer w-4 h-4 accent-[#171717]"
                />
                <div>
                  <label htmlFor="carOriginCheck" className="text-xs text-neutral-700 font-semibold cursor-pointer block select-none">
                    Car assembled in the US
                  </label>
                  <p className="text-[10px] text-neutral-500 leading-tight">
                    OBBBA car loan deduction is only allowed on US-assembled vehicles.
                  </p>
                </div>
              </div>
            )}

            {/* Debt Interest Rate Slider */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm items-center">
                <label htmlFor="debtRateInput" className="text-neutral-700 font-semibold">Nominal Debt Interest Rate</label>
                <div className="flex items-center">
                  <input 
                    id="debtRateInput"
                    type="number" 
                    step="0.01"
                    value={parseFloat((debtRate * 100).toFixed(2))}
                    onChange={(e) => setDebtRate((parseFloat(e.target.value) || 0) / 100)}
                    className="w-16 text-right bg-[#fafafa] border border-neutral-200 rounded px-1.5 py-0.5 font-mono text-xs focus:outline-none"
                  />
                  <span className="text-neutral-500 font-mono text-xs ml-0.5">%</span>
                </div>
              </div>
              <input 
                aria-label="Nominal Debt interest rate range slider"
                type="range" 
                min="0.01" 
                max="0.15" 
                step="0.001"
                value={debtRate} 
                onChange={(e) => setDebtRate(parseFloat(e.target.value))}
                className="w-full accent-[#171717] bg-neutral-100 h-1 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            {/* Annual Interest Paid Slider */}
            {debtType !== 'consumer' && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm items-center">
                  <label htmlFor="annualInterestPaidInput" className="text-neutral-600 font-semibold flex items-center">
                    Annual Interest Paid
                    <Tooltip text="Approximate interest paid this calendar year. Deductible caps apply." />
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-neutral-400 font-mono text-xs">$</span>
                    <input 
                      id="annualInterestPaidInput"
                      type="number" 
                      value={annualInterestPaid}
                      onChange={(e) => setAnnualInterestPaid(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-20 text-right bg-[#fafafa] border border-neutral-200 rounded px-1.5 py-0.5 font-mono text-xs focus:outline-none"
                    />
                  </div>
                </div>
                <input 
                  aria-label="Annual Interest Paid range slider"
                  type="range" 
                  min="100" 
                  max="20000" 
                  step="100"
                  value={annualInterestPaid} 
                  onChange={(e) => setAnnualInterestPaid(parseFloat(e.target.value))}
                  className="w-full accent-[#171717] bg-neutral-100 h-1 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            )}

            {/* ADVANCED SETTINGS EXPANDABLE PANEL */}
            <div className="border-t border-neutral-100 pt-4">
              <button 
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex items-center justify-between w-full text-xs font-mono text-neutral-400 hover:text-neutral-600 transition-colors uppercase tracking-wider"
              >
                <span>Advanced Brackets & Settings</span>
                {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              {showAdvanced && (
                <div className="space-y-5 pt-5 animate-fade-in">
                  
                  {/* State Retirement Tax Exemption */}
                  <div className="flex items-center gap-2">
                    <input 
                      type="checkbox" 
                      id="stateTaxOnRetirement" 
                      checked={stateTaxOnRetirement}
                      onChange={(e) => setStateTaxOnRetirement(e.target.checked)}
                      className="rounded border-neutral-300 bg-white text-black focus:ring-0 w-4 h-4 accent-[#171717]"
                    />
                    <label htmlFor="stateTaxOnRetirement" className="text-xs text-neutral-500 cursor-pointer leading-tight select-none">
                      State taxes retirement distributions (Exempt in PA, IL, MS)
                    </label>
                  </div>

                  {/* Stock Returns Slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs items-center">
                      <label htmlFor="stockReturnsInput" className="text-neutral-500 font-medium">Stock Market Expected Return</label>
                      <div className="flex items-center">
                        <input 
                          id="stockReturnsInput"
                          type="number" 
                          step="0.1"
                          value={parseFloat((investmentExpectedReturn * 100).toFixed(1))}
                          onChange={(e) => setInvestmentExpectedReturn((parseFloat(e.target.value) || 0) / 100)}
                          className="w-16 text-right bg-[#fafafa] border border-neutral-200 rounded px-1.5 py-0.5 font-mono text-xs focus:outline-none"
                        />
                        <span className="text-neutral-450 font-mono text-xs ml-0.5">%</span>
                      </div>
                    </div>
                    <input 
                      aria-label="Stock Market Expected Return range slider"
                      type="range" 
                      min="0.01" 
                      max="0.15" 
                      step="0.005"
                      value={investmentExpectedReturn} 
                      onChange={(e) => setInvestmentExpectedReturn(parseFloat(e.target.value))}
                      className="w-full accent-neutral-500 bg-neutral-100 h-1 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>

                  {/* Horizon Slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs items-center">
                      <label htmlFor="horizonInput" className="text-neutral-500 font-medium">Compounding Time Horizon</label>
                      <input 
                        type="number" 
                        value={timeHorizonYears}
                        onChange={(e) => setTimeHorizonYears(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-16 text-right bg-[#fafafa] border border-neutral-200 rounded px-1.5 py-0.5 font-mono text-xs focus:outline-none"
                      />
                    </div>
                    <input 
                      type="range" 
                      min="1" 
                      max="30" 
                      step="1"
                      value={timeHorizonYears} 
                      onChange={(e) => setTimeHorizonYears(parseInt(e.target.value))}
                      className="w-full accent-neutral-500 bg-neutral-100 h-1 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>

                  {/* Itemized Deductions (Mortgage only) */}
                  {debtType === 'mortgage' && (
                    <div className="space-y-4 pt-3 border-t border-neutral-100">
                      <div className="flex items-center gap-2">
                        <input 
                          type="checkbox" 
                          id="itemizeCheck" 
                          checked={itemizeDeductions}
                          onChange={(e) => setItemizeDeductions(e.target.checked)}
                          className="rounded border-neutral-300 bg-white text-black focus:ring-0 w-4 h-4 accent-[#171717]"
                        />
                        <label htmlFor="itemizeCheck" className="text-xs text-neutral-500 cursor-pointer select-none">
                          Itemize Deductions (SALT + Charity)
                        </label>
                      </div>

                      {itemizeDeductions && (
                        <div className="space-y-4 animate-fade-in">
                          <div className="space-y-2">
                            <div className="flex justify-between text-[11px] items-center">
                              <label htmlFor="saltPaidInput" className="text-neutral-700">SALT Taxes Paid (Base $40.4k cap)</label>
                              <input 
                                id="saltPaidInput"
                                type="number" 
                                value={saltPaid}
                                onChange={(e) => setSaltPaid(Math.max(0, parseFloat(e.target.value) || 0))}
                                className="w-16 text-right bg-[#fafafa] border border-neutral-200 rounded px-1.5 py-0.5 font-mono text-xs"
                              />
                            </div>
                            <input 
                              aria-label="SALT Taxes Paid range slider"
                              type="range" 
                              min="0" 
                              max="50000" 
                              step="1000"
                              value={saltPaid} 
                              onChange={(e) => setSaltPaid(parseFloat(e.target.value))}
                              className="w-full accent-neutral-500 bg-neutral-100 h-1 rounded-lg appearance-none cursor-pointer"
                            />
                          </div>

                          <div className="space-y-2">
                            <div className="flex justify-between text-[11px] items-center">
                              <label htmlFor="charityInput" className="text-neutral-700">Charitable Contributions</label>
                              <input 
                                id="charityInput"
                                type="number" 
                                value={charitableContributions}
                                onChange={(e) => setCharitableContributions(Math.max(0, parseFloat(e.target.value) || 0))}
                                className="w-16 text-right bg-[#fafafa] border border-neutral-200 rounded px-1.5 py-0.5 font-mono text-xs"
                              />
                            </div>
                            <input 
                              aria-label="Charitable Contributions range slider"
                              type="range" 
                              min="0" 
                              max="30000" 
                              step="500"
                              value={charitableContributions} 
                              onChange={(e) => setCharitableContributions(parseFloat(e.target.value))}
                              className="w-full accent-neutral-500 bg-neutral-100 h-1 rounded-lg appearance-none cursor-pointer"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                </div>
              )}
            </div>

          </div>
        </div>

        {/* COLUMN 2: VERDICT & YIELD GRID (60% width) */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* THE VERDICT BOX (LifeLink Light Console Redesign) */}
          <div className="relative overflow-hidden bg-[#ffffff] border border-neutral-200 rounded-xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.015)] hover:shadow-[0_4px_24px_rgba(0,0,0,0.025)] transition-shadow">
            
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3 mb-4">
              <span className="text-xs font-mono text-neutral-400 uppercase tracking-widest">02 / The Verdict Console</span>
              <span className={`text-[10px] font-mono px-2.5 py-0.5 rounded border tracking-wider font-semibold ${isPayoffBetter ? 'border-red-200 text-red-600 bg-red-50/50' : 'border-emerald-200 text-emerald-600 bg-emerald-50/50'}`}>
                {isPayoffBetter ? 'PAYOFF_PREFERRED' : 'INVEST_PREFERRED'}
              </span>
            </div>

            {/* Asset Compare Tabs */}
            <div className="flex flex-wrap gap-1.5 mb-5 border-b border-neutral-100 pb-4">
              <span className="text-[10px] font-mono text-neutral-400 self-center mr-1">Compare Against:</span>
              {(['hysa', 'tbill', 'taxable_stocks', 'roth_ira', 'traditional_ira'] as AssetClass[]).map(asset => {
                const isActive = comparedAsset === asset;
                return (
                  <button
                    key={asset}
                    onClick={() => setComparedAsset(asset)}
                    className={`px-2.5 py-1 rounded text-[10px] font-mono transition-all border ${
                      isActive 
                        ? 'bg-neutral-900 text-white font-semibold border-neutral-900 shadow-sm animate-pulse-once' 
                        : 'bg-[#fafafa] text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 border-neutral-200'
                    }`}
                  >
                    {asset === 'hysa' ? 'HYSA' : asset === 'tbill' ? 'T-Bills' : asset === 'taxable_stocks' ? 'Stocks' : asset === 'roth_ira' ? 'Roth' : 'Trad IRA'}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-6 items-center">
              
              {/* Circular Gauge Centerpiece (LifeLink SOS Inspired Light Gauge) */}
              <div className="md:col-span-2 flex justify-center py-2">
                <div className={`relative flex items-center justify-center w-36 h-36 rounded-full border-2 transition-all duration-500 bg-white shadow-sm ${isPayoffBetter ? 'border-red-500/85 shadow-[0_0_20px_rgba(211,47,47,0.08)]' : 'border-[#00D09C]/80 shadow-[0_0_20px_rgba(0,208,156,0.08)]'}`}>
                  {/* Concentric internal layout rings */}
                  <div className={`absolute inset-2.5 rounded-full border border-dashed transition-colors duration-500 ${isPayoffBetter ? 'border-red-300' : 'border-[#00D09C]/30'}`}></div>
                  
                  {/* Value Text */}
                  <div className="text-center z-10 space-y-1">
                    <span className="text-[9px] font-mono text-neutral-400 uppercase tracking-wider block">Spread</span>
                    <span className={`text-3xl font-extrabold tracking-tighter font-mono ${isPayoffBetter ? 'text-red-600' : 'text-[#00D09C]'}`}>
                      {selectedRow ? selectedRow.spread : '0.00%'}
                    </span>
                    <span className="text-[9px] font-mono text-neutral-400 uppercase tracking-widest block">Annualized</span>
                  </div>
                </div>
              </div>

              {/* Verdict Text & Description */}
              <div className="md:col-span-3 space-y-3">
                <h3 className="text-xl font-bold tracking-tight text-[#171717] leading-tight font-sans">
                  {isPayoffBetter 
                    ? `Guaranteed Early payoff beats ${selectedRow ? selectedRow.name : 'savings'} by ${selectedRow ? selectedRow.spread.substring(1) : '0%'} Spread`
                    : `Investing in ${selectedRow ? selectedRow.name : 'HYSA'} generates a ${selectedRow ? selectedRow.spread.substring(1) : '0%'} yield bonus`
                  }
                </h3>
                <p className="text-neutral-500 text-xs leading-relaxed font-sans">
                  {decision.recommendation}
                </p>
                <div className="flex gap-4 pt-1 font-mono text-[10px] text-neutral-400">
                  <div>DEBT_RATE: <span className="text-[#171717] font-semibold font-mono">{(decision.effectiveDebtRate * 100).toFixed(2)}%</span></div>
                  <div>INVEST_RATE: <span className="text-[#171717] font-semibold font-mono">{(decision.effectiveInvestmentRate * 100).toFixed(2)}%</span></div>
                </div>
              </div>
            </div>

            {/* Recommended Partner CTA (Revenue Monetization) */}
            {isPayoffBetter ? (
              <div className="mt-5 p-3.5 bg-red-50/60 border border-red-100 rounded-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 animate-fade-in relative z-10">
                <div>
                  <span className="text-[10px] font-mono text-red-600 uppercase font-bold tracking-wider block">Refinance & Pay Down</span>
                  <span className="text-xs text-neutral-600 font-sans">Can't pay off immediately with cash? Refinance to a lower rate to reduce interest drag while you pay it down.</span>
                </div>
                <a 
                  href="https://www.sofi.com/refinance" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="shrink-0 bg-red-600 text-white font-semibold text-xs px-4 py-2 rounded-lg hover:bg-red-700 transition-colors shadow-sm"
                >
                  Check Lower Rates
                </a>
              </div>
            ) : (
              <div className="mt-5 p-3.5 bg-emerald-50/60 border border-emerald-100 rounded-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 animate-fade-in relative z-10">
                <div>
                  <span className="text-[10px] font-mono text-emerald-600 uppercase font-bold tracking-wider block font-semibold">Maximize Cash Yield</span>
                  <span className="text-xs text-neutral-600 font-sans">Keep your cash reserves liquid and maximize tax-adjusted yields with a high-rate account.</span>
                </div>
                <a 
                  href="https://www.sofi.com/banking" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="shrink-0 bg-[#00D09C] text-white font-semibold text-xs px-4 py-2 rounded-lg hover:bg-[#00b084] transition-colors shadow-sm"
                >
                  Check Savings Rates
                </a>
              </div>
            )}

            <p className="text-[9px] text-neutral-450 mt-3 text-center leading-none select-none">*Estimates only. Not financial or tax advice. View full disclaimers below.*</p>

            {/* Liquidity Warn Banners (Inside the Verdict Box) */}
            {emergencyFundMonths === 0 && (
              <div className="mt-5 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-[11px] text-red-800 leading-normal">
                <ShieldAlert className="text-red-600 shrink-0 mt-0.5" size={14} />
                <p>
                  <strong className="font-semibold">Reserves Warning:</strong> You have 0 emergency reserves. Stop. Set aside cash before optimizing tax rates.
                </p>
              </div>
            )}
            {emergencyFundMonths > 0 && emergencyFundMonths < 3 && (
              <div className="mt-5 flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-800 leading-normal">
                <AlertTriangle className="text-amber-600 shrink-0 mt-0.5" size={14} />
                <p>
                  <strong className="font-semibold">Reserves Caution:</strong> Your emergency fund is only {emergencyFundMonths} months. Consider adding liquid cash first.
                </p>
              </div>
            )}
          </div>

          {/* THE COMPARATIVE YIELD GRID */}
          <div className="bg-[#ffffff] border border-neutral-200 rounded-xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.015)] hover:shadow-[0_4px_24px_rgba(0,0,0,0.025)] transition-shadow">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3 mb-4">
              <span className="text-xs font-mono text-neutral-400 uppercase tracking-widest">03 / Comparative Yield Grid</span>
              <span className="text-xs text-neutral-400 font-mono">{(stateTaxRate * 100).toFixed(2)}% STATE_TAX</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs md:text-sm">
                <thead>
                  <tr className="border-b border-neutral-100 text-neutral-400 font-medium">
                    <th className="pb-3 pr-2 pl-2">Asset Class</th>
                    <th className="pb-3 px-2">Nominal</th>
                    <th className="pb-3 px-2 text-neutral-400 font-mono">Fed Drag</th>
                    <th className="pb-3 px-2 text-neutral-400 font-mono">State Drag</th>
                    <th className="pb-3 px-2 text-neutral-800">After-Tax</th>
                    <th className="pb-3 pr-2 text-right">Spread vs Debt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-neutral-750 font-mono">
                  
                  {/* Selected Debt Reference Row (Highlighted in Soft Violet) */}
                  <tr className="bg-violet-50/40 border-l-2 border-l-violet-600">
                    <td className="py-3 pr-2 font-sans font-semibold text-neutral-800 pl-2">
                      🎯 Payoff {debtType.toUpperCase().replace('_', ' ')}
                    </td>
                    <td className="py-3 px-2 text-neutral-400">{(debtRate * 100).toFixed(2)}%</td>
                    <td className="py-3 px-2 text-neutral-400">-</td>
                    <td className="py-3 px-2 text-neutral-400">-</td>
                    <td className="py-3 px-2 text-violet-600 font-bold">
                      {(decision.effectiveDebtRate * 100).toFixed(2)}%
                    </td>
                    <td className="py-3 pr-2 text-neutral-400 text-right font-sans text-[10px] uppercase tracking-wider font-medium">(Guaranteed)</td>
                  </tr>

                  {/* Asset Classes Rows (Winning row highlighted in soft green/emerald) */}
                  {gridRows.map((row, idx) => {
                    const isWinningAsset = row.spreadValue >= 0;
                    return (
                      <tr 
                        key={idx} 
                        className={`hover:bg-neutral-50 transition-colors ${!isWinningAsset ? 'border-l-2 border-l-transparent' : 'border-l-2 border-l-[#00D09C] bg-emerald-50/20'}`}
                      >
                        <td className="py-3 pr-2 font-sans font-medium text-neutral-700 pl-2">{row.name}</td>
                        <td className="py-3 px-2">{row.nominal}</td>
                        <td className="py-3 px-2 text-neutral-400">{row.fedDrag.split(' ')[0]}</td>
                        <td className="py-3 px-2 text-neutral-400">{row.stateDrag.split(' ')[0]}</td>
                        <td className="py-3 px-2 text-neutral-800 font-bold">{row.effective}</td>
                        <td className={`py-3 pr-2 text-right font-bold ${isWinningAsset ? 'text-[#00b084]' : 'text-red-500'}`}>
                          {row.spread}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Note caption */}
            <div className="mt-4 p-3 bg-[#fafafa] border border-neutral-100 rounded-lg flex items-start gap-2 text-[10px] text-neutral-500 leading-normal font-sans">
              <Info className="shrink-0 mt-0.5 text-neutral-400" size={12} />
              <p>
                Stocks assume an index fund compounding over {timeHorizonYears} years with a 1.3% qualified dividend drag, capital gains deferred until sale. T-Bills are state tax exempt. Debt payoffs yield a guaranteed return.
              </p>
            </div>
          </div>

          {/* LOWER CONTROLS ROW (Expandable Math Log & Methodology Drawer Toggle) */}
          <div className="flex flex-col sm:flex-row gap-4">
            
            {/* Toggle math logs */}
            <div className="flex-1 bg-[#ffffff] border border-neutral-200 rounded-xl p-4">
              <button 
                onClick={() => setShowMathLog(!showMathLog)}
                className="flex items-center justify-between w-full text-xs font-mono text-neutral-400 hover:text-neutral-600 transition-colors uppercase tracking-wider"
              >
                <span className="flex items-center gap-1.5"><BookOpen size={13} /> Show Step-by-Step Math Log</span>
                {showMathLog ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              {showMathLog && (
                <div className="font-mono text-[10px] text-neutral-500 space-y-2 max-h-60 overflow-y-auto bg-[#fafafa] border border-neutral-200 rounded-lg p-3 mt-4 animate-fade-in">
                  {decision.mathExplanation.map((line, idx) => (
                    <div key={idx} className="flex gap-1.5 items-start">
                      <span className="text-neutral-400 shrink-0">[{idx + 1}]</span>
                      <span>{line}</span>
                    </div>
                  ))}
                  <div className="text-neutral-400 pt-2 border-t border-neutral-200">// Brackets, deductions, and tax drag calculated successfully.</div>
                </div>
              )}
            </div>

            {/* Toggle legal modal disclosures */}
            <div className="bg-[#ffffff] border border-neutral-200 rounded-xl p-4 sm:w-60 flex items-center justify-center">
              <button 
                id="disclosures"
                onClick={() => setShowDisclosures(true)}
                className="flex items-center gap-1.5 text-xs font-mono text-neutral-400 hover:text-neutral-600 uppercase tracking-wider transition-colors"
              >
                <Info size={13} />
                View Methodology & Disclosures
              </button>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
