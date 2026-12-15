import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  DEFAULT_PROJECT_CONFIG,
  DEFAULT_SHA_DATA,
  DEFAULT_TERM_SHEET_DATA,
} from './src/data/defaultProjectData.ts';
import type {
  DividendHistoryEntry,
  PartnershipRequest,
  ProjectConfig,
  ShaData,
  TermSheetData,
} from './src/types/project.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'project-config.json');
const PARTNERSHIPS_FILE = path.join(DATA_DIR, 'partnerships.json');
const DIVIDEND_HISTORY_FILE = path.join(DATA_DIR, 'dividend-history.json');
const TERM_SHEET_FILE = path.join(DATA_DIR, 'term-sheet.json');
const SHA_FILE = path.join(DATA_DIR, 'sha-agreement.json');

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readConfig(): Promise<ProjectConfig> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(CONFIG_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<ProjectConfig>;
    return {
      ...DEFAULT_PROJECT_CONFIG,
      ...parsed,
      company: { ...DEFAULT_PROJECT_CONFIG.company, ...(parsed.company ?? {}) },
      operations: { ...DEFAULT_PROJECT_CONFIG.operations, ...(parsed.operations ?? {}) },
      yields: { ...DEFAULT_PROJECT_CONFIG.yields, ...(parsed.yields ?? {}) },
      pricing: { ...DEFAULT_PROJECT_CONFIG.pricing, ...(parsed.pricing ?? {}) },
      capex: { ...DEFAULT_PROJECT_CONFIG.capex, ...(parsed.capex ?? {}) },
      opex: { ...DEFAULT_PROJECT_CONFIG.opex, ...(parsed.opex ?? {}) },
      cashflowRules: { ...DEFAULT_PROJECT_CONFIG.cashflowRules, ...(parsed.cashflowRules ?? {}) },
    };
  } catch {
    await writeConfig(DEFAULT_PROJECT_CONFIG);
    return DEFAULT_PROJECT_CONFIG;
  }
}

async function writeConfig(config: ProjectConfig): Promise<void> {
  await ensureDataDir();
  const payload: ProjectConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(CONFIG_FILE, JSON.stringify(payload, null, 2), 'utf-8');
}

async function readPartnerships(): Promise<PartnershipRequest[]> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(PARTNERSHIPS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PartnershipRequest[]) : [];
  } catch {
    await fs.writeFile(PARTNERSHIPS_FILE, JSON.stringify([], null, 2), 'utf-8');
    return [];
  }
}

async function writePartnerships(list: PartnershipRequest[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(PARTNERSHIPS_FILE, JSON.stringify(list, null, 2), 'utf-8');
}

async function readDividendHistory(): Promise<DividendHistoryEntry[]> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(DIVIDEND_HISTORY_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DividendHistoryEntry[]) : [];
  } catch {
    await fs.writeFile(DIVIDEND_HISTORY_FILE, JSON.stringify([], null, 2), 'utf-8');
    return [];
  }
}

async function writeDividendHistory(list: DividendHistoryEntry[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(DIVIDEND_HISTORY_FILE, JSON.stringify(list, null, 2), 'utf-8');
}

async function readTermSheet(): Promise<TermSheetData> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(TERM_SHEET_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<TermSheetData>;
    return {
      ...DEFAULT_TERM_SHEET_DATA,
      ...parsed,
      capitalItems: Array.isArray(parsed.capitalItems)
        ? parsed.capitalItems
        : DEFAULT_TERM_SHEET_DATA.capitalItems,
      tranches: Array.isArray(parsed.tranches)
        ? parsed.tranches
        : DEFAULT_TERM_SHEET_DATA.tranches,
      stages: Array.isArray(parsed.stages) ? parsed.stages : DEFAULT_TERM_SHEET_DATA.stages,
      approvals: Array.isArray(parsed.approvals)
        ? parsed.approvals
        : DEFAULT_TERM_SHEET_DATA.approvals,
    };
  } catch {
    await writeTermSheet(DEFAULT_TERM_SHEET_DATA);
    return DEFAULT_TERM_SHEET_DATA;
  }
}

async function writeTermSheet(data: TermSheetData): Promise<void> {
  await ensureDataDir();
  const payload: TermSheetData = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(TERM_SHEET_FILE, JSON.stringify(payload, null, 2), 'utf-8');
}

async function readSha(): Promise<ShaData> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(SHA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<ShaData>;
    return {
      ...DEFAULT_SHA_DATA,
      ...parsed,
      parties: Array.isArray(parsed.parties) ? parsed.parties : DEFAULT_SHA_DATA.parties,
      clauses: Array.isArray(parsed.clauses) ? parsed.clauses : DEFAULT_SHA_DATA.clauses,
    };
  } catch {
    await writeSha(DEFAULT_SHA_DATA);
    return DEFAULT_SHA_DATA;
  }
}

async function writeSha(data: ShaData): Promise<void> {
  await ensureDataDir();
  const payload: ShaData = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(SHA_FILE, JSON.stringify(payload, null, 2), 'utf-8');
}

function sanitizeFiniteNumber(value: unknown, fallback: number, min = 0): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= min) {
    return value;
  }
  return fallback;
}

function sanitizeString(value: unknown, fallback: string, maxLen = 300): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      return trimmed.slice(0, maxLen);
    }
  }
  return fallback;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'foresyndo-wte-portal', timestamp: new Date().toISOString() });
  });

  app.get('/api/config', async (_req, res) => {
    try {
      const config = await readConfig();
      res.json(config);
    } catch (error) {
      console.error('Failed to read project config:', error);
      res.status(500).json({ error: 'Gagal memuat konfigurasi proyek dari server.' });
    }
  });

  app.put('/api/config', async (req, res) => {
    try {
      const current = await readConfig();
      const body = (req.body ?? {}) as Partial<ProjectConfig>;

      const nextConfig: ProjectConfig = {
        company: {
          companyName: sanitizeString(body.company?.companyName, current.company.companyName, 160),
          projectName: sanitizeString(body.company?.projectName, current.company.projectName, 180),
          tagline: sanitizeString(body.company?.tagline, current.company.tagline, 240),
          logoText: sanitizeString(body.company?.logoText, current.company.logoText, 40),
          logoImageUrl:
            typeof body.company?.logoImageUrl === 'string'
              ? body.company.logoImageUrl.trim().slice(0, 500000)
              : current.company.logoImageUrl,
          headquarters: sanitizeString(body.company?.headquarters, current.company.headquarters, 160),
          email: sanitizeString(body.company?.email, current.company.email, 120),
          phone: sanitizeString(body.company?.phone, current.company.phone, 60),
          website: sanitizeString(body.company?.website, current.company.website, 160),
          representativeName: sanitizeString(
            body.company?.representativeName,
            current.company.representativeName,
            160
          ),
          representativeTitle: sanitizeString(
            body.company?.representativeTitle,
            current.company.representativeTitle,
            160
          ),
        },
        operations: {
          capacityTpd: sanitizeFiniteNumber(body.operations?.capacityTpd, current.operations.capacityTpd, 1),
          operatingDays: sanitizeFiniteNumber(body.operations?.operatingDays, current.operations.operatingDays, 1),
          operatingHoursPerDay: sanitizeFiniteNumber(
            body.operations?.operatingHoursPerDay,
            current.operations.operatingHoursPerDay,
            1
          ),
          projectionYears: Math.min(
            30,
            Math.max(5, Math.round(sanitizeFiniteNumber(body.operations?.projectionYears, current.operations.projectionYears, 5)))
          ),
          contingencyRate: sanitizeFiniteNumber(
            body.operations?.contingencyRate,
            current.operations.contingencyRate,
            0
          ),
          workingCapitalMonths: sanitizeFiniteNumber(
            body.operations?.workingCapitalMonths,
            current.operations.workingCapitalMonths,
            0
          ),
        },
        yields: {
          baseAnnualWasteInput: sanitizeFiniteNumber(
            body.yields?.baseAnnualWasteInput,
            current.yields.baseAnnualWasteInput,
            1
          ),
          cbgTon: sanitizeFiniteNumber(body.yields?.cbgTon, current.yields.cbgTon, 0),
          rdfTon: sanitizeFiniteNumber(body.yields?.rdfTon, current.yields.rdfTon, 0),
          ldpeTon: sanitizeFiniteNumber(body.yields?.ldpeTon, current.yields.ldpeTon, 0),
          pvcTon: sanitizeFiniteNumber(body.yields?.pvcTon, current.yields.pvcTon, 0),
          ferrousTon: sanitizeFiniteNumber(body.yields?.ferrousTon, current.yields.ferrousTon, 0),
          nonFerrousTon: sanitizeFiniteNumber(body.yields?.nonFerrousTon, current.yields.nonFerrousTon, 0),
          organicToFermentorTon: sanitizeFiniteNumber(
            body.yields?.organicToFermentorTon,
            current.yields.organicToFermentorTon,
            0
          ),
        },
        pricing: {
          pemdaTransportFeePerTon: sanitizeFiniteNumber(
            body.pricing?.pemdaTransportFeePerTon,
            current.pricing.pemdaTransportFeePerTon,
            0
          ),
          tippingFeePerTon: sanitizeFiniteNumber(
            body.pricing?.tippingFeePerTon,
            current.pricing.tippingFeePerTon,
            0
          ),
          cbgPricePerTon: sanitizeFiniteNumber(body.pricing?.cbgPricePerTon, current.pricing.cbgPricePerTon, 0),
          rdfPricePerTon: sanitizeFiniteNumber(body.pricing?.rdfPricePerTon, current.pricing.rdfPricePerTon, 0),
          ldpePricePerTon: sanitizeFiniteNumber(body.pricing?.ldpePricePerTon, current.pricing.ldpePricePerTon, 0),
          pvcPricePerTon: sanitizeFiniteNumber(body.pricing?.pvcPricePerTon, current.pricing.pvcPricePerTon, 0),
          ferrousPricePerTon: sanitizeFiniteNumber(
            body.pricing?.ferrousPricePerTon,
            current.pricing.ferrousPricePerTon,
            0
          ),
          nonFerrousPricePerTon: sanitizeFiniteNumber(
            body.pricing?.nonFerrousPricePerTon,
            current.pricing.nonFerrousPricePerTon,
            0
          ),
        },
        capex: {
          ogbMachineryAfterDiscount: sanitizeFiniteNumber(
            body.capex?.ogbMachineryAfterDiscount,
            current.capex.ogbMachineryAfterDiscount,
            0
          ),
          civilConstruction: sanitizeFiniteNumber(
            body.capex?.civilConstruction,
            current.capex.civilConstruction,
            0
          ),
          fleet40Units: sanitizeFiniteNumber(body.capex?.fleet40Units, current.capex.fleet40Units, 0),
          engineeringAndPermitting: sanitizeFiniteNumber(
            body.capex?.engineeringAndPermitting,
            current.capex.engineeringAndPermitting,
            0
          ),
        },
        opex: {
          mainLineElectricity: sanitizeFiniteNumber(
            body.opex?.mainLineElectricity,
            current.opex.mainLineElectricity,
            0
          ),
          adElectricity: sanitizeFiniteNumber(body.opex?.adElectricity, current.opex.adElectricity, 0),
          plantLabor: sanitizeFiniteNumber(body.opex?.plantLabor, current.opex.plantLabor, 0),
          plantMaintenance: sanitizeFiniteNumber(body.opex?.plantMaintenance, current.opex.plantMaintenance, 0),
          consumablesAdminInsurance: sanitizeFiniteNumber(
            body.opex?.consumablesAdminInsurance,
            current.opex.consumablesAdminInsurance,
            0
          ),
          truckDrivers: sanitizeFiniteNumber(body.opex?.truckDrivers, current.opex.truckDrivers, 0),
          fleetFuel: sanitizeFiniteNumber(body.opex?.fleetFuel, current.opex.fleetFuel, 0),
          fleetMaintenance: sanitizeFiniteNumber(body.opex?.fleetMaintenance, current.opex.fleetMaintenance, 0),
          fleetAdminSupport: sanitizeFiniteNumber(
            body.opex?.fleetAdminSupport,
            current.opex.fleetAdminSupport,
            0
          ),
        },
        cashflowRules: {
          year1RevenueFactor: sanitizeFiniteNumber(
            body.cashflowRules?.year1RevenueFactor,
            current.cashflowRules.year1RevenueFactor,
            0
          ),
          year1OpexFactor: sanitizeFiniteNumber(
            body.cashflowRules?.year1OpexFactor,
            current.cashflowRules.year1OpexFactor,
            0
          ),
          steadyRevenueFactor: sanitizeFiniteNumber(
            body.cashflowRules?.steadyRevenueFactor,
            current.cashflowRules.steadyRevenueFactor,
            0
          ),
          steadyOpexFactor: sanitizeFiniteNumber(
            body.cashflowRules?.steadyOpexFactor,
            current.cashflowRules.steadyOpexFactor,
            0
          ),
          returnWorkingCapitalFinalYear:
            typeof body.cashflowRules?.returnWorkingCapitalFinalYear === 'boolean'
              ? body.cashflowRules.returnWorkingCapitalFinalYear
              : current.cashflowRules.returnWorkingCapitalFinalYear,
        },
        updatedAt: new Date().toISOString(),
      };

      await writeConfig(nextConfig);
      res.json(nextConfig);
    } catch (error) {
      console.error('Failed to save project config:', error);
      res.status(500).json({ error: 'Gagal menyimpan perubahan ke database server.' });
    }
  });

  app.post('/api/config/reset', async (_req, res) => {
    try {
      const resetCopy: ProjectConfig = {
        ...DEFAULT_PROJECT_CONFIG,
        updatedAt: new Date().toISOString(),
      };
      await writeConfig(resetCopy);
      res.json(resetCopy);
    } catch (error) {
      console.error('Failed to reset config:', error);
      res.status(500).json({ error: 'Gagal mereset konfigurasi proyek.' });
    }
  });

  app.get('/api/partnerships', async (_req, res) => {
    try {
      const list = await readPartnerships();
      res.json(list);
    } catch (error) {
      console.error('Failed to read partnerships:', error);
      res.status(500).json({ error: 'Gagal membaca daftar pengajuan kemitraan.' });
    }
  });

  app.post('/api/partnerships', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<PartnershipRequest>;
      const organizationName = sanitizeString(body.organizationName, '', 160);
      const contactPerson = sanitizeString(body.contactPerson, '', 120);
      const email = sanitizeString(body.email, '', 120);
      const phone = sanitizeString(body.phone, '', 60);
      const message = sanitizeString(body.message, '', 2000);

      if (!organizationName || !contactPerson || !email || !message) {
        res.status(400).json({
          error: 'Mohon lengkapi nama instansi/perusahaan, nama kontak, email, dan pesan kerja sama.',
        });
        return;
      }

      const validTypes = [
        'Pemerintah Daerah',
        'BUMD',
        'Investor Institusional',
        'Mitra Strategis',
      ] as const;
      const stakeholderType = validTypes.includes(body.stakeholderType as (typeof validTypes)[number])
        ? (body.stakeholderType as PartnershipRequest['stakeholderType'])
        : 'Investor Institusional';

      const entry: PartnershipRequest = {
        id: `PR-${Date.now().toString(36).toUpperCase()}`,
        organizationName,
        stakeholderType,
        contactPerson,
        roleTitle: sanitizeString(body.roleTitle, 'Perwakilan Resmi', 120),
        email,
        phone: phone || '-',
        interestFocus: sanitizeString(body.interestFocus, 'Investasi & Kemitraan SPV', 160),
        message,
        createdAt: new Date().toISOString(),
      };

      const existing = await readPartnerships();
      const updated = [entry, ...existing];
      await writePartnerships(updated);
      res.status(201).json(entry);
    } catch (error) {
      console.error('Failed to create partnership request:', error);
      res.status(500).json({ error: 'Gagal menyimpan pengajuan kemitraan.' });
    }
  });

  app.delete('/api/partnerships/:id', async (req, res) => {
    try {
      const targetId = req.params.id;
      const existing = await readPartnerships();
      const filtered = existing.filter((item) => item.id !== targetId);
      await writePartnerships(filtered);
      res.json({ deleted: targetId, remaining: filtered.length });
    } catch (error) {
      console.error('Failed to delete partnership request:', error);
      res.status(500).json({ error: 'Gagal menghapus pengajuan kemitraan.' });
    }
  });

  app.get('/api/dividends/history', async (_req, res) => {
    try {
      const list = await readDividendHistory();
      res.json(list);
    } catch (error) {
      console.error('Failed to read dividend history:', error);
      res.status(500).json({ error: 'Gagal memuat riwayat pembagian dividen.' });
    }
  });

  app.post('/api/dividends/history', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<DividendHistoryEntry>;
      const fiscalYear = Math.round(sanitizeFiniteNumber(body.fiscalYear, new Date().getFullYear(), 2020));
      const rupsDate = sanitizeString(body.rupsDate, new Date().toISOString().slice(0, 10), 40);
      const rupsResolutionNumber = sanitizeString(body.rupsResolutionNumber, '', 120);
      const distributableNetProfit = sanitizeFiniteNumber(body.distributableNetProfit, 0, 0);

      if (!rupsResolutionNumber || distributableNetProfit <= 0) {
        res.status(400).json({
          error: 'Mohon lengkapi nomor risalah RUPS dan nilai laba bersih yang tersedia untuk dibagikan (> 0).',
        });
        return;
      }

      const approvalStatus: DividendHistoryEntry['approvalStatus'] =
        body.approvalStatus === 'Disetujui RUPS' ? 'Disetujui RUPS' : 'Draf Usulan RUPS';

      // Authoritative SPV policy (60% dividend / 40% retained; 8% BUMD / 62% Investor / 30% Developer)
      const totalDividend = distributableNetProfit * 0.6;
      const retainedEarnings = distributableNetProfit * 0.4;
      const bumdDividend = totalDividend * 0.08;
      const investorDividend = totalDividend * 0.62;
      const developerDividend = totalDividend * 0.3;

      const entry: DividendHistoryEntry = {
        id: `DIV-${Date.now().toString(36).toUpperCase()}`,
        fiscalYear,
        rupsDate,
        rupsResolutionNumber,
        approvalStatus,
        distributableNetProfit,
        totalDividend,
        retainedEarnings,
        bumdDividend,
        investorDividend,
        developerDividend,
        notes: sanitizeString(body.notes, 'Mengacu pada ketentuan RUPS, anggaran dasar, dan pencadangan laba.', 500),
        createdAt: new Date().toISOString(),
      };

      const existing = await readDividendHistory();
      const updated = [entry, ...existing];
      await writeDividendHistory(updated);
      res.status(201).json(entry);
    } catch (error) {
      console.error('Failed to save dividend history entry:', error);
      res.status(500).json({ error: 'Gagal menyimpan catatan pembagian dividen.' });
    }
  });

  app.delete('/api/dividends/history/:id', async (req, res) => {
    try {
      const targetId = req.params.id;
      const existing = await readDividendHistory();
      const filtered = existing.filter((item) => item.id !== targetId);
      await writeDividendHistory(filtered);
      res.json({ deleted: targetId, remaining: filtered.length });
    } catch (error) {
      console.error('Failed to delete dividend history entry:', error);
      res.status(500).json({ error: 'Gagal menghapus catatan pembagian dividen.' });
    }
  });

  app.get('/api/termsheet', async (_req, res) => {
    try {
      const ts = await readTermSheet();
      res.json(ts);
    } catch (error) {
      console.error('Failed to read term sheet:', error);
      res.status(500).json({ error: 'Gagal memuat dokumen Term Sheet.' });
    }
  });

  app.put('/api/termsheet', async (req, res) => {
    try {
      const current = await readTermSheet();
      const body = (req.body ?? {}) as Partial<TermSheetData>;
      const validStatuses = ['Draft', 'Under Review', 'Agreed', 'Final'] as const;
      const status = validStatuses.includes(body.status as (typeof validStatuses)[number])
        ? (body.status as TermSheetData['status'])
        : current.status;

      const next: TermSheetData = {
        documentNumber: sanitizeString(body.documentNumber, current.documentNumber, 80),
        documentDate: sanitizeString(body.documentDate, current.documentDate, 40),
        status,
        machineDiscountPercent: sanitizeFiniteNumber(
          body.machineDiscountPercent,
          current.machineDiscountPercent,
          0
        ),
        capitalItems: Array.isArray(body.capitalItems)
          ? body.capitalItems.map((c, idx) => ({
              id: sanitizeString(c.id, `cap_${idx}`, 40),
              label: sanitizeString(c.label, 'Komponen Modal', 200),
              scope: sanitizeString(c.scope, '-', 300),
              amount: sanitizeFiniteNumber(c.amount, 0, 0),
              bindingType: 'Non-Binding (Indikatif)',
            }))
          : current.capitalItems,
        tranches: Array.isArray(body.tranches)
          ? body.tranches.map((t, idx) => ({
              id: sanitizeString(t.id, `tr_${idx}`, 40),
              trancheName: sanitizeString(t.trancheName, `Tahap ${idx + 1}`, 180),
              milestoneTrigger: sanitizeString(t.milestoneTrigger, '-', 260),
              allocationPercent: sanitizeFiniteNumber(t.allocationPercent, 0, 0),
              targetTimeline: sanitizeString(t.targetTimeline, '-', 120),
            }))
          : current.tranches,
        stages: Array.isArray(body.stages)
          ? body.stages.map((s, idx) => ({
              step: Math.max(1, Math.round(sanitizeFiniteNumber(s.step, idx + 1, 1))),
              title: sanitizeString(s.title, `Tahap ${idx + 1}`, 180),
              description: sanitizeString(s.description, '-', 300),
              completed: Boolean(s.completed),
            }))
          : current.stages,
        approvals: Array.isArray(body.approvals)
          ? body.approvals.map((a, idx) => {
              const fallback = current.approvals[idx] ?? DEFAULT_TERM_SHEET_DATA.approvals[0];
              const validApprovalStates = [
                'Menunggu Tinjauan',
                'Disetujui Secara Prinsip',
                'Ditandatangani',
              ] as const;
              const approvalStatus = validApprovalStates.includes(
                a.approvalStatus as (typeof validApprovalStates)[number]
              )
                ? a.approvalStatus
                : fallback.approvalStatus;
              return {
                partyId: fallback.partyId,
                partyTitle: fallback.partyTitle,
                sharePercent: fallback.sharePercent, // Permanent SPV ownership
                approvalStatus,
                signatoryName:
                  typeof a.signatoryName === 'string'
                    ? a.signatoryName.trim().slice(0, 140)
                    : fallback.signatoryName,
                signatoryTitle:
                  typeof a.signatoryTitle === 'string'
                    ? a.signatoryTitle.trim().slice(0, 140)
                    : fallback.signatoryTitle,
                entityName:
                  typeof a.entityName === 'string'
                    ? a.entityName.trim().slice(0, 160)
                    : fallback.entityName,
                signedDate:
                  typeof a.signedDate === 'string'
                    ? a.signedDate.trim().slice(0, 40)
                    : fallback.signedDate,
                remarks:
                  typeof a.remarks === 'string'
                    ? a.remarks.trim().slice(0, 300)
                    : fallback.remarks,
              };
            })
          : current.approvals,
        updatedAt: new Date().toISOString(),
      };

      await writeTermSheet(next);
      res.json(next);
    } catch (error) {
      console.error('Failed to save term sheet:', error);
      res.status(500).json({ error: 'Gagal menyimpan pembaruan Term Sheet.' });
    }
  });

  app.post('/api/termsheet/reset', async (_req, res) => {
    try {
      const resetCopy: TermSheetData = {
        ...DEFAULT_TERM_SHEET_DATA,
        updatedAt: new Date().toISOString(),
      };
      await writeTermSheet(resetCopy);
      res.json(resetCopy);
    } catch (error) {
      console.error('Failed to reset term sheet:', error);
      res.status(500).json({ error: 'Gagal mereset dokumen Term Sheet.' });
    }
  });

  app.get('/api/sha', async (_req, res) => {
    try {
      const sha = await readSha();
      res.json(sha);
    } catch (error) {
      console.error('Failed to read SHA document:', error);
      res.status(500).json({ error: 'Gagal memuat dokumen Shareholders Agreement.' });
    }
  });

  app.put('/api/sha', async (req, res) => {
    try {
      const current = await readSha();
      const body = (req.body ?? {}) as Partial<ShaData>;
      const validStatuses = ['Draft', 'Review', 'Agreed', 'Final'] as const;
      const status = validStatuses.includes(body.status as (typeof validStatuses)[number])
        ? (body.status as ShaData['status'])
        : current.status;

      const validFlags = [
        'Selaras Term Sheet',
        'Perlu Negosiasi',
        'Perlu Pemeriksaan Hukum',
        'Perlu Negosiasi & Pemeriksaan Hukum',
      ] as const;

      const next: ShaData = {
        documentNumber: sanitizeString(body.documentNumber, current.documentNumber, 80),
        documentDate: sanitizeString(body.documentDate, current.documentDate, 40),
        spvName: sanitizeString(body.spvName, current.spvName, 180),
        status,
        parties: Array.isArray(body.parties)
          ? body.parties.map((p, idx) => {
              const fallback = current.parties[idx] ?? DEFAULT_SHA_DATA.parties[0];
              const validPartyStatuses = [
                'Menunggu Tinjauan',
                'Dalam Negosiasi',
                'Disetujui Secara Prinsip',
                'Ditandatangani',
              ] as const;
              const approvalStatus = validPartyStatuses.includes(
                p.approvalStatus as (typeof validPartyStatuses)[number]
              )
                ? p.approvalStatus
                : fallback.approvalStatus;
              return {
                partyId: fallback.partyId,
                partyLabel: fallback.partyLabel,
                sharePercent: fallback.sharePercent, // Permanent SPV ownership 62% / 30% / 8%
                entityName:
                  typeof p.entityName === 'string'
                    ? p.entityName.trim().slice(0, 180)
                    : fallback.entityName,
                legalBasisOrRegNumber:
                  typeof p.legalBasisOrRegNumber === 'string'
                    ? p.legalBasisOrRegNumber.trim().slice(0, 180)
                    : fallback.legalBasisOrRegNumber,
                domicileAddress:
                  typeof p.domicileAddress === 'string'
                    ? p.domicileAddress.trim().slice(0, 220)
                    : fallback.domicileAddress,
                signatoryName:
                  typeof p.signatoryName === 'string'
                    ? p.signatoryName.trim().slice(0, 140)
                    : fallback.signatoryName,
                signatoryTitle:
                  typeof p.signatoryTitle === 'string'
                    ? p.signatoryTitle.trim().slice(0, 140)
                    : fallback.signatoryTitle,
                approvalStatus,
                signedDate:
                  typeof p.signedDate === 'string'
                    ? p.signedDate.trim().slice(0, 40)
                    : fallback.signedDate,
                remarks:
                  typeof p.remarks === 'string'
                    ? p.remarks.trim().slice(0, 350)
                    : fallback.remarks,
              };
            })
          : current.parties,
        clauses: Array.isArray(body.clauses)
          ? body.clauses.map((c, idx) => {
              const fallback = current.clauses[idx] ?? DEFAULT_SHA_DATA.clauses[0];
              const reviewFlag = validFlags.includes(c.reviewFlag as (typeof validFlags)[number])
                ? c.reviewFlag
                : fallback.reviewFlag;
              return {
                articleNumber: fallback.articleNumber,
                title: sanitizeString(c.title, fallback.title, 180),
                reviewFlag,
                legalReviewNote: sanitizeString(c.legalReviewNote, fallback.legalReviewNote, 600),
                consistencyRef: sanitizeString(c.consistencyRef, fallback.consistencyRef, 160),
                paragraphs: Array.isArray(c.paragraphs)
                  ? c.paragraphs.map((para) => sanitizeString(para, '-', 1200))
                  : fallback.paragraphs,
              };
            })
          : current.clauses,
        updatedAt: new Date().toISOString(),
      };

      await writeSha(next);
      res.json(next);
    } catch (error) {
      console.error('Failed to save SHA document:', error);
      res.status(500).json({ error: 'Gagal menyimpan rancangan Shareholders Agreement.' });
    }
  });

  app.post('/api/sha/reset', async (_req, res) => {
    try {
      const resetCopy: ShaData = {
        ...DEFAULT_SHA_DATA,
        updatedAt: new Date().toISOString(),
      };
      await writeSha(resetCopy);
      res.json(resetCopy);
    } catch (error) {
      console.error('Failed to reset SHA document:', error);
      res.status(500).json({ error: 'Gagal mereset rancangan Shareholders Agreement.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`FORESYNDO WTE 300 TPD Portal server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
