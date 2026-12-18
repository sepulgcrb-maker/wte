import { useEffect, useMemo, useRef, useState } from 'react';
import { AdminPanelView } from './components/AdminPanelView';
import { CooperationImpactRoadmapContact } from './components/CooperationImpactRoadmapContact';
import { CorporateLegalView } from './components/CorporateLegalView';
import { HeroAndOverview } from './components/HeroAndOverview';
import { InvestmentAndFinancialDashboard } from './components/InvestmentAndFinancialDashboard';
import { InvestorPresentationView } from './components/InvestorPresentationView';
import { PORTAL_SECTIONS, PortalNavbar } from './components/PortalNavbar';
import { ProjectMilestoneView } from './components/ProjectMilestoneView';
import { ShaView } from './components/ShaView';
import { ShareholdersDividendView } from './components/ShareholdersDividendView';
import { TechnologyAndProduction } from './components/TechnologyAndProduction';
import { TermSheetView } from './components/TermSheetView';
import { DEFAULT_PROJECT_CONFIG } from './data/defaultProjectData';
import type { PortalView, ProjectConfig } from './types/project';
import { exportProposalPDF } from './utils/exporters';
import { computeProjectFinancials } from './utils/financialEngine';

function getOrCreateVisitSessionId(): string {
  try {
    const key = 'foresyndo_visit_session_id';
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const next =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 12)
        : Math.random().toString(36).slice(2, 12);
    window.sessionStorage.setItem(key, next);
    return next;
  } catch {
    return 'session-anon';
  }
}

export default function App() {
  const [config, setConfig] = useState<ProjectConfig>(DEFAULT_PROJECT_CONFIG);
  const [activeView, setActiveView] = useState<PortalView>('portal');
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [legalToken, setLegalToken] = useState<string | null>(null);
  const hasTrackedInitialVisitRef = useRef(false);

  useEffect(() => {
    let active = true;
    fetch('/api/config')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Config unavailable'))))
      .then((data: ProjectConfig) => {
        if (active && data && data.operations && data.pricing) {
          setConfig(data);
        }
      })
      .catch(() => {
        // Keep authoritative DEFAULT_PROJECT_CONFIG if server is unreachable
      })
      .finally(() => {
        if (active) setLoadingConfig(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const sessionId = getOrCreateVisitSessionId();
    const eventType = hasTrackedInitialVisitRef.current ? 'VIEW_CHANGE' : 'SITE_VISIT';
    hasTrackedInitialVisitRef.current = true;
    const authTok = adminToken ?? legalToken;

    fetch('/api/site-access/track', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authTok ? { Authorization: `Bearer ${authTok}` } : {}),
      },
      body: JSON.stringify({
        eventType,
        portalView: activeView,
        sessionId,
        screenWidth: typeof window !== 'undefined' ? window.innerWidth : undefined,
        referrer: typeof document !== 'undefined' ? document.referrer : '',
      }),
    }).catch(() => {
      // Non-blocking site visit telemetry
    });
  }, [activeView]);

  const financials = useMemo(() => computeProjectFinancials(config), [config]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (sectionId === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleRequestPartnership = () => {
    if (activeView !== 'portal') {
      setActiveView('portal');
      setTimeout(() => scrollToSection('contact'), 80);
    } else {
      scrollToSection('contact');
    }
  };

  const handleDownloadProposalPdf = () => {
    exportProposalPDF(config, financials, activeView === 'investor' ? 'investor' : 'proposal');
  };

  const handlePrintProposal = () => {
    window.print();
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <PortalNavbar
        company={config.company}
        activeView={activeView}
        onChangeView={(view) => {
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateSection={scrollToSection}
        onDownloadProposalPdf={handleDownloadProposalPdf}
        onRequestPartnership={handleRequestPartnership}
        onPrintProposal={handlePrintProposal}
      />

      <main className="flex-1">
        {loadingConfig && (
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-2 text-center text-xs text-slate-500">
            Menyelaraskan parameter proyek dari database portal...
          </div>
        )}

        {activeView === 'portal' && (
          <>
            <HeroAndOverview
              config={config}
              financials={financials}
              onOpenInvestorDeck={() => {
                setActiveView('investor');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onDownloadProposalPdf={handleDownloadProposalPdf}
              onRequestPartnership={handleRequestPartnership}
            />
            <TechnologyAndProduction config={config} financials={financials} />
            <InvestmentAndFinancialDashboard config={config} baseFinancials={financials} />
            <CooperationImpactRoadmapContact config={config} />
          </>
        )}

        {activeView === 'investor' && (
          <InvestorPresentationView
            config={config}
            financials={financials}
            onBackToPortal={() => {
              setActiveView('portal');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onRequestPartnership={handleRequestPartnership}
          />
        )}

        {activeView === 'shareholders' && (
          <ShareholdersDividendView
            config={config}
            financials={financials}
            onBackToPortal={() => {
              setActiveView('portal');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'termsheet' && (
          <TermSheetView
            config={config}
            onBackToPortal={() => {
              setActiveView('portal');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'sha' && (
          <ShaView
            config={config}
            onBackToPortal={() => {
              setActiveView('portal');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'legal' && (
          <CorporateLegalView
            config={config}
            adminToken={adminToken}
            legalToken={legalToken}
            onLegalTokenChange={setLegalToken}
            onBackToPortal={() => {
              setActiveView('portal');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'milestone' && (
          <ProjectMilestoneView
            config={config}
            adminToken={adminToken}
            legalToken={legalToken}
            onLegalTokenChange={setLegalToken}
            onBackToPortal={() => {
              setActiveView('portal');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'admin' && (
          <AdminPanelView
            config={config}
            adminToken={adminToken}
            onAdminTokenChange={setAdminToken}
            onConfigSaved={(updated) => setConfig(updated)}
            onBackToPortal={() => {
              setActiveView('portal');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </main>

      {/* Quiet Corporate Footer */}
      <footer className="bg-[#06101E] text-slate-300 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid md:grid-cols-12 gap-8 pb-10 border-b border-white/10">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-3">
                {config.company.logoImageUrl && (
                  <img
                    src={config.company.logoImageUrl}
                    alt={config.company.companyName}
                    className="h-9 w-9 rounded-md object-contain bg-white p-0.5 border border-white/20 shrink-0"
                  />
                )}
                <p className="font-display font-bold text-lg text-white">
                  FORESYNDO WTE 300 TPD – INVESTMENT PROJECT PORTAL
                </p>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {config.company.companyName} · {config.company.headquarters}. Media proposal digital
                resmi untuk presentasi kepada Pemerintah Daerah, BUMD, dan investor infrastruktur energi.
              </p>
            </div>

            <div className="md:col-span-4">
              <p className="text-xs font-semibold text-white mb-3">Navigasi Bagian Portal</p>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {PORTAL_SECTIONS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (activeView !== 'portal') {
                        setActiveView('portal');
                        setTimeout(() => scrollToSection(s.id), 60);
                      } else {
                        scrollToSection(s.id);
                      }
                    }}
                    className="text-left text-slate-400 hover:text-emerald-300 transition-colors cursor-pointer"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-3 space-y-2 text-xs">
              <p className="font-semibold text-white mb-3">Akses Cepat Dokumen</p>
              <button
                type="button"
                onClick={handleDownloadProposalPdf}
                className="block text-left text-emerald-300 hover:text-emerald-200 cursor-pointer"
              >
                Download Proposal PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView('shareholders');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="block text-left text-slate-300 hover:text-white cursor-pointer"
              >
                Shareholders &amp; Dividend
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView('termsheet');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="block text-left text-slate-300 hover:text-white cursor-pointer"
              >
                Term Sheet &amp; Kerja Sama
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView('sha');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="block text-left text-slate-300 hover:text-white cursor-pointer"
              >
                Shareholders Agreement (SHA)
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView('investor');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="block text-left text-slate-300 hover:text-white cursor-pointer"
              >
                Investor Presentation
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView('legal');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="block text-left text-emerald-300 hover:text-emerald-200 cursor-pointer"
              >
                Corporate Legal &amp; Due Diligence
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView('milestone');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="block text-left text-[#D4AF37] hover:text-amber-200 cursor-pointer"
              >
                Project Milestone (24 Bln)
              </button>
              <a
                href="https://foresyndoglobalindonesia.my.id"
                target="_blank"
                rel="noopener noreferrer"
                className="block text-left text-emerald-300 hover:text-emerald-200 cursor-pointer"
              >
                COMPANY PROFILE
              </a>
              <button
                type="button"
                onClick={() => {
                  setActiveView('admin');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="block text-left text-slate-300 hover:text-white cursor-pointer"
              >
                Admin Panel
              </button>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[11px] text-slate-400">
            <p>
              &copy; {new Date().getFullYear()} {config.company.companyName}. Seluruh data finansial
              dan teknis berklasifikasi Data Dasar / Asumsi Simulasi / Perlu Validasi sesuai tahap
              pengembangan proyek.
            </p>
            <p className="shrink-0">
              {config.company.email} · {config.company.phone}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
