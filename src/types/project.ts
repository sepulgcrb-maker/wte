export type PortalView = 'portal' | 'investor' | 'shareholders' | 'termsheet' | 'sha' | 'legal' | 'admin';

export type AssumptionClassification =
  | 'Data dasar'
  | 'Asumsi simulasi'
  | 'Perlu validasi'
  | 'Data kontraktual';

export interface CompanyProfile {
  companyName: string;
  projectName: string;
  tagline: string;
  logoText: string;
  logoImageUrl: string;
  headquarters: string;
  email: string;
  phone: string;
  website: string;
  representativeName: string;
  representativeTitle: string;
}

export interface OperationsAssumptions {
  capacityTpd: number;
  operatingDays: number;
  operatingHoursPerDay: number;
  projectionYears: number;
  contingencyRate: number; // default 0.10 (10%)
  workingCapitalMonths: number; // default 12 months
}

export interface ProductYields {
  // Ton per 99,000 ton annual base input (stored as annual base ton at 300 TPD / 330 days so exact defaults never drift)
  baseAnnualWasteInput: number;
  cbgTon: number;
  rdfTon: number;
  ldpeTon: number;
  pvcTon: number;
  ferrousTon: number;
  nonFerrousTon: number;
  organicToFermentorTon: number;
}

export interface PricingAssumptions {
  pemdaTransportFeePerTon: number; // Rp230.000/ton (Jasa angkut Pemda - TERPISAH)
  tippingFeePerTon: number; // Rp600.000/ton (Tipping fee pengolahan - TERPISAH)
  cbgPricePerTon: number; // Rp6.000.000/ton
  rdfPricePerTon: number; // Rp400.000/ton
  ldpePricePerTon: number; // Rp1.700.000/ton
  pvcPricePerTon: number; // Rp1.200.000/ton
  ferrousPricePerTon: number; // Rp2.000.000/ton
  nonFerrousPricePerTon: number; // Rp6.400.000/ton
}

export interface CapexAssumptions {
  ogbMachineryAfterDiscount: number; // Rp289.557.924.250
  civilConstruction: number; // Rp116.000.000.000
  fleet40Units: number; // Rp37.000.000.000
  engineeringAndPermitting: number; // Rp8.686.737.727,50
}

export interface OpexAssumptions {
  mainLineElectricity: number; // Rp12.870.000.000
  adElectricity: number; // Rp2.494.800.000
  plantLabor: number; // Rp6.091.200.000
  plantMaintenance: number; // Rp8.686.737.727,50
  consumablesAdminInsurance: number; // Rp3.000.000.000
  truckDrivers: number; // Rp2.030.400.000
  fleetFuel: number; // Rp891.000.000
  fleetMaintenance: number; // Rp1.850.000.000
  fleetAdminSupport: number; // Rp500.000.000
}

export interface CashflowScheduleRules {
  year1RevenueFactor: number; // 0.70 (70%)
  year1OpexFactor: number; // 0.90 (90%)
  steadyRevenueFactor: number; // 1.00 (100%)
  steadyOpexFactor: number; // 1.00 (100%)
  returnWorkingCapitalFinalYear: boolean; // true
}

export interface ProjectConfig {
  company: CompanyProfile;
  operations: OperationsAssumptions;
  yields: ProductYields;
  pricing: PricingAssumptions;
  capex: CapexAssumptions;
  opex: OpexAssumptions;
  cashflowRules: CashflowScheduleRules;
  updatedAt: string;
}

export interface SimulatorOverrides {
  capacityTpd: number;
  operatingDays: number;
  pemdaTransportFeePerTon: number;
  tippingFeePerTon: number;
  cbgPricePerTon: number;
  rdfPricePerTon: number;
  ldpePricePerTon: number;
  pvcPricePerTon: number;
  ferrousPricePerTon: number;
  nonFerrousPricePerTon: number;
  totalCapexOverride: number | null;
  totalOpexOverride: number | null;
}

export interface ProductionBreakdown {
  annualWasteInputTon: number;
  cbgTon: number;
  rdfTon: number;
  ldpeTon: number;
  pvcTon: number;
  ferrousTon: number;
  nonFerrousTon: number;
  organicToFermentorTon: number;
}

export interface RevenueLineItem {
  id: string;
  label: string;
  category: 'Produk Energi & Material' | 'Layanan Pemerintah Daerah';
  volumeLabel: string;
  unitPrice: number;
  amount: number;
  sharePercent: number;
  classification: AssumptionClassification;
}

export interface CapexLineItem {
  id: string;
  label: string;
  amount: number;
  sharePercent: number;
  classification: AssumptionClassification;
}

export interface OpexLineItem {
  id: string;
  label: string;
  category: 'Operasional Pabrik' | 'Operasional Armada';
  amount: number;
  sharePercent: number;
  classification: AssumptionClassification;
}

export interface CashflowYearRow {
  year: number;
  label: string;
  operatingFactor: number;
  opexFactor: number;
  revenue: number;
  opex: number;
  operatingCashflow: number;
  initialInvestment: number;
  workingCapitalReturn: number;
  netCashflow: number;
  cumulativeCashflow: number;
}

export interface ComputedFinancials {
  annualWasteTon: number;
  production: ProductionBreakdown;
  revenueItems: RevenueLineItem[];
  totalRevenue: number;
  capexSubtotal: number;
  contingencyAmount: number;
  totalCapex: number;
  workingCapital: number;
  totalInvestment: number;
  capexItems: CapexLineItem[];
  opexItems: OpexLineItem[];
  totalOpex: number;
  operatingCashSurplus: number;
  simpleCashRoiPercent: number;
  simplePaybackYears: number;
  irrPercent: number;
  npv10Percent: number;
  npv12Percent: number;
  operatingBepTpd: number;
  cashflowRows: CashflowYearRow[];
}

export interface PartnershipRequest {
  id: string;
  organizationName: string;
  stakeholderType: 'Pemerintah Daerah' | 'BUMD' | 'Investor Institusional' | 'Mitra Strategis';
  contactPerson: string;
  roleTitle: string;
  email: string;
  phone: string;
  interestFocus: string;
  message: string;
  createdAt: string;
}

export interface ShareholderAllocationRow {
  id: 'bumd' | 'investor' | 'developer';
  name: string;
  role: string;
  sharePercent: number;
  dividendAmount: number;
  color: string;
}

export interface DividendCalculationResult {
  distributableNetProfit: number;
  dividendRatio: number;
  retainedRatio: number;
  totalDividend: number;
  retainedEarnings: number;
  allocations: ShareholderAllocationRow[];
  totalAllocatedPercent: number;
  totalAllocatedDividend: number;
}

export interface DividendForecastRow {
  year: number;
  label: string;
  operatingCashflow: number;
  distributableNetProfit: number;
  totalDividend: number;
  bumdDividend: number;
  investorDividend: number;
  developerDividend: number;
  retainedEarnings: number;
  cumulativeRetainedEarnings: number;
  cumulativeTotalDividend: number;
}

export interface DividendHistoryEntry {
  id: string;
  fiscalYear: number;
  rupsDate: string;
  rupsResolutionNumber: string;
  approvalStatus: 'Disetujui RUPS' | 'Draf Usulan RUPS';
  distributableNetProfit: number;
  totalDividend: number;
  retainedEarnings: number;
  bumdDividend: number;
  investorDividend: number;
  developerDividend: number;
  notes: string;
  createdAt: string;
}

export type TermSheetStatus = 'Draft' | 'Under Review' | 'Agreed' | 'Final';

export interface TermSheetCapitalItem {
  id: string;
  label: string;
  scope: string;
  amount: number;
  bindingType: 'Non-Binding (Indikatif)';
}

export interface TermSheetTranche {
  id: string;
  trancheName: string;
  milestoneTrigger: string;
  allocationPercent: number;
  targetTimeline: string;
}

export interface TermSheetStageItem {
  step: number;
  title: string;
  description: string;
  completed: boolean;
}

export interface TermSheetPartyApproval {
  partyId: 'bumd' | 'investor' | 'developer';
  partyTitle: string;
  sharePercent: number;
  approvalStatus: 'Menunggu Tinjauan' | 'Disetujui Secara Prinsip' | 'Ditandatangani';
  signatoryName: string;
  signatoryTitle: string;
  entityName: string;
  signedDate: string;
  remarks: string;
}

export interface TermSheetData {
  documentNumber: string;
  documentDate: string;
  status: TermSheetStatus;
  machineDiscountPercent: number;
  capitalItems: TermSheetCapitalItem[];
  tranches: TermSheetTranche[];
  stages: TermSheetStageItem[];
  approvals: TermSheetPartyApproval[];
  updatedAt: string;
}

export type ShaStatus = 'Draft' | 'Review' | 'Agreed' | 'Final';

export type ShaReviewFlag =
  | 'Selaras Term Sheet'
  | 'Perlu Negosiasi'
  | 'Perlu Pemeriksaan Hukum'
  | 'Perlu Negosiasi & Pemeriksaan Hukum';

export interface ShaClauseItem {
  articleNumber: number;
  title: string;
  reviewFlag: ShaReviewFlag;
  legalReviewNote: string;
  consistencyRef: string;
  paragraphs: string[];
}

export interface ShaPartyIdentity {
  partyId: 'investor' | 'developer' | 'bumd';
  partyLabel: string;
  sharePercent: number;
  entityName: string;
  legalBasisOrRegNumber: string;
  domicileAddress: string;
  signatoryName: string;
  signatoryTitle: string;
  approvalStatus: 'Menunggu Tinjauan' | 'Dalam Negosiasi' | 'Disetujui Secara Prinsip' | 'Ditandatangani';
  signedDate: string;
  remarks: string;
}

export interface ShaData {
  documentNumber: string;
  documentDate: string;
  spvName: string;
  status: ShaStatus;
  clauses: ShaClauseItem[];
  parties: ShaPartyIdentity[];
  updatedAt: string;
}

export type LegalDocStatus = 'Belum Diunggah' | 'Draft' | 'Terverifikasi' | 'Kedaluwarsa';

export type LegalRole = 'Admin' | 'BUMD' | 'Investor' | 'Developer';

export type LegalConfidentiality = 'Terbatas (Due Diligence)' | 'Sangat Rahasia (Watermarked)';

export interface LegalDocumentCategory {
  id: string;
  orderNumber: number;
  categoryTitle: string;
  description: string;
  status: LegalDocStatus;
  confidentiality: LegalConfidentiality;
  allowedViewRoles: LegalRole[];
  allowedDownloadRoles: LegalRole[];
  documentNumber: string; // Kosong hingga dokumen asli diunggah; dilarang mengisi nomor fiktif
  issuingAuthority: string;
  issueDate: string;
  expiryDate: string;
  legalReviewNote: string;
  fileName: string;
  storedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  uploadedAt: string;
  uploadedByRole: string;
  verifiedBy: string;
  verifiedAt: string;
}

export interface LegalAuditLogEntry {
  id: string;
  timestamp: string;
  actorRole: LegalRole;
  actorLabel: string;
  action:
    | 'LOGIN'
    | 'LOGOUT'
    | 'SETUP_ACCESS'
    | 'UPLOAD'
    | 'PREVIEW'
    | 'DOWNLOAD'
    | 'UPDATE_METADATA'
    | 'DELETE_FILE'
    | 'EXPORT_DD_REPORT';
  documentId: string;
  documentTitle: string;
  detail: string;
}

export interface LegalAuthStatus {
  authenticated: boolean;
  role: LegalRole | null;
  actorLabel: string;
  roleConfigStatus: Record<LegalRole, 'env' | 'claimed' | 'unconfigured'>;
}

