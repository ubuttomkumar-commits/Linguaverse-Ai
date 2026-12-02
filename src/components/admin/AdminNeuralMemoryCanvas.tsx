import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Cpu, Database } from 'lucide-react';
import type { AdminOverviewStats, UILanguage } from '../../types/domain';
import { buildAdminMemoryNodes, type AdminMemoryNode } from '../../domain/adminAnalyticsEngine';

interface AdminNeuralMemoryCanvasProps {
  lang: UILanguage;
  stats: AdminOverviewStats | null;
  coursesCount: number;
  lessonsCount: number;
  auditCount: number;
  storageMode: 'local' | 'cloudflare-d1';
  onNavigateSection?: (section: string) => void;
}

const SYNAPTIC_EDGES: ReadonlyArray<readonly [string, string]> = [
  ['node_learners', 'node_curriculum'],
  ['node_curriculum', 'node_games'],
  ['node_games', 'node_world'],
  ['node_learners', 'node_pipeline'],
  ['node_curriculum', 'node_mistakes'],
  ['node_games', 'node_mistakes'],
  ['node_world', 'node_mistakes'],
  ['node_pipeline', 'node_ai_ops'],
  ['node_mistakes', 'node_ai_ops'],
  ['node_mistakes', 'node_audit'],
  ['node_ai_ops', 'node_audit'],
  ['node_world', 'node_audit'],
];

export function AdminNeuralMemoryCanvas({
  lang,
  stats,
  coursesCount,
  lessonsCount,
  auditCount,
  storageMode,
  onNavigateSection,
}: AdminNeuralMemoryCanvasProps) {
  const nodes = useMemo(
    () =>
      buildAdminMemoryNodes({
        stats,
        coursesCount,
        lessonsCount,
        auditCount,
      }),
    [stats, coursesCount, lessonsCount, auditCount]
  );

  const [selectedId, setSelectedId] = useState<string>('node_learners');
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [liteMode, setLiteMode] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem('lv_admin_hud_lite_mode') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  const effectiveLiteMode = liteMode || prefersReducedMotion;

  const toggleLiteMode = () => {
    setLiteMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('lv_admin_hud_lite_mode', next ? '1' : '0');
      } catch {
        // ignore storage restrictions
      }
      if (next) setTilt({ rx: 0, ry: 0 });
      return next;
    });
  };

  const nodeMap = useMemo(() => {
    const map = new Map<string, AdminMemoryNode>();
    for (const node of nodes) map.set(node.id, node);
    return map;
  }, [nodes]);

  const selectedNode = nodeMap.get(selectedId) ?? nodes[0];

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (effectiveLiteMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 4.5).toFixed(2)),
      ry: Number((nx * 5.5).toFixed(2)),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  return (
    <section
      aria-label={lang === 'bn' ? 'সিস্টেম ও লার্নিং মেমরি নোড ম্যাপ' : 'System & Learning Memory Topology'}
      data-testid="admin-neural-memory-canvas"
      className="relative overflow-hidden rounded-2xl border border-slate-700/60 bg-gradient-to-br from-[#070D24] via-[#0B132B] to-[#0A1024] p-5"
    >
      {!effectiveLiteMode && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/4 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 right-1/5 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl"
          />
        </>
      )}

      {/* Header bar */}
      <div className="relative z-10 flex flex-col gap-2 border-b border-slate-800/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-sky-300">
            <Cpu className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>
              {lang === 'bn' ? '৩ডি কমান্ড ও মেমরি টপোলজি HUD' : '3D Command & Memory Topology HUD'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {lang === 'bn'
              ? 'প্রতিটি নোড সরাসরি লাইভ ডাটাবেস রেকর্ড থেকে গণনা করা হয়েছে। যেকোনো নোডে ক্লিক করে সংশ্লিষ্ট কন্ট্রোল সেকশনে যান।'
              : 'Every node reflects verified live database records. Select any memory node to inspect telemetry or jump directly to its control surface.'}
          </p>
        </div>
        <div className="flex flex-wrap shrink-0 items-center gap-2.5 whitespace-nowrap font-mono text-[11px] text-slate-300">
          <Database className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
          <span>{storageMode === 'cloudflare-d1' ? 'Cloudflare D1 Live' : 'Local D1-Schema Store'}</span>
          <span className="text-slate-600">·</span>
          <button
            type="button"
            data-testid="admin-hud-lite-toggle"
            aria-pressed={effectiveLiteMode}
            onClick={toggleLiteMode}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              effectiveLiteMode
                ? 'border-amber-500/50 bg-amber-950/30 text-amber-200'
                : 'border-sky-500/40 bg-sky-950/30 text-sky-200 hover:border-sky-400'
            }`}
          >
            {effectiveLiteMode ? 'Lite Mode: ON' : '3D HUD: ON'}
          </button>
        </div>
      </div>

      {/* Desktop / Tablet Controlled-3D Interactive Spatial Canvas (or clean Lite Grid) */}
      <div
        className={`relative z-10 mt-4 ${effectiveLiteMode ? 'hidden' : 'hidden md:block'}`}
        style={{ perspective: '1100px' }}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <div
          className="relative h-[320px] w-full overflow-hidden rounded-xl border border-slate-800/80 bg-[#060B1D]/85 backdrop-blur-md transition-transform duration-300 ease-out"
          style={{
            transform: effectiveLiteMode
              ? 'none'
              : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Precision architectural grid */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 1000 320"
            preserveAspectRatio="none"
          >
            <defs>
              <pattern id="neural-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.06)"
                  strokeWidth="1"
                />
              </pattern>
              <filter id="synapse-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <rect width="1000" height="320" fill="url(#neural-grid)" />

            {/* Synaptic glowing links connecting real database domains */}
            {SYNAPTIC_EDGES.map(([fromId, toId]) => {
              const a = nodeMap.get(fromId);
              const b = nodeMap.get(toId);
              if (!a || !b) return null;
              const x1 = (a.xPercent / 100) * 1000;
              const y1 = (a.yPercent / 100) * 320;
              const x2 = (b.xPercent / 100) * 1000;
              const y2 = (b.yPercent / 100) * 320;
              const isHighlighted = selectedId === fromId || selectedId === toId;
              return (
                <g key={`${fromId}-${toId}`}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isHighlighted ? selectedNode.accentHex : 'rgba(56, 189, 248, 0.22)'}
                    strokeOpacity={isHighlighted ? 0.72 : 0.45}
                    strokeWidth={isHighlighted ? 2 : 1.1}
                    filter={isHighlighted ? 'url(#synapse-glow)' : undefined}
                  />
                  {isHighlighted && !prefersReducedMotion && (
                    <circle r="3" fill={selectedNode.accentHex} filter="url(#synapse-glow)">
                      <animateMotion
                        dur="2.8s"
                        repeatCount="indefinite"
                        path={`M ${x1} ${y1} L ${x2} ${y2}`}
                      />
                    </circle>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Interactive 3D-layered Memory Nodes */}
          {nodes.map((node) => {
            const isSelected = node.id === selectedNode.id;
            return (
              <button
                key={node.id}
                type="button"
                data-testid={`memory-node-${node.id}`}
                onClick={() => setSelectedId(node.id)}
                onDoubleClick={() => onNavigateSection?.(node.targetSection)}
                style={{
                  left: `${node.xPercent}%`,
                  top: `${node.yPercent}%`,
                  transform: `translate(-50%, -50%) translateZ(${Math.round(node.zDepth * 18)}px)`,
                  boxShadow: isSelected
                    ? `0 0 24px ${node.accentHex}38, inset 0 1px 0 rgba(255,255,255,0.14)`
                    : 'inset 0 1px 0 rgba(255,255,255,0.06)',
                  borderColor: isSelected ? `${node.accentHex}CC` : 'rgba(51, 65, 85, 0.75)',
                }}
                className="group absolute min-w-[144px] rounded-xl border bg-[#0D1631]/90 px-3 py-2 text-left backdrop-blur-md transition-all duration-200 hover:bg-[#131F44] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-semibold text-slate-200 group-hover:text-white">
                    {lang === 'bn' ? node.labelBn : node.labelEn}
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: node.accentHex,
                      boxShadow: `0 0 10px ${node.accentHex}`,
                    }}
                  />
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono text-base font-bold text-white tabular-nums">
                    {node.metricValue}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {lang === 'bn' ? node.metricUnitBn : node.metricUnitEn}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile / Lite Mode Responsive Memory Node Grid */}
      <div
        className={`relative z-10 mt-4 gap-2.5 ${
          effectiveLiteMode ? 'grid grid-cols-2 lg:grid-cols-4' : 'grid grid-cols-2 md:hidden'
        }`}
      >
        {nodes.map((node) => {
          const isSelected = node.id === selectedNode.id;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => setSelectedId(node.id)}
              style={{
                borderColor: isSelected ? `${node.accentHex}CC` : 'rgba(51, 65, 85, 0.7)',
              }}
              className="rounded-xl border bg-[#091026]/90 p-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate text-[11px] font-semibold text-slate-200">
                  {lang === 'bn' ? node.labelBn : node.labelEn}
                </span>
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: node.accentHex }}
                />
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="font-mono text-lg font-bold text-white tabular-nums">
                  {node.metricValue}
                </span>
                <span className="text-[10px] text-slate-400">
                  {lang === 'bn' ? node.metricUnitBn : node.metricUnitEn}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Memory Node Inspector Strip */}
      <div className="relative z-10 mt-4 flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-[#080E22]/90 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor: selectedNode.accentHex,
                boxShadow: `0 0 10px ${selectedNode.accentHex}`,
              }}
            />
            <span className="font-semibold text-white">
              {lang === 'bn' ? selectedNode.labelBn : selectedNode.labelEn}
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono font-bold text-sky-300 tabular-nums">
              {selectedNode.metricValue}{' '}
              {lang === 'bn' ? selectedNode.metricUnitBn : selectedNode.metricUnitEn}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {lang === 'bn' ? selectedNode.secondaryBn : selectedNode.secondaryEn}
          </p>
        </div>

        {onNavigateSection && (
          <button
            type="button"
            data-testid="memory-node-jump-btn"
            onClick={() => onNavigateSection(selectedNode.targetSection)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 cursor-pointer"
          >
            <span>{lang === 'bn' ? 'এই সেকশন খুলুন' : 'Open Section'}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
