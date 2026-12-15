import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  Inbox,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type { PartnershipRequest, ProjectConfig } from '../types/project';
import {
  computeProjectFinancials,
  formatIDRMiliar,
  formatNumberID,
  formatPercent,
} from '../utils/financialEngine';

interface AdminPanelViewProps {
  config: ProjectConfig;
  onConfigSaved: (next: ProjectConfig) => void;
  onBackToPortal: () => void;
}

type AdminTab = 'operations' | 'pricing' | 'capex' | 'opex' | 'company' | 'partnerships';

export function AdminPanelView({
  config,
  onConfigSaved,
  onBackToPortal,
}: AdminPanelViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('operations');
  const [draft, setDraft] = useState<ProjectConfig>(config);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [partnerships, setPartnerships] = useState<PartnershipRequest[]>([]);
  const [loadingPartnerships, setLoadingPartnerships] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const loadPartnerships = async () => {
    setLoadingPartnerships(true);
    try {
      const res = await fetch('/api/partnerships');
      if (res.ok) {
        const list = (await res.json()) as PartnershipRequest[];
        setPartnerships(list);
      }
    } catch {
      // ignore fetch error on mount
    } finally {
      setLoadingPartnerships(false);
    }
  };

  useEffect(() => {
    loadPartnerships();
  }, []);

  const previewFinancials = useMemo(() => computeProjectFinancials(draft), [draft]);

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan konfigurasi ke database.');
      }
      onConfigSaved(data as ProjectConfig);
      setDraft(data as ProjectConfig);
      setStatusMsg({
        type: 'ok',
        text: 'Perubahan tersimpan ke database server dan seluruh dashboard telah diperbarui otomatis.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    setResetting(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/config/reset', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mereset konfigurasi.');
      }
      onConfigSaved(data as ProjectConfig);
      setDraft(data as ProjectConfig);
      setStatusMsg({
        type: 'ok',
        text: 'Seluruh parameter telah dikembalikan ke data dasar default WTE 300 TPD.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mereset data.',
      });
    } finally {
      setResetting(false);
    }
  };

  const handleDeletePartnership = async (id: string) => {
    try {
      const res = await fetch(`/api/partnerships/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setPartnerships((prev) => prev.filter((p) => p.id !== id));
      }
    } catch {
      // ignore
    }
  };

  const handleLogoFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 300 * 1024) {
      setStatusMsg({ type: 'err', text: 'Ukuran file logo maksimal 300 KB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({
          ...prev,
          company: { ...prev.company, logoImageUrl: reader.result as string },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="bg-slate-50 min-h-screen py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header Bar */}
        <div className="p-6 rounded-2xl bg-[#0B192C] text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBackToPortal}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:text-white mb-2 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Portal Utama
            </button>
            <div className="flex items-center gap-2.5">
              <Database className="h-5 w-5 text-emerald-400" />
              <h1 className="font-display text-2xl font-bold text-white">
                Admin Panel &amp; Manajemen Parameter Proyek
              </h1>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Terakhir diperbarui di database:{' '}
              {new Date(draft.updatedAt).toLocaleString('id-ID')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleResetDefault}
              disabled={resetting || saving}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {resetting ? 'Mereset...' : 'Reset Data Default'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || resetting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan ke Database'}
            </button>
          </div>
        </div>

        {/* Live Recalculated Preview Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <PreviewKpi label="Total Investment" value={formatIDRMiliar(previewFinancials.totalInvestment)} />
          <PreviewKpi label="Annual Revenue" value={formatIDRMiliar(previewFinancials.totalRevenue)} />
          <PreviewKpi label="Annual OPEX" value={formatIDRMiliar(previewFinancials.totalOpex)} />
          <PreviewKpi label="IRR 20 Tahun" value={formatPercent(previewFinancials.irrPercent)} />
          <PreviewKpi
            label="Simple Payback"
            value={`${formatNumberID(previewFinancials.simplePaybackYears, 2)} Thn`}
          />
        </div>

        {statusMsg && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center gap-2.5 ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-xl">
          {(
            [
              { id: 'operations', label: 'Kapasitas & Asumsi Keuangan' },
              { id: 'pricing', label: 'Tarif Pemda & Harga Produk' },
              { id: 'capex', label: 'CAPEX' },
              { id: 'opex', label: 'OPEX' },
              { id: 'company', label: 'Profil, Logo & Kontak' },
              { id: 'partnerships', label: `Pengajuan Kemitraan (${partnerships.length})` },
            ] as { id: AdminTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-navy-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Panels */}
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200">
          {activeTab === 'operations' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Parameter Kapasitas &amp; Asumsi Keuangan
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Perubahan kapasitas atau hari operasi akan menskalakan volume tahunan dan produksi
                  secara proporsional.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <NumberField
                  label="Kapasitas Sampah (ton/hari)"
                  value={draft.operations.capacityTpd}
                  onChange={(v) =>
                    setDraft({ ...draft, operations: { ...draft.operations, capacityTpd: v } })
                  }
                />
                <NumberField
                  label="Hari Operasi (hari/tahun)"
                  value={draft.operations.operatingDays}
                  onChange={(v) =>
                    setDraft({ ...draft, operations: { ...draft.operations, operatingDays: v } })
                  }
                />
                <NumberField
                  label="Jam Operasi (jam/hari)"
                  value={draft.operations.operatingHoursPerDay}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      operations: { ...draft.operations, operatingHoursPerDay: v },
                    })
                  }
                />
                <NumberField
                  label="Proyeksi Tahun (Tahun)"
                  value={draft.operations.projectionYears}
                  onChange={(v) =>
                    setDraft({ ...draft, operations: { ...draft.operations, projectionYears: v } })
                  }
                />
                <NumberField
                  label="Contingency Rate (contoh: 0.1 = 10%)"
                  step={0.01}
                  value={draft.operations.contingencyRate}
                  onChange={(v) =>
                    setDraft({ ...draft, operations: { ...draft.operations, contingencyRate: v } })
                  }
                />
                <NumberField
                  label="Modal Kerja (Bulan OPEX)"
                  value={draft.operations.workingCapitalMonths}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      operations: { ...draft.operations, workingCapitalMonths: v },
                    })
                  }
                />
                <NumberField
                  label="Tahun 1 Faktor Operasi (contoh: 0.7 = 70%)"
                  step={0.05}
                  value={draft.cashflowRules.year1RevenueFactor}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      cashflowRules: { ...draft.cashflowRules, year1RevenueFactor: v },
                    })
                  }
                />
                <NumberField
                  label="Tahun 1 Faktor OPEX (contoh: 0.9 = 90%)"
                  step={0.05}
                  value={draft.cashflowRules.year1OpexFactor}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      cashflowRules: { ...draft.cashflowRules, year1OpexFactor: v },
                    })
                  }
                />
              </div>
            </div>
          )}

          {activeTab === 'pricing' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Tarif Layanan Pemda &amp; Harga Jual Produk
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Jasa angkut Pemda dan Tipping fee tetap dipisahkan sebagai dua pos pendapatan.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <NumberField
                  label="Jasa Angkut Pemda (Rp/ton)"
                  value={draft.pricing.pemdaTransportFeePerTon}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      pricing: { ...draft.pricing, pemdaTransportFeePerTon: v },
                    })
                  }
                />
                <NumberField
                  label="Tipping Fee Pengolahan (Rp/ton)"
                  value={draft.pricing.tippingFeePerTon}
                  onChange={(v) =>
                    setDraft({ ...draft, pricing: { ...draft.pricing, tippingFeePerTon: v } })
                  }
                />
                <NumberField
                  label="Harga Jual CBG (Rp/ton)"
                  value={draft.pricing.cbgPricePerTon}
                  onChange={(v) =>
                    setDraft({ ...draft, pricing: { ...draft.pricing, cbgPricePerTon: v } })
                  }
                />
                <NumberField
                  label="Harga Jual RDF (Rp/ton)"
                  value={draft.pricing.rdfPricePerTon}
                  onChange={(v) =>
                    setDraft({ ...draft, pricing: { ...draft.pricing, rdfPricePerTon: v } })
                  }
                />
                <NumberField
                  label="Harga Jual LDPE (Rp/ton)"
                  value={draft.pricing.ldpePricePerTon}
                  onChange={(v) =>
                    setDraft({ ...draft, pricing: { ...draft.pricing, ldpePricePerTon: v } })
                  }
                />
                <NumberField
                  label="Harga Jual PVC (Rp/ton)"
                  value={draft.pricing.pvcPricePerTon}
                  onChange={(v) =>
                    setDraft({ ...draft, pricing: { ...draft.pricing, pvcPricePerTon: v } })
                  }
                />
                <NumberField
                  label="Harga Jual Ferrous (Rp/ton)"
                  value={draft.pricing.ferrousPricePerTon}
                  onChange={(v) =>
                    setDraft({ ...draft, pricing: { ...draft.pricing, ferrousPricePerTon: v } })
                  }
                />
                <NumberField
                  label="Harga Jual Non-Ferrous (Rp/ton)"
                  value={draft.pricing.nonFerrousPricePerTon}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      pricing: { ...draft.pricing, nonFerrousPricePerTon: v },
                    })
                  }
                />
              </div>
            </div>
          )}

          {activeTab === 'capex' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Komponen Capital Expenditure (CAPEX)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Contingency 10% dan Total Investasi akan terhitung otomatis dari subtotal CAPEX.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <NumberField
                  label="Mesin OGB setelah diskon 5% (Rp)"
                  value={draft.capex.ogbMachineryAfterDiscount}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      capex: { ...draft.capex, ogbMachineryAfterDiscount: v },
                    })
                  }
                />
                <NumberField
                  label="Konstruksi Sipil (Rp)"
                  value={draft.capex.civilConstruction}
                  onChange={(v) =>
                    setDraft({ ...draft, capex: { ...draft.capex, civilConstruction: v } })
                  }
                />
                <NumberField
                  label="Armada 40 Unit Compactor Truck (Rp)"
                  value={draft.capex.fleet40Units}
                  onChange={(v) =>
                    setDraft({ ...draft, capex: { ...draft.capex, fleet40Units: v } })
                  }
                />
                <NumberField
                  label="Engineering & Perizinan (Rp)"
                  value={draft.capex.engineeringAndPermitting}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      capex: { ...draft.capex, engineeringAndPermitting: v },
                    })
                  }
                />
              </div>
            </div>
          )}

          {activeTab === 'opex' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Komponen Biaya Operasional Tahunan (OPEX)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Perubahan OPEX otomatis memperbarui Modal Kerja 12 bulan, Operating Surplus, IRR, dan NPV.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <NumberField
                  label="Listrik Lini Utama (Rp/thn)"
                  value={draft.opex.mainLineElectricity}
                  onChange={(v) =>
                    setDraft({ ...draft, opex: { ...draft.opex, mainLineElectricity: v } })
                  }
                />
                <NumberField
                  label="Listrik AD (Rp/thn)"
                  value={draft.opex.adElectricity}
                  onChange={(v) =>
                    setDraft({ ...draft, opex: { ...draft.opex, adElectricity: v } })
                  }
                />
                <NumberField
                  label="Tenaga Kerja Pabrik (Rp/thn)"
                  value={draft.opex.plantLabor}
                  onChange={(v) => setDraft({ ...draft, opex: { ...draft.opex, plantLabor: v } })}
                />
                <NumberField
                  label="Maintenance Pabrik (Rp/thn)"
                  value={draft.opex.plantMaintenance}
                  onChange={(v) =>
                    setDraft({ ...draft, opex: { ...draft.opex, plantMaintenance: v } })
                  }
                />
                <NumberField
                  label="Bahan Habis Pakai, Admin & Asuransi (Rp/thn)"
                  value={draft.opex.consumablesAdminInsurance}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      opex: { ...draft.opex, consumablesAdminInsurance: v },
                    })
                  }
                />
                <NumberField
                  label="Operator / Pengemudi Truk (Rp/thn)"
                  value={draft.opex.truckDrivers}
                  onChange={(v) => setDraft({ ...draft, opex: { ...draft.opex, truckDrivers: v } })}
                />
                <NumberField
                  label="BBM Armada (Rp/thn)"
                  value={draft.opex.fleetFuel}
                  onChange={(v) => setDraft({ ...draft, opex: { ...draft.opex, fleetFuel: v } })}
                />
                <NumberField
                  label="Maintenance Armada (Rp/thn)"
                  value={draft.opex.fleetMaintenance}
                  onChange={(v) =>
                    setDraft({ ...draft, opex: { ...draft.opex, fleetMaintenance: v } })
                  }
                />
                <NumberField
                  label="Administrasi & Dukungan Armada (Rp/thn)"
                  value={draft.opex.fleetAdminSupport}
                  onChange={(v) =>
                    setDraft({ ...draft, opex: { ...draft.opex, fleetAdminSupport: v } })
                  }
                />
              </div>
            </div>
          )}

          {activeTab === 'company' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Identitas Perusahaan, Logo &amp; Informasi Kontak
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Seluruh header, footer, dokumen PDF, dan informasi kontak akan mengikuti data ini.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <TextField
                  label="Nama Perusahaan"
                  value={draft.company.companyName}
                  onChange={(v) =>
                    setDraft({ ...draft, company: { ...draft.company, companyName: v } })
                  }
                />
                <TextField
                  label="Nama Proyek"
                  value={draft.company.projectName}
                  onChange={(v) =>
                    setDraft({ ...draft, company: { ...draft.company, projectName: v } })
                  }
                />
                <TextField
                  label="Teks Logo Brand (Header)"
                  value={draft.company.logoText}
                  onChange={(v) =>
                    setDraft({ ...draft, company: { ...draft.company, logoText: v } })
                  }
                />
                <TextField
                  label="Kantor Pusat / Lokasi"
                  value={draft.company.headquarters}
                  onChange={(v) =>
                    setDraft({ ...draft, company: { ...draft.company, headquarters: v } })
                  }
                />
                <TextField
                  label="Email Resmi"
                  value={draft.company.email}
                  onChange={(v) => setDraft({ ...draft, company: { ...draft.company, email: v } })}
                />
                <TextField
                  label="Nomor Telepon"
                  value={draft.company.phone}
                  onChange={(v) => setDraft({ ...draft, company: { ...draft.company, phone: v } })}
                />
                <TextField
                  label="Perwakilan / Divisi"
                  value={draft.company.representativeName}
                  onChange={(v) =>
                    setDraft({ ...draft, company: { ...draft.company, representativeName: v } })
                  }
                />
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Unggah Logo Perusahaan (Maks 300 KB)
                  </span>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-navy-900 cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      Pilih File Gambar
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoFileUpload}
                        className="hidden"
                      />
                    </label>
                    {draft.company.logoImageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({ ...draft, company: { ...draft.company, logoImageUrl: '' } })
                        }
                        className="text-xs text-red-600 hover:underline cursor-pointer"
                      >
                        Hapus Logo
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'partnerships' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-navy-900">
                    Kotak Masuk Pengajuan Kemitraan
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Daftar formulir yang dikirim melalui halaman Contact / Request Partnership.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadPartnerships}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingPartnerships ? 'animate-spin' : ''}`} />
                  Muat Ulang
                </button>
              </div>

              {partnerships.length === 0 ? (
                <div className="p-10 text-center rounded-xl border border-dashed border-slate-300 bg-slate-50">
                  <Inbox className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">
                    Belum ada pengajuan kemitraan masuk
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Pengajuan yang dikirim dari formulir Request Partnership akan muncul di sini.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {partnerships.map((p) => (
                    <div key={p.id} className="p-4 bg-white flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs text-emerald-700 font-semibold">
                          {p.id} · {p.stakeholderType} · {new Date(p.createdAt).toLocaleString('id-ID')}
                        </p>
                        <h3 className="font-display font-bold text-navy-900 text-base">
                          {p.organizationName}
                        </h3>
                        <p className="text-xs text-slate-600">
                          Kontak: <strong>{p.contactPerson}</strong> ({p.roleTitle}) · {p.email} ·{' '}
                          {p.phone}
                        </p>
                        <p className="text-xs text-slate-500">Fokus: {p.interestFocus}</p>
                        <p className="text-sm text-slate-700 pt-1">{p.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePartnership(p.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PreviewKpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-4 rounded-xl bg-white border border-slate-200">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="font-display text-base sm:text-lg font-bold text-navy-900 tabular-nums mt-0.5">
        {value}
      </p>
    </div>
  );
}

function NumberField({
  label,
  value,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  step?: number;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</span>
      <input
        type="number"
        step={step}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed) && parsed >= 0) {
            onChange(parsed);
          }
        }}
        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />
    </label>
  );
}

function TextField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />
    </label>
  );
}
