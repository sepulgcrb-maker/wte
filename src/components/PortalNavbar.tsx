import { useState } from 'react';
import { CalendarRange, ExternalLink, FileCheck2, FileDown, Menu, PieChart, Presentation, Printer, Scale, Settings, ShieldCheck, X } from 'lucide-react';
import type { CompanyProfile, PortalView } from '../types/project';

interface PortalNavbarProps {
  company: CompanyProfile;
  activeView: PortalView;
  onChangeView: (view: PortalView) => void;
  onNavigateSection: (sectionId: string) => void;
  onDownloadProposalPdf: () => void;
  onRequestPartnership: () => void;
  onPrintProposal: () => void;
}

export const PORTAL_SECTIONS = [
  { id: 'home', label: 'Home' },
  { id: 'tentang-proyek', label: 'Tentang Proyek' },
  { id: 'teknologi-wte', label: 'Teknologi WTE' },
  { id: 'kapasitas-produksi', label: 'Kapasitas dan Produksi' },
  { id: 'investasi', label: 'Investasi' },
  { id: 'financial-dashboard', label: 'Financial Dashboard' },
  { id: 'skema-kerjasama', label: 'Skema Kerja Sama' },
  { id: 'roadmap', label: 'Roadmap' },
  { id: 'environmental-impact', label: 'Environmental Impact' },
  { id: 'contact', label: 'Contact' },
];

export function PortalNavbar({
  company,
  activeView,
  onChangeView,
  onNavigateSection,
  onDownloadProposalPdf,
  onRequestPartnership,
  onPrintProposal,
}: PortalNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSectionClick = (id: string) => {
    setMobileMenuOpen(false);
    if (activeView !== 'portal') {
      onChangeView('portal');
      setTimeout(() => onNavigateSection(id), 60);
    } else {
      onNavigateSection(id);
    }
  };

  return (
    <>
      <header className="no-print sticky top-0 z-40 bg-[#0B192C]/95 backdrop-blur-md border-b border-white/10 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleSectionClick('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-md py-1"
          >
            {company.logoImageUrl ? (
              <img
                src={company.logoImageUrl}
                alt={company.logoText}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-md object-contain bg-white p-0.5 border border-white/25"
              />
            ) : (
              <span className="inline-flex h-7 w-7 items-center justify-center rounded bg-emerald-600 text-xs font-bold tracking-tight text-white">
                FW
              </span>
            )}
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              {company.logoText}
            </span>
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-300">
            <button
              type="button"
              onClick={() => handleSectionClick('tentang-proyek')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
            >
              Proyek
            </button>
            <button
              type="button"
              onClick={() => handleSectionClick('teknologi-wte')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
            >
              Teknologi
            </button>
            <button
              type="button"
              onClick={() => handleSectionClick('financial-dashboard')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
            >
              Finansial
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onChangeView(activeView === 'shareholders' ? 'portal' : 'shareholders');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer ${
                activeView === 'shareholders' ? 'text-emerald-400 font-semibold' : 'hover:text-white'
              }`}
            >
              Saham &amp; Dividen
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onChangeView(activeView === 'investor' ? 'portal' : 'investor');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer ${
                activeView === 'investor' ? 'text-emerald-400 font-semibold' : 'hover:text-white'
              }`}
            >
              Investor Deck
            </button>
            <a
              href="https://foresyndoglobalindonesia.my.id"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
            >
              COMPANY PROFILE
              <ExternalLink className="h-3.5 w-3.5 opacity-80" />
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onRequestPartnership();
              }}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              Request Partnership
            </button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center h-10 w-10 rounded-lg border border-white/15 text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-white/10 bg-[#06101E] px-4 py-4 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {PORTAL_SECTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSectionClick(item.id)}
                  className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="pt-3 border-t border-white/10 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onDownloadProposalPdf();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <FileDown className="h-4 w-4" />
                Download Proposal PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onChangeView('shareholders');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <PieChart className="h-4 w-4" />
                Shareholders &amp; Dividend
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onChangeView('termsheet');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <FileCheck2 className="h-4 w-4" />
                Term Sheet SPV
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onChangeView('sha');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <Scale className="h-4 w-4" />
                Draft SHA SPV
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onChangeView('investor');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <Presentation className="h-4 w-4" />
                Investor Presentation
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onChangeView('legal');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 text-emerald-300 hover:bg-white/20 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
                Corporate Legal &amp; Due Diligence
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onChangeView('milestone');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 text-[#D4AF37] hover:bg-white/20 cursor-pointer"
              >
                <CalendarRange className="h-4 w-4" />
                Project Milestone
              </button>
              <a
                href="https://foresyndoglobalindonesia.my.id"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 text-emerald-300 hover:bg-white/20 cursor-pointer"
              >
                <ExternalLink className="h-4 w-4" />
                COMPANY PROFILE
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onChangeView('admin');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <Settings className="h-4 w-4" />
                Admin Panel
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onRequestPartnership();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
              >
                Request Partnership
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Secondary Workspace Index & Executive Toolbar (non-sticky so mobile sticky cap < 15%) */}
      <div className="no-print bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-1 sm:pb-0">
            {PORTAL_SECTIONS.map((sec, idx) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => handleSectionClick(sec.id)}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-navy-900 hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {idx + 1}. {sec.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={onDownloadProposalPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5 text-emerald-600" />
              Download Proposal PDF
            </button>
            <button
              type="button"
              onClick={() => onChangeView(activeView === 'shareholders' ? 'portal' : 'shareholders')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'shareholders'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
              }`}
            >
              <PieChart className="h-3.5 w-3.5" />
              {activeView === 'shareholders' ? 'Kembali ke Portal' : 'Shareholders & Dividend'}
            </button>
            <button
              type="button"
              onClick={() => onChangeView(activeView === 'termsheet' ? 'portal' : 'termsheet')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'termsheet'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
              }`}
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              {activeView === 'termsheet' ? 'Kembali ke Portal' : 'Term Sheet'}
            </button>
            <button
              type="button"
              onClick={() => onChangeView(activeView === 'sha' ? 'portal' : 'sha')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'sha'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              {activeView === 'sha' ? 'Kembali ke Portal' : 'Shareholders Agreement'}
            </button>
            <button
              type="button"
              onClick={() => onChangeView(activeView === 'investor' ? 'portal' : 'investor')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'investor'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
              }`}
            >
              <Presentation className="h-3.5 w-3.5" />
              {activeView === 'investor' ? 'Kembali ke Portal' : 'Investor Presentation'}
            </button>
            <button
              type="button"
              onClick={() => onChangeView(activeView === 'legal' ? 'portal' : 'legal')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'legal'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
              }`}
            >
              <ShieldCheck className={`h-3.5 w-3.5 ${activeView === 'legal' ? 'text-white' : 'text-emerald-600'}`} />
              {activeView === 'legal' ? 'Kembali ke Portal' : 'Corporate Legal'}
            </button>
            <button
              type="button"
              onClick={() => onChangeView(activeView === 'milestone' ? 'portal' : 'milestone')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'milestone'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
              }`}
            >
              <CalendarRange className={`h-3.5 w-3.5 ${activeView === 'milestone' ? 'text-white' : 'text-[#C59B27]'}`} />
              {activeView === 'milestone' ? 'Kembali ke Portal' : 'Project Milestone'}
            </button>
            <button
              type="button"
              onClick={onPrintProposal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-slate-600" />
              Print Proposal
            </button>
            <a
              href="https://foresyndoglobalindonesia.my.id"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5 text-emerald-600" />
              COMPANY PROFILE
            </a>
            <button
              type="button"
              onClick={() => onChangeView(activeView === 'admin' ? 'portal' : 'admin')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'admin'
                  ? 'border-navy-900 bg-navy-900 text-white'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              {activeView === 'admin' ? 'Tutup Admin' : 'Admin Panel'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
