import type {
  CapexLineItem,
  CashflowYearRow,
  ComputedFinancials,
  DividendCalculationResult,
  DividendForecastRow,
  OpexLineItem,
  ProjectConfig,
  RevenueLineItem,
  ShareholderAllocationRow,
  SimulatorOverrides,
} from '../types/project';

/**
 * Indonesian Rupiah formatting helpers (tabular-nums friendly).
 */
export function formatIDR(value: number, fractionDigits = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(Math.abs(safe));
  return safe < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
}

export function formatIDRExact(value: number): string {
  const hasDecimals = Math.abs(value - Math.round(value)) > 0.001;
  return formatIDR(value, hasDecimals ? 2 : 0);
}

export function formatIDRMiliar(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const miliar = safe / 1_000_000_000;
  const formatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(miliar);
  return `Rp${formatted} Miliar`;
}

export function formatNumberID(value: number, fractionDigits = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(safe);
}

export function formatPercent(value: number, fractionDigits = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(safe)}%`;
}

/**
 * Computes NPV at a given discount rate for cashflows [CF0, CF1, ..., CFn].
 */
export function calculateNPV(rate: number, cashflows: number[]): number {
  return cashflows.reduce((acc, cf, idx) => acc + cf / Math.pow(1 + rate, idx), 0);
}

/**
 * Hybrid Bisection + Newton-Raphson solver for Internal Rate of Return (IRR).
 * Returns IRR as percentage (e.g., 15.08 for 15.08%).
 */
export function calculateIRRPercent(cashflows: number[]): number {
  if (cashflows.length < 2) return 0;
  const hasPositive = cashflows.some((c, i) => i > 0 && c > 0);
  const hasNegative = cashflows.some((c) => c < 0);
  if (!hasPositive || !hasNegative) return 0;

  // Bisection bracket between -0.95 and 5.0 (500%)
  let low = -0.95;
  let high = 5.0;
  let fLow = calculateNPV(low, cashflows);
  let fHigh = calculateNPV(high, cashflows);

  if (fLow * fHigh > 0) {
    // Fallback linear search for sign flip
    let guess = 0.15;
    for (let iter = 0; iter < 80; iter++) {
      let npv = 0;
      let dNpv = 0;
      for (let t = 0; t < cashflows.length; t++) {
        const denom = Math.pow(1 + guess, t);
        npv += cashflows[t] / denom;
        if (t > 0) {
          dNpv -= (t * cashflows[t]) / Math.pow(1 + guess, t + 1);
        }
      }
      if (Math.abs(npv) < 1e-3 || Math.abs(dNpv) < 1e-9) break;
      const next = guess - npv / dNpv;
      if (!Number.isFinite(next) || next <= -0.99) break;
      guess = next;
    }
    return Number.isFinite(guess) ? guess * 100 : 0;
  }

  for (let i = 0; i < 120; i++) {
    const mid = (low + high) / 2;
    const fMid = calculateNPV(mid, cashflows);
    if (Math.abs(fMid) < 1e-4 || high - low < 1e-9) {
      return mid * 100;
    }
    if (fLow * fMid <= 0) {
      high = mid;
      fHigh = fMid;
    } else {
      low = mid;
      fLow = fMid;
    }
  }
  return ((low + high) / 2) * 100;
}

export function createDefaultSimulatorOverrides(config: ProjectConfig): SimulatorOverrides {
  return {
    capacityTpd: config.operations.capacityTpd,
    operatingDays: config.operations.operatingDays,
    pemdaTransportFeePerTon: config.pricing.pemdaTransportFeePerTon,
    tippingFeePerTon: config.pricing.tippingFeePerTon,
    cbgPricePerTon: config.pricing.cbgPricePerTon,
    rdfPricePerTon: config.pricing.rdfPricePerTon,
    ldpePricePerTon: config.pricing.ldpePricePerTon,
    pvcPricePerTon: config.pricing.pvcPricePerTon,
    ferrousPricePerTon: config.pricing.ferrousPricePerTon,
    nonFerrousPricePerTon: config.pricing.nonFerrousPricePerTon,
    totalCapexOverride: null,
    totalOpexOverride: null,
  };
}

/**
 * Single authoritative financial calculation function.
 * Used across Overview, Financial Dashboard, Simulator, Cashflow 20 Years, Investor Deck, and Exports.
 */
export function computeProjectFinancials(
  config: ProjectConfig,
  overrides?: Partial<SimulatorOverrides>
): ComputedFinancials {
  const capacityTpd = Math.max(1, overrides?.capacityTpd ?? config.operations.capacityTpd);
  const operatingDays = Math.max(1, overrides?.operatingDays ?? config.operations.operatingDays);
  const annualWasteTon = capacityTpd * operatingDays;

  const scaleFactor =
    config.yields.baseAnnualWasteInput > 0
      ? annualWasteTon / config.yields.baseAnnualWasteInput
      : 1;

  const production = {
    annualWasteInputTon: annualWasteTon,
    cbgTon: config.yields.cbgTon * scaleFactor,
    rdfTon: config.yields.rdfTon * scaleFactor,
    ldpeTon: config.yields.ldpeTon * scaleFactor,
    pvcTon: config.yields.pvcTon * scaleFactor,
    ferrousTon: config.yields.ferrousTon * scaleFactor,
    nonFerrousTon: config.yields.nonFerrousTon * scaleFactor,
    organicToFermentorTon: config.yields.organicToFermentorTon * scaleFactor,
  };

  const cbgPrice = overrides?.cbgPricePerTon ?? config.pricing.cbgPricePerTon;
  const rdfPrice = overrides?.rdfPricePerTon ?? config.pricing.rdfPricePerTon;
  const ldpePrice = overrides?.ldpePricePerTon ?? config.pricing.ldpePricePerTon;
  const pvcPrice = overrides?.pvcPricePerTon ?? config.pricing.pvcPricePerTon;
  const ferrousPrice = overrides?.ferrousPricePerTon ?? config.pricing.ferrousPricePerTon;
  const nonFerrousPrice = overrides?.nonFerrousPricePerTon ?? config.pricing.nonFerrousPricePerTon;
  const pemdaFee = overrides?.pemdaTransportFeePerTon ?? config.pricing.pemdaTransportFeePerTon;
  const tippingFee = overrides?.tippingFeePerTon ?? config.pricing.tippingFeePerTon;

  const rawRevenues = [
    {
      id: 'cbg',
      label: 'Compressed Biogas (CBG)',
      category: 'Produk Energi & Material' as const,
      volumeLabel: `${formatNumberID(production.cbgTon, 0)} ton`,
      unitPrice: cbgPrice,
      amount: production.cbgTon * cbgPrice,
      classification: 'Asumsi simulasi' as const,
    },
    {
      id: 'rdf',
      label: 'Refuse Derived Fuel (RDF)',
      category: 'Produk Energi & Material' as const,
      volumeLabel: `${formatNumberID(production.rdfTon, 0)} ton`,
      unitPrice: rdfPrice,
      amount: production.rdfTon * rdfPrice,
      classification: 'Asumsi simulasi' as const,
    },
    {
      id: 'ldpe',
      label: 'Daur Ulang Plastik LDPE',
      category: 'Produk Energi & Material' as const,
      volumeLabel: `${formatNumberID(production.ldpeTon, 0)} ton`,
      unitPrice: ldpePrice,
      amount: production.ldpeTon * ldpePrice,
      classification: 'Perlu validasi' as const,
    },
    {
      id: 'pvc',
      label: 'Daur Ulang Plastik PVC',
      category: 'Produk Energi & Material' as const,
      volumeLabel: `${formatNumberID(production.pvcTon, 0)} ton`,
      unitPrice: pvcPrice,
      amount: production.pvcTon * pvcPrice,
      classification: 'Perlu validasi' as const,
    },
    {
      id: 'ferrous',
      label: 'Logam Ferrous',
      category: 'Produk Energi & Material' as const,
      volumeLabel: `${formatNumberID(production.ferrousTon, 0)} ton`,
      unitPrice: ferrousPrice,
      amount: production.ferrousTon * ferrousPrice,
      classification: 'Perlu validasi' as const,
    },
    {
      id: 'non_ferrous',
      label: 'Logam Non-Ferrous',
      category: 'Produk Energi & Material' as const,
      volumeLabel: `${formatNumberID(production.nonFerrousTon, 0)} ton`,
      unitPrice: nonFerrousPrice,
      amount: production.nonFerrousTon * nonFerrousPrice,
      classification: 'Perlu validasi' as const,
    },
    {
      id: 'pemda_transport',
      label: 'Jasa Angkut Sampah Pemda (Terpisah)',
      category: 'Layanan Pemerintah Daerah' as const,
      volumeLabel: `${formatNumberID(annualWasteTon, 0)} ton/thn`,
      unitPrice: pemdaFee,
      amount: annualWasteTon * pemdaFee,
      classification: 'Data kontraktual' as const,
    },
    {
      id: 'tipping_fee',
      label: 'Tipping Fee Pengolahan Sampah (Terpisah)',
      category: 'Layanan Pemerintah Daerah' as const,
      volumeLabel: `${formatNumberID(annualWasteTon, 0)} ton/thn`,
      unitPrice: tippingFee,
      amount: annualWasteTon * tippingFee,
      classification: 'Data kontraktual' as const,
    },
  ];

  const totalRevenue = rawRevenues.reduce((sum, item) => sum + item.amount, 0);
  const revenueItems: RevenueLineItem[] = rawRevenues.map((item) => ({
    ...item,
    sharePercent: totalRevenue > 0 ? (item.amount / totalRevenue) * 100 : 0,
  }));

  // CAPEX Calculation
  const baseCapexSubtotal =
    config.capex.ogbMachineryAfterDiscount +
    config.capex.civilConstruction +
    config.capex.fleet40Units +
    config.capex.engineeringAndPermitting;
  const baseContingency = baseCapexSubtotal * config.operations.contingencyRate;
  const baseTotalCapex = baseCapexSubtotal + baseContingency;

  const totalCapex =
    overrides?.totalCapexOverride !== undefined && overrides?.totalCapexOverride !== null
      ? Math.max(0, overrides.totalCapexOverride)
      : baseTotalCapex;

  const capexScale = baseTotalCapex > 0 ? totalCapex / baseTotalCapex : 1;
  const capexSubtotal = baseCapexSubtotal * capexScale;
  const contingencyAmount = baseContingency * capexScale;

  // OPEX Calculation
  const baseOpexSum =
    config.opex.mainLineElectricity +
    config.opex.adElectricity +
    config.opex.plantLabor +
    config.opex.plantMaintenance +
    config.opex.consumablesAdminInsurance +
    config.opex.truckDrivers +
    config.opex.fleetFuel +
    config.opex.fleetMaintenance +
    config.opex.fleetAdminSupport;

  const totalOpex =
    overrides?.totalOpexOverride !== undefined && overrides?.totalOpexOverride !== null
      ? Math.max(0, overrides.totalOpexOverride)
      : baseOpexSum;

  const opexScale = baseOpexSum > 0 ? totalOpex / baseOpexSum : 1;

  // Working capital = 12 months of OPEX (scales cleanly if OPEX or months change)
  const workingCapital = totalOpex * (config.operations.workingCapitalMonths / 12);
  const totalInvestment = totalCapex + workingCapital;

  const rawCapexItems = [
    {
      id: 'ogb',
      label: 'Mesin OGB (setelah diskon 5%)',
      amount: config.capex.ogbMachineryAfterDiscount * capexScale,
      classification: 'Data dasar' as const,
    },
    {
      id: 'civil',
      label: 'Konstruksi Sipil & Infrastruktur',
      amount: config.capex.civilConstruction * capexScale,
      classification: 'Data dasar' as const,
    },
    {
      id: 'fleet',
      label: 'Armada 40 Unit Compactor Truck',
      amount: config.capex.fleet40Units * capexScale,
      classification: 'Data dasar' as const,
    },
    {
      id: 'engineering',
      label: 'Engineering & Perizinan',
      amount: config.capex.engineeringAndPermitting * capexScale,
      classification: 'Data dasar' as const,
    },
    {
      id: 'contingency',
      label: `Contingency (${(config.operations.contingencyRate * 100).toFixed(0)}%)`,
      amount: contingencyAmount,
      classification: 'Data dasar' as const,
    },
    {
      id: 'working_capital',
      label: `Modal Kerja (${config.operations.workingCapitalMonths} Bulan)`,
      amount: workingCapital,
      classification: 'Data dasar' as const,
    },
  ];

  const capexItems: CapexLineItem[] = rawCapexItems.map((item) => ({
    ...item,
    sharePercent: totalInvestment > 0 ? (item.amount / totalInvestment) * 100 : 0,
  }));

  const rawOpexItems = [
    {
      id: 'elec_main',
      label: 'Listrik Lini Utama',
      category: 'Operasional Pabrik' as const,
      amount: config.opex.mainLineElectricity * opexScale,
      classification: 'Data dasar' as const,
    },
    {
      id: 'elec_ad',
      label: 'Listrik Anaerobic Digestion (AD)',
      category: 'Operasional Pabrik' as const,
      amount: config.opex.adElectricity * opexScale,
      classification: 'Data dasar' as const,
    },
    {
      id: 'plant_labor',
      label: 'Tenaga Kerja Pabrik',
      category: 'Operasional Pabrik' as const,
      amount: config.opex.plantLabor * opexScale,
      classification: 'Data dasar' as const,
    },
    {
      id: 'plant_maint',
      label: 'Maintenance Pabrik',
      category: 'Operasional Pabrik' as const,
      amount: config.opex.plantMaintenance * opexScale,
      classification: 'Data dasar' as const,
    },
    {
      id: 'consumables',
      label: 'Bahan Habis Pakai, Administrasi & Asuransi',
      category: 'Operasional Pabrik' as const,
      amount: config.opex.consumablesAdminInsurance * opexScale,
      classification: 'Data dasar' as const,
    },
    {
      id: 'drivers',
      label: 'Operator / Pengemudi Truk',
      category: 'Operasional Armada' as const,
      amount: config.opex.truckDrivers * opexScale,
      classification: 'Data dasar' as const,
    },
    {
      id: 'fuel',
      label: 'BBM Armada',
      category: 'Operasional Armada' as const,
      amount: config.opex.fleetFuel * opexScale,
      classification: 'Data dasar' as const,
    },
    {
      id: 'fleet_maint',
      label: 'Maintenance Armada',
      category: 'Operasional Armada' as const,
      amount: config.opex.fleetMaintenance * opexScale,
      classification: 'Data dasar' as const,
    },
    {
      id: 'fleet_admin',
      label: 'Administrasi & Dukungan Armada',
      category: 'Operasional Armada' as const,
      amount: config.opex.fleetAdminSupport * opexScale,
      classification: 'Data dasar' as const,
    },
  ];

  const opexItems: OpexLineItem[] = rawOpexItems.map((item) => ({
    ...item,
    sharePercent: totalOpex > 0 ? (item.amount / totalOpex) * 100 : 0,
  }));

  const operatingCashSurplus = totalRevenue - totalOpex;
  const simpleCashRoiPercent =
    totalInvestment > 0 ? (operatingCashSurplus / totalInvestment) * 100 : 0;
  const simplePaybackYears =
    operatingCashSurplus > 0 ? totalInvestment / operatingCashSurplus : 0;

  const revenuePerTpd = capacityTpd > 0 ? totalRevenue / capacityTpd : 0;
  const operatingBepTpd = revenuePerTpd > 0 ? totalOpex / revenuePerTpd : 0;

  // 20-Year Cashflow Schedule (Year 0 to Year 20)
  const yearsCount = Math.max(1, config.operations.projectionYears);
  const cashflowRows: CashflowYearRow[] = [];
  let cumulative = 0;

  for (let y = 0; y <= yearsCount; y++) {
    if (y === 0) {
      const net = -totalInvestment;
      cumulative += net;
      cashflowRows.push({
        year: 0,
        label: 'Tahun 0 (Investasi Awal)',
        operatingFactor: 0,
        opexFactor: 0,
        revenue: 0,
        opex: 0,
        operatingCashflow: 0,
        initialInvestment: -totalInvestment,
        workingCapitalReturn: 0,
        netCashflow: net,
        cumulativeCashflow: cumulative,
      });
    } else {
      const isYear1 = y === 1;
      const isFinalYear = y === yearsCount;
      const opFactor = isYear1
        ? config.cashflowRules.year1RevenueFactor
        : config.cashflowRules.steadyRevenueFactor;
      const opexFactor = isYear1
        ? config.cashflowRules.year1OpexFactor
        : config.cashflowRules.steadyOpexFactor;

      const rev = totalRevenue * opFactor;
      const opx = totalOpex * opexFactor;
      const opCf = rev - opx;
      const wcReturn =
        isFinalYear && config.cashflowRules.returnWorkingCapitalFinalYear ? workingCapital : 0;
      const net = opCf + wcReturn;
      cumulative += net;

      cashflowRows.push({
        year: y,
        label: isYear1
          ? 'Tahun 1 (Ramp-up 70%)'
          : isFinalYear
            ? `Tahun ${y} (Pengembalian Modal Kerja)`
            : `Tahun ${y}`,
        operatingFactor: opFactor * 100,
        opexFactor: opexFactor * 100,
        revenue: rev,
        opex: opx,
        operatingCashflow: opCf,
        initialInvestment: 0,
        workingCapitalReturn: wcReturn,
        netCashflow: net,
        cumulativeCashflow: cumulative,
      });
    }
  }

  const netCashflowVector = cashflowRows.map((r) => r.netCashflow);
  const irrPercent = calculateIRRPercent(netCashflowVector);
  const npv10Percent = calculateNPV(0.1, netCashflowVector);
  const npv12Percent = calculateNPV(0.12, netCashflowVector);

  return {
    annualWasteTon,
    production,
    revenueItems,
    totalRevenue,
    capexSubtotal,
    contingencyAmount,
    totalCapex,
    workingCapital,
    totalInvestment,
    capexItems,
    opexItems,
    totalOpex,
    operatingCashSurplus,
    simpleCashRoiPercent,
    simplePaybackYears,
    irrPercent,
    npv10Percent,
    npv12Percent,
    operatingBepTpd,
    cashflowRows,
  };
}

/**
 * Permanent SPV Shareholding Structure & Dividend Policy (cannot be altered by simulation).
 * BUMD: 8%, Investor: 62%, Developer: 30% (Total = 100%).
 * Dividend Payout: 60% of Distributable Net Profit; Retained Earnings: 40%.
 */
export const SPV_SHAREHOLDING_STRUCTURE: ReadonlyArray<{
  id: 'bumd' | 'investor' | 'developer';
  name: string;
  role: string;
  sharePercent: number;
  color: string;
}> = [
  {
    id: 'bumd',
    name: 'BUMD / Mitra Pemerintah',
    role: 'Mitra Strategis Pemerintah Daerah',
    sharePercent: 8,
    color: '#0284C7',
  },
  {
    id: 'investor',
    name: 'Investor',
    role: 'Penyedia Modal & Pendanaan Proyek',
    sharePercent: 62,
    color: '#059669',
  },
  {
    id: 'developer',
    name: 'Developer (PT. Foresyndo Global Indonesia)',
    role: 'Pengembang Proyek & Koordinator Teknologi',
    sharePercent: 30,
    color: '#C59B27',
  },
];

export const DIVIDEND_PAYOUT_RATIO = 0.6;
export const RETAINED_EARNINGS_RATIO = 0.4;

export function calculateDividendDistribution(
  distributableNetProfit: number
): DividendCalculationResult {
  const safeProfit =
    typeof distributableNetProfit === 'number' &&
    Number.isFinite(distributableNetProfit) &&
    distributableNetProfit > 0
      ? distributableNetProfit
      : 0;

  const totalDividend = safeProfit * DIVIDEND_PAYOUT_RATIO;
  const retainedEarnings = safeProfit * RETAINED_EARNINGS_RATIO;

  const allocations: ShareholderAllocationRow[] = SPV_SHAREHOLDING_STRUCTURE.map((holder) => ({
    id: holder.id,
    name: holder.name,
    role: holder.role,
    sharePercent: holder.sharePercent,
    dividendAmount: totalDividend * (holder.sharePercent / 100),
    color: holder.color,
  }));

  const totalAllocatedPercent = allocations.reduce((sum, a) => sum + a.sharePercent, 0);
  const totalAllocatedDividend = allocations.reduce((sum, a) => sum + a.dividendAmount, 0);

  return {
    distributableNetProfit: safeProfit,
    dividendRatio: DIVIDEND_PAYOUT_RATIO,
    retainedRatio: RETAINED_EARNINGS_RATIO,
    totalDividend,
    retainedEarnings,
    allocations,
    totalAllocatedPercent,
    totalAllocatedDividend,
  };
}

export function buildDividendForecast20Years(
  financials: ComputedFinancials,
  netProfitConversionRatio = 1
): DividendForecastRow[] {
  const ratio =
    typeof netProfitConversionRatio === 'number' &&
    Number.isFinite(netProfitConversionRatio) &&
    netProfitConversionRatio >= 0
      ? netProfitConversionRatio
      : 1;

  let cumulativeRetained = 0;
  let cumulativeDividend = 0;

  return financials.cashflowRows
    .filter((row) => row.year >= 1)
    .map((row) => {
      const distributableNetProfit = Math.max(0, row.operatingCashflow * ratio);
      const calc = calculateDividendDistribution(distributableNetProfit);
      const bumd = calc.allocations.find((a) => a.id === 'bumd')?.dividendAmount ?? 0;
      const investor = calc.allocations.find((a) => a.id === 'investor')?.dividendAmount ?? 0;
      const developer = calc.allocations.find((a) => a.id === 'developer')?.dividendAmount ?? 0;

      cumulativeRetained += calc.retainedEarnings;
      cumulativeDividend += calc.totalDividend;

      return {
        year: row.year,
        label: row.label,
        operatingCashflow: row.operatingCashflow,
        distributableNetProfit,
        totalDividend: calc.totalDividend,
        bumdDividend: bumd,
        investorDividend: investor,
        developerDividend: developer,
        retainedEarnings: calc.retainedEarnings,
        cumulativeRetainedEarnings: cumulativeRetained,
        cumulativeTotalDividend: cumulativeDividend,
      };
    });
}

