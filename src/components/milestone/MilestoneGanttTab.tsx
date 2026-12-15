import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  Clock,
  Edit3,
  FileSpreadsheet,
  FileText,
  GitBranch,
  History,
  X,
} from 'lucide-react';
import type {
  LegalRole,
  ProjectConfig,
  ProjectMilestoneItem,
  ProjectMilestoneWorkspaceData,
} from '../../types/project';
import { exportGanttChartExcel, exportGanttChartPDF } from '../../utils/milestoneExporters';
import { computeMilestoneProgressPercent } from '../../utils/milestoneMetrics';

interface MilestoneGanttTabProps {
  config: ProjectConfig;
  workspace: ProjectMilestoneWorkspaceData;
  activeRole: LegalRole | null;
  authToken: string | null;
  onWorkspaceUpdated: (ws: ProjectMilestoneWorkspaceData) => void;
}

interface HoveredGanttTooltipState {
  milestone: ProjectMilestoneItem;
  focusedTaskId: string | null;
  anchorX: number;
  anchorTop: number;
  anchorBottom: number;
}

const MONTHS = Array.from({ length: 24 }, (_, i) => i + 1);

export function MilestoneGanttTab({
  config,
  workspace,
  activeRole,
  authToken,
  onWorkspaceUpdated,
}: MilestoneGanttTabProps) {
  const [showCriticalOnly, setShowCriticalOnly] = useState(false);
  const [showTargetVsActual, setShowTargetVsActual] = useState(true);
  const [barsAnimatedIn, setBarsAnimatedIn] = useState(false);
  const [hoveredTooltip, setHoveredTooltip] = useState<HoveredGanttTooltipState | null>(null);
  const [editingMilestone, setEditingMilestone] = useState<ProjectMilestoneItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Edit form fields
  const [targetStartMonth, setTargetStartMonth] = useState(1);
  const [targetEndMonth, setTargetEndMonth] = useState(3);
  const [targetStartDate, setTargetStartDate] = useState('');
  const [targetEndDate, setTargetEndDate] = useState('');
  const [actualStartMonth, setActualStartMonth] = useState<string>('');
  const [actualEndMonth, setActualEndMonth] = useState<string>('');
  const [actualStartDate, setActualStartDate] = useState('');
  const [actualEndDate, setActualEndDate] = useState('');
  const [durationDays, setDurationDays] = useState(90);
  const [dependencies, setDependencies] = useState<string[]>([]);
  const [isCriticalPath, setIsCriticalPath] = useState(true);
  const [isDelayed, setIsDelayed] = useState(false);
  const [delayDays, setDelayDays] = useState(0);
  const [delayReason, setDelayReason] = useState('');
  const [changeReason, setChangeReason] = useState('');

  const canEditSchedule = activeRole === 'Admin' && Boolean(authToken);

  useEffect(() => {
    setBarsAnimatedIn(false);
    const frame = requestAnimationFrame(() => {
      requestAnimationFrame(() => setBarsAnimatedIn(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [showCriticalOnly, showTargetVsActual, workspace.updatedAt]);

  const openEditor = (ms: ProjectMilestoneItem) => {
    setEditingMilestone(ms);
    setTargetStartMonth(ms.targetStartMonth);
    setTargetEndMonth(ms.targetEndMonth);
    setTargetStartDate(ms.targetStartDate);
    setTargetEndDate(ms.targetEndDate);
    setActualStartMonth(ms.actualStartMonth ? String(ms.actualStartMonth) : '');
    setActualEndMonth(ms.actualEndMonth ? String(ms.actualEndMonth) : '');
    setActualStartDate(ms.actualStartDate);
    setActualEndDate(ms.actualEndDate);
    setDurationDays(ms.durationDays);
    setDependencies(ms.dependencies);
    setIsCriticalPath(ms.isCriticalPath);
    setIsDelayed(ms.isDelayed);
    setDelayDays(ms.delayDays);
    setDelayReason(ms.delayReason);
    setChangeReason('');
    setErrorMsg(null);
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMilestone || !authToken) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/milestone/gantt/${editingMilestone.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          targetStartMonth,
          targetEndMonth,
          targetStartDate,
          targetEndDate,
          actualStartMonth: actualStartMonth ? Number(actualStartMonth) : null,
          actualEndMonth: actualEndMonth ? Number(actualEndMonth) : null,
          actualStartDate,
          actualEndDate,
          durationDays,
          dependencies,
          isCriticalPath,
          isDelayed,
          delayDays,
          delayReason,
          changeReason: changeReason || 'Pembaruan jadwal Gantt Chart oleh Admin.',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memperbarui jadwal.');
      }
      onWorkspaceUpdated(data);
      setEditingMilestone(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.');
    } finally {
      setSaving(false);
    }
  };

  const showBarTooltip = (
    el: HTMLElement,
    milestone: ProjectMilestoneItem,
    focusedTaskId: string | null = null
  ) => {
    const rect = el.getBoundingClientRect();
    setHoveredTooltip({
      milestone,
      focusedTaskId,
      anchorX: rect.left + rect.width / 2,
      anchorTop: rect.top,
      anchorBottom: rect.bottom,
    });
  };

  const displayedMilestones = showCriticalOnly
    ? workspace.milestones.filter((m) => m.isCriticalPath)
    : workspace.milestones;

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="rounded-xl bg-white border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-700 mb-1">
            Estimasi Awal 24 Bulan <span aria-hidden="true">·</span> Critical Path &amp; Target vs Aktual
          </p>
          <h3 className="font-display text-xl font-bold text-navy-900">
            Project Gantt Chart 24 Bulan – WTE {config.operations.capacityTpd} TPD
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            Arahkan kursor atau fokus ke batang milestone maupun segmen fase pekerjaan untuk melihat progres
            penyelesaian serta rincian status tiap deliverable. Jadwal 24 bulan adalah estimasi awal, bukan jaminan penyelesaian.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setShowCriticalOnly(false)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                !showCriticalOnly ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Semua Tahapan (7)
            </button>
            <button
              type="button"
              onClick={() => setShowCriticalOnly(true)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                showCriticalOnly ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Critical Path Saja
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowTargetVsActual((prev) => !prev)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
              showTargetVsActual
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            Target vs Aktual: {showTargetVsActual ? 'Aktif' : 'Sembunyi'}
          </button>

          <button
            type="button"
            onClick={() => exportGanttChartExcel(config, workspace)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-navy-900 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Excel Gantt
          </button>

          <button
            type="button"
            onClick={() => exportGanttChartPDF(config, workspace)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-navy-900 text-xs font-semibold text-white hover:bg-navy-800 whitespace-nowrap cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            PDF Gantt
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-5 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-5 rounded bg-navy-900/20 border border-navy-900/40 inline-block" />
          Rentang Target Baseline
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-5 rounded bg-[#C59B27]/25 border border-[#C59B27] inline-block" />
          Critical Path
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-5 rounded bg-emerald-600 inline-block" />
          Progres Penyelesaian &amp; Aktual
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-5 rounded bg-red-600 inline-block" />
          Penanda Keterlambatan / Deviasi
        </span>
      </div>

      {/* 24-Month Gantt Matrix */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div
          className="overflow-auto cashflow-scrollbar"
          onScroll={() => setHoveredTooltip(null)}
        >
          <table className="w-full min-w-[1200px] text-xs border-collapse">
            <thead className="bg-navy-900 text-white">
              <tr>
                <th className="text-left font-semibold px-3 py-3 w-[250px] sticky left-0 bg-navy-900 z-20 border-r border-white/15">
                  Aktivitas / Milestone
                </th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">Tanggal &amp; Durasi</th>
                <th className="text-left font-semibold px-3 py-3 whitespace-nowrap">Dependensi</th>
                {MONTHS.map((m) => (
                  <th
                    key={m}
                    className="text-center font-mono font-semibold px-0 py-3 w-8 min-w-[32px] border-l border-white/10"
                  >
                    B{m}
                  </th>
                ))}
                {canEditSchedule && (
                  <th className="text-center font-semibold px-3 py-3 whitespace-nowrap border-l border-white/15">
                    Ubah
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {displayedMilestones.map((ms, rowIdx) => {
                const pct = computeMilestoneProgressPercent(ms);
                const depLabels = ms.dependencies
                  .map((id) => workspace.milestones.find((x) => x.id === id)?.code || id)
                  .join(', ');

                const startOffsetPct = ((ms.targetStartMonth - 1) / 24) * 100;
                const targetWidthPct =
                  ((Math.max(ms.targetStartMonth, ms.targetEndMonth) - ms.targetStartMonth + 1) / 24) * 100;

                const hasActualSpan = ms.actualStartMonth !== null;
                const actualEndM = hasActualSpan
                  ? (ms.actualEndMonth ?? ms.actualStartMonth!)
                  : 0;
                const actualOffsetPct = hasActualSpan
                  ? ((ms.actualStartMonth! - 1) / 24) * 100
                  : 0;
                const actualWidthPct = hasActualSpan
                  ? ((Math.max(ms.actualStartMonth!, actualEndM) - ms.actualStartMonth! + 1) / 24) * 100
                  : 0;

                const trackBoxClasses = ms.isDelayed
                  ? 'bg-red-50 border-red-400 hover:border-red-600'
                  : ms.isCriticalPath
                    ? 'bg-[#C59B27]/15 border-[#C59B27]/60 hover:border-[#C59B27]'
                    : 'bg-navy-900/10 border-navy-900/30 hover:border-navy-900/60';

                const fillBgClass = ms.isDelayed
                  ? 'bg-red-600'
                  : ms.isCriticalPath
                    ? 'bg-gradient-to-r from-[#C59B27] to-emerald-600'
                    : 'bg-emerald-600';

                return (
                  <tr key={ms.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-3 py-3 sticky left-0 bg-white z-10 border-r border-slate-200 align-top">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 mb-0.5">
                        <span className="text-navy-900">{ms.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ms.primaryTrack}</span>
                        {ms.isCriticalPath && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#9A7410]">Critical Path</span>
                          </>
                        )}
                      </div>
                      <p className="font-semibold text-navy-900 leading-snug">{ms.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-600 font-mono tabular-nums">
                        <span>Progres: {pct}%</span>
                        {ms.isDelayed && (
                          <span className="inline-flex items-center gap-1 text-red-700 font-sans font-semibold">
                            <AlertTriangle className="h-3 w-3" />
                            Terlambat {ms.delayDays} hr
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-3 whitespace-nowrap align-top font-mono tabular-nums text-[11px] text-slate-700">
                      <div>
                        Target: Bln {ms.targetStartMonth}–{ms.targetEndMonth} ({ms.durationDays} hr)
                      </div>
                      <div className="text-slate-500">
                        {ms.targetStartDate} s/d {ms.targetEndDate}
                      </div>
                      {ms.actualStartDate && (
                        <div className="text-emerald-700 mt-0.5">
                          Aktual: {ms.actualStartDate}{' '}
                          {ms.actualEndDate ? `s/d ${ms.actualEndDate}` : '(Berjalan)'}
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3 whitespace-nowrap align-top text-[11px] text-slate-700">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <GitBranch className="h-3 w-3 text-slate-400" />
                        {depLabels || 'Awal'}
                      </span>
                    </td>

                    {/* 24-Month Continuous Animated Timeline Track */}
                    <td
                      colSpan={24}
                      className="p-0 relative align-middle border-l border-slate-100"
                    >
                      <div className="relative w-full min-h-[74px] flex flex-col justify-center">
                        {/* 24-column hairline background grid */}
                        <div
                          className="absolute inset-0 grid pointer-events-none"
                          style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}
                          aria-hidden="true"
                        >
                          {MONTHS.map((m) => (
                            <div
                              key={m}
                              className="border-l first:border-l-0 border-slate-100 h-full"
                            />
                          ))}
                        </div>

                        {/* Interactive Milestone Completion & Sub-Phase Bar */}
                        <div className="relative z-10 w-full px-0.5 space-y-1.5">
                          <div
                            style={{
                              marginLeft: `${startOffsetPct}%`,
                              width: `${targetWidthPct}%`,
                            }}
                            tabIndex={0}
                            role="button"
                            aria-label={`${ms.code} ${ms.title}: Progres ${pct}%, Bulan ${ms.targetStartMonth} sampai ${ms.targetEndMonth}`}
                            onMouseEnter={(e) => showBarTooltip(e.currentTarget, ms, null)}
                            onMouseLeave={() => setHoveredTooltip(null)}
                            onFocus={(e) => showBarTooltip(e.currentTarget, ms, null)}
                            onBlur={() => setHoveredTooltip(null)}
                            className={`group relative rounded-md border overflow-hidden cursor-pointer transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${trackBoxClasses}`}
                          >
                            {/* Main Completion Fill Layer (smooth CSS scaleX animation) */}
                            <div className="relative h-5 w-full overflow-hidden">
                              <div
                                className={`gantt-bar-fill absolute inset-y-0 left-0 w-full ${fillBgClass}`}
                                style={{
                                  transform: `scaleX(${barsAnimatedIn ? Math.min(1, Math.max(0, pct / 100)) : 0})`,
                                  transitionDelay: `${rowIdx * 45}ms`,
                                }}
                              />
                              <div className="relative z-10 h-full px-2 flex items-center justify-between text-[10px] font-mono tabular-nums">
                                <span
                                  className={`font-bold truncate ${
                                    pct > 45 ? 'text-white' : 'text-navy-900'
                                  }`}
                                >
                                  {ms.code} · {ms.tasks.length} fase
                                </span>
                                <span
                                  className={`font-bold shrink-0 ml-1 ${
                                    pct > 82 ? 'text-white' : 'text-navy-900'
                                  }`}
                                >
                                  {pct}%
                                </span>
                              </div>
                            </div>

                            {/* Sub-phase Segment Strip (each task phase hoverable individually) */}
                            <div
                              className="grid border-t border-slate-200/80 bg-white/85 h-2"
                              style={{
                                gridTemplateColumns: `repeat(${Math.max(1, ms.tasks.length)}, minmax(0, 1fr))`,
                              }}
                            >
                              {ms.tasks.map((task) => {
                                const segColor =
                                  task.status === 'Selesai'
                                    ? 'bg-emerald-600'
                                    : task.status === 'Tertunda'
                                      ? 'bg-red-500'
                                      : task.status === 'Dalam Proses' || task.status === 'Menunggu Verifikasi'
                                        ? 'bg-amber-500'
                                        : 'bg-slate-300/70';

                                return (
                                  <div
                                    key={task.id}
                                    onMouseEnter={(e) => {
                                      e.stopPropagation();
                                      showBarTooltip(e.currentTarget, ms, task.id);
                                    }}
                                    className="relative h-full border-r last:border-r-0 border-white/80 hover:brightness-95 transition-all"
                                  >
                                    <div
                                      className={`gantt-bar-fill h-full w-full ${segColor}`}
                                      style={{
                                        transform: `scaleX(${
                                          barsAnimatedIn
                                            ? task.status === 'Belum Dimulai'
                                              ? 1
                                              : Math.max(0.18, task.progressPercent / 100)
                                            : 0
                                        })`,
                                        transitionDelay: `${rowIdx * 45 + 90}ms`,
                                      }}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Actual Realization Timeline Bar (Target vs Actual) */}
                          {showTargetVsActual && hasActualSpan && (
                            <div
                              style={{
                                marginLeft: `${actualOffsetPct}%`,
                                width: `${actualWidthPct}%`,
                              }}
                              onMouseEnter={(e) => showBarTooltip(e.currentTarget, ms, null)}
                              onMouseLeave={() => setHoveredTooltip(null)}
                              className="h-2.5 rounded-sm bg-emerald-600/20 border border-emerald-600/50 overflow-hidden cursor-pointer"
                            >
                              <div
                                className="gantt-bar-fill h-full w-full bg-emerald-600"
                                style={{
                                  transform: `scaleX(${barsAnimatedIn ? Math.max(0.08, pct / 100) : 0})`,
                                  transitionDelay: `${rowIdx * 45 + 120}ms`,
                                }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    {canEditSchedule && (
                      <td className="px-3 py-3 text-center align-middle border-l border-slate-200">
                        <button
                          type="button"
                          onClick={() => openEditor(ms)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 text-[11px] font-semibold text-navy-900 hover:bg-slate-100 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Viewport-Safe Floating Task Phase Hover Tooltip */}
      {hoveredTooltip && (
        <div
          role="tooltip"
          style={{
            left: `${Math.max(
              16,
              Math.min(
                typeof window !== 'undefined' ? window.innerWidth - 376 : hoveredTooltip.anchorX,
                hoveredTooltip.anchorX - 180
              )
            )}px`,
            top:
              hoveredTooltip.anchorTop > 320
                ? `${hoveredTooltip.anchorTop - 12}px`
                : `${hoveredTooltip.anchorBottom + 10}px`,
            transform: hoveredTooltip.anchorTop > 320 ? 'translateY(-100%)' : 'none',
          }}
          className="gantt-tooltip-enter fixed z-50 w-[360px] max-w-[calc(100vw-32px)] rounded-xl bg-[#0B192C] text-white border border-white/15 shadow-2xl p-4 pointer-events-none text-xs"
        >
          <div className="flex items-start justify-between gap-2 border-b border-white/15 pb-2.5">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#D4AF37] font-semibold">
                <span>{hoveredTooltip.milestone.code}</span>
                <span>·</span>
                <span>{hoveredTooltip.milestone.primaryTrack}</span>
                {hoveredTooltip.milestone.isCriticalPath && (
                  <>
                    <span>·</span>
                    <span>Critical Path</span>
                  </>
                )}
              </div>
              <p className="font-display font-bold text-sm text-white mt-0.5 leading-snug">
                {hoveredTooltip.milestone.title}
              </p>
            </div>
            <span className="font-mono font-bold text-emerald-300 tabular-nums shrink-0">
              {computeMilestoneProgressPercent(hoveredTooltip.milestone)}%
            </span>
          </div>

          <div className="py-2 border-b border-white/10 grid grid-cols-2 gap-2 text-[11px] text-slate-300 font-mono tabular-nums">
            <div className="flex items-center gap-1.5">
              <Clock className="h-3 w-3 text-emerald-400 shrink-0" />
              <span>
                Target: Bln {hoveredTooltip.milestone.targetStartMonth}–
                {hoveredTooltip.milestone.targetEndMonth} ({hoveredTooltip.milestone.durationDays} hr)
              </span>
            </div>
            <div className="text-right">
              {hoveredTooltip.milestone.targetStartDate} s/d {hoveredTooltip.milestone.targetEndDate}
            </div>
          </div>

          <div className="pt-2.5 space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-300">
              Rincian Fase Pekerjaan ({hoveredTooltip.milestone.tasks.length} Deliverable):
            </p>
            <div className="space-y-1.5">
              {hoveredTooltip.milestone.tasks.map((task, idx) => {
                const isFocused = hoveredTooltip.focusedTaskId === task.id;
                const statusTone =
                  task.status === 'Selesai'
                    ? 'text-emerald-300'
                    : task.status === 'Tertunda'
                      ? 'text-red-300'
                      : task.status === 'Dalam Proses' || task.status === 'Menunggu Verifikasi'
                        ? 'text-amber-300'
                        : 'text-slate-400';

                return (
                  <div
                    key={task.id}
                    className={`rounded-lg px-2.5 py-1.5 transition-colors ${
                      isFocused
                        ? 'bg-emerald-500/20 border border-emerald-400/60'
                        : 'bg-white/5 border border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium text-white leading-snug">
                        {idx + 1}. {task.title}
                      </span>
                      <span className={`font-mono font-semibold shrink-0 tabular-nums ${statusTone}`}>
                        {task.progressPercent}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-300 mt-1">
                      <span>PIC: {task.picParty}</span>
                      <span className={`inline-flex items-center gap-1 font-semibold ${statusTone}`}>
                        {task.status === 'Selesai' && <CheckCircle2 className="h-3 w-3" />}
                        {task.status}
                      </span>
                    </div>
                    <div className="mt-1 h-1 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          task.status === 'Selesai'
                            ? 'bg-emerald-400'
                            : task.status === 'Tertunda'
                              ? 'bg-red-400'
                              : 'bg-[#D4AF37]'
                        }`}
                        style={{ width: `${task.progressPercent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {hoveredTooltip.milestone.isDelayed && (
            <div className="mt-2.5 pt-2 border-t border-white/15 text-[11px] text-red-300 flex items-start gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>
                Deviasi {hoveredTooltip.milestone.delayDays} hari:{' '}
                {hoveredTooltip.milestone.delayReason || 'Perlu tindak lanjut'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Schedule Change Log */}
      <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-navy-900" />
            <h4 className="font-display text-base font-bold text-navy-900">
              Riwayat Perubahan Jadwal (Gantt Change Log)
            </h4>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {workspace.scheduleChanges.length} entri perubahan
          </span>
        </div>

        {workspace.scheduleChanges.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">
            Belum ada perubahan jadwal dari estimasi awal 24 bulan. Perubahan jadwal hanya dapat dilakukan oleh Admin
            dan terekam otomatis di sini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">Waktu</th>
                  <th className="text-left px-3 py-2 font-semibold">Milestone</th>
                  <th className="text-left px-3 py-2 font-semibold">Jadwal Sebelumnya</th>
                  <th className="text-left px-3 py-2 font-semibold">Jadwal Baru</th>
                  <th className="text-left px-3 py-2 font-semibold">Alasan &amp; Aktor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {workspace.scheduleChanges.map((ch) => (
                  <tr key={ch.id}>
                    <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
                      {new Date(ch.timestamp).toLocaleString('id-ID')}
                    </td>
                    <td className="px-3 py-2 font-semibold text-navy-900">{ch.milestoneTitle}</td>
                    <td className="px-3 py-2 text-slate-600 font-mono">{ch.previousRange}</td>
                    <td className="px-3 py-2 text-emerald-700 font-mono">{ch.newRange}</td>
                    <td className="px-3 py-2 text-slate-700">
                      {ch.reason} · <span className="text-slate-500">{ch.actorLabel} ({ch.actorRole})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Admin Schedule Edit Modal */}
      {editingMilestone && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarRange className="h-4 w-4 text-emerald-400" />
                <h4 className="font-display font-bold text-base">
                  Perbarui Jadwal Gantt – {editingMilestone.code}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setEditingMilestone(null)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
                aria-label="Tutup modal edit jadwal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSchedule} className="p-6 overflow-y-auto space-y-4 text-xs">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="grid sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Bulan Mulai Target (1–24)</span>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={targetStartMonth}
                    onChange={(e) => setTargetStartMonth(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Bulan Selesai Target (1–24)</span>
                  <input
                    type="number"
                    min={targetStartMonth}
                    max={24}
                    value={targetEndMonth}
                    onChange={(e) => setTargetEndMonth(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Durasi (Hari)</span>
                  <input
                    type="number"
                    min={1}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Tanggal Mulai Target</span>
                  <input
                    type="date"
                    value={targetStartDate}
                    onChange={(e) => setTargetStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Tanggal Selesai Target</span>
                  <input
                    type="date"
                    value={targetEndDate}
                    onChange={(e) => setTargetEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Bulan Mulai Aktual</span>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    placeholder="-"
                    value={actualStartMonth}
                    onChange={(e) => setActualStartMonth(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Bulan Selesai Aktual</span>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    placeholder="-"
                    value={actualEndMonth}
                    onChange={(e) => setActualEndMonth(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Tanggal Mulai Aktual</span>
                  <input
                    type="date"
                    value={actualStartDate}
                    onChange={(e) => setActualStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Tanggal Selesai Aktual</span>
                  <input
                    type="date"
                    value={actualEndDate}
                    onChange={(e) => setActualEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-2">
                <span className="font-semibold text-slate-700 block">Hubungan Antaraktivitas (Dependensi)</span>
                <div className="flex flex-wrap gap-2">
                  {workspace.milestones
                    .filter((m) => m.id !== editingMilestone.id)
                    .map((other) => {
                      const checked = dependencies.includes(other.id);
                      return (
                        <label
                          key={other.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setDependencies((prev) =>
                                e.target.checked
                                  ? [...prev, other.id]
                                  : prev.filter((id) => id !== other.id)
                              )
                            }
                          />
                          <span>{other.code}</span>
                        </label>
                      );
                    })}
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
                <label className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    checked={isCriticalPath}
                    onChange={(e) => setIsCriticalPath(e.target.checked)}
                  />
                  <span className="font-semibold text-navy-900">Jalur Kritis (Critical Path)</span>
                </label>

                <label className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    checked={isDelayed}
                    onChange={(e) => setIsDelayed(e.target.checked)}
                  />
                  <span className="font-semibold text-red-700">Tandai Keterlambatan</span>
                </label>

                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Deviasi (Hari)</span>
                  <input
                    type="number"
                    min={0}
                    value={delayDays}
                    onChange={(e) => setDelayDays(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </label>
              </div>

              {isDelayed && (
                <label className="block">
                  <span className="font-semibold text-slate-700 block mb-1">Penjelasan Keterlambatan</span>
                  <input
                    type="text"
                    value={delayReason}
                    onChange={(e) => setDelayReason(e.target.value)}
                    placeholder="Jelaskan kendala lapangan/perizinan/pasokan secara faktual..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </label>
              )}

              <label className="block">
                <span className="font-semibold text-slate-700 block mb-1">
                  Alasan Perubahan Jadwal (Tercatat pada Audit Log)
                </span>
                <input
                  type="text"
                  required
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                  placeholder="Contoh: Penyesuaian kesepakatan jadwal Pemda/Investor..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMilestone(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan Jadwal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
