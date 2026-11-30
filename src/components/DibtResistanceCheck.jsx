import React, { useState, useMemo } from 'react';
import {
  Search,
  ChevronRight,
  Info,
  X,
  CheckCircle2,
  AlertTriangle,
  MinusCircle,
  FlaskConical,
} from 'lucide-react';
import dibtData from '../data/dibtMedien40.json';

const ALL_MEDIA = dibtData.media || [];
const META = dibtData.meta || {};
const TOP_COUNT = ALL_MEDIA.filter((m) => m.isTop).length;

const FILTER_TABS = [
  { id: 'top', label: `Top-Medien (${TOP_COUNT})` },
  { id: 'alle', label: `Alle (${ALL_MEDIA.length})` },
  { id: 'Säuren', label: 'Säuren' },
  { id: 'Laugen & Basen', label: 'Laugen & Basen' },
  { id: 'Salze, Bäder & Anorganika', label: 'Salze & Bäder' },
  { id: 'Organische Medien, Lösemittel & Öle', label: 'Organika & Öle' },
];

const parseMaxA2 = (str) => {
  if (!str) return null;
  const nums = String(str)
    .split('/')
    .map((part) => parseFloat(part.replace(',', '.')))
    .filter((n) => !Number.isNaN(n));
  return nums.length > 0 ? Math.max(...nums) : null;
};

const rowHasHighA2OrWarn = (rows = []) => {
  for (const r of rows) {
    for (const k of ['t30', 't40', 't60', 't80', 'a2']) {
      const n = parseMaxA2(r[k]);
      if (n !== null && n > 1.4) return true;
    }
    const lowNote = (r.notes || '').toLowerCase();
    if (
      lowNote.includes('zersetzungsrate') ||
      lowNote.includes('radikale') ||
      lowNote.includes('spannungsriss')
    ) {
      return true;
    }
  }
  return false;
};

const summarizeStandardRows = (rows = [], listCode) =>
  rows.map((r) => {
    const temps = [];
    if (r.t30) temps.push(`30 °C (A₂\u00A0${r.t30})`);
    if (r.t40) temps.push(`40 °C (A₂\u00A0${r.t40})`);
    if (r.t60) temps.push(`60 °C (A₂\u00A0${r.t60})`);
    if (r.t80) temps.push(`80 °C (A₂\u00A0${r.t80})`);
    const maxLabel = r.maxTemp ? `bis ${r.maxTemp}\u00A0°C` : '';
    const lastA2 = r.t80 || r.t60 || r.t40 || r.t30 || r.a2 || '';
    return {
      listCode,
      conc: r.conc,
      headline: maxLabel
        ? `${r.conc} · ${maxLabel}${lastA2 ? ` (A₂\u00A0${lastA2})` : ''}`
        : `${r.conc} · ${temps.join(' / ')}`,
      detail: temps.join(' · '),
      notes: r.notes,
    };
  });

export default function DibtResistanceCheck({ onNavigate, onOpenRequestModal }) {
  const [chemQuery, setChemQuery] = useState('');
  const [activeTab, setActiveTab] = useState('top');
  const [selectedMedium, setSelectedMedium] = useState(
    () => ALL_MEDIA.find((m) => m.id === 'salzsaeure') || ALL_MEDIA[0]
  );
  const [showLegend, setShowLegend] = useState(false);

  const filteredChemicals = useMemo(() => {
    const q = chemQuery.toLowerCase().trim();
    const base = ALL_MEDIA.filter((item) => {
      if (q) return true; // Bei aktiver Suche immer über alle Medien suchen
      if (activeTab === 'top') return Boolean(item.isTop);
      if (activeTab === 'alle') return true;
      return item.category === activeTab;
    });

    if (!q) return base;

    const scoreItem = (c) => {
      const nameLow = (c.name || '').toLowerCase();
      const formAsciiLow = (c.formulaAscii || '').toLowerCase();
      const formLow = (c.formula || '').toLowerCase();
      const aliasLows = Array.isArray(c.aliases) ? c.aliases.map((a) => a.toLowerCase()) : [];

      if (formAsciiLow === q || formLow === q || nameLow === q || aliasLows.includes(q)) return 0;
      if (nameLow.startsWith(q) || aliasLows.some((a) => a.startsWith(q))) return c.isTop ? 1 : 2;
      if (formAsciiLow.startsWith(q) || formLow.startsWith(q)) return c.isTop ? 2 : 3;
      if (c.isTop) return 4;
      return 5;
    };

    return base
      .filter((c) => {
        const nameHit = (c.name || '').toLowerCase().includes(q);
        const formHit = (c.formula || '').toLowerCase().includes(q);
        const asciiHit = (c.formulaAscii || '').toLowerCase().includes(q);
        const aliasHit = Array.isArray(c.aliases)
          ? c.aliases.some((a) => a.toLowerCase().includes(q))
          : false;
        return nameHit || formHit || asciiHit || aliasHit;
      })
      .sort((a, b) => {
        const sa = scoreItem(a);
        const sb = scoreItem(b);
        if (sa !== sb) return sa - sb;
        return a.name.localeCompare(b.name, 'de');
      });
  }, [chemQuery, activeTab]);

  // 6 Konstruktionswerkstoffe exakt auf Basis der DIBt Medienlisten 40 auswerten
  const materialCards = useMemo(() => {
    if (!selectedMedium) return [];
    const l = selectedMedium.lists || {};

    // 1. PE 100 RC (DIBt 40-1.1)
    const peRows = l.pe || [];
    const peCard = {
      key: 'pe-polyethylen',
      name: 'PE 100 RC (Polyethylen)',
      norm: 'DIBt 40-1.1',
      status:
        peRows.length === 0
          ? 'none'
          : rowHasHighA2OrWarn(peRows)
          ? 'warn'
          : 'ok',
      lines: summarizeStandardRows(peRows, '40-1.1'),
      emptyText: 'Nicht in DIBt-Positivliste 40-1.1 für PE gelistet.',
    };

    // 2. PP (DIBt 40-1.2 & GFK/PP 40-3.2)
    const ppRows = l.pp || [];
    const gfkPpRows = l.gfk_pp || [];
    const ppLines = [
      ...summarizeStandardRows(ppRows, 'PP · 40-1.2'),
      ...gfkPpRows.map((r) => ({
        listCode: 'GFK/PP · 40-3.2',
        conc: r.conc,
        headline: `${r.conc} · ${r.maxTempText}`,
        detail: '',
        notes: r.notes,
      })),
    ];
    const ppCard = {
      key: 'pp-polypropylen',
      name: 'PP (Polypropylen)',
      norm: 'DIBt 40-1.2 & 40-3.2 (GFK/PP)',
      status:
        ppRows.length === 0 && gfkPpRows.length === 0
          ? 'none'
          : rowHasHighA2OrWarn([...ppRows, ...gfkPpRows])
          ? 'warn'
          : 'ok',
      lines: ppLines,
      emptyText: 'Nicht in DIBt-Positivliste 40-1.2 / 40-3.2 gelistet.',
    };

    // 3. PVC-U / PVC-C (DIBt 40-1.4, 40-1.5 & GFK/PVC-U 40-3.4)
    const pvcuRows = l.pvcu || [];
    const pvccRows = l.pvcc || [];
    const gfkPvcuRows = l.gfk_pvcu || [];
    const pvcLines = [
      ...summarizeStandardRows(pvcuRows, 'PVC-U · 40-1.4'),
      ...pvccRows.map((r) => ({
        listCode: 'PVC-C · 40-1.5',
        conc: r.conc,
        headline: `${r.conc} · bis ${r.maxTempText} (A₂ 1,0)`,
        detail: '',
        notes: r.notes,
      })),
      ...gfkPvcuRows.map((r) => ({
        listCode: 'GFK/PVC-U · 40-3.4',
        conc: r.conc,
        headline: `${r.conc} · ${r.maxTempText}`,
        detail: '',
        notes: r.notes,
      })),
    ];
    const pvcCard = {
      key: 'pvc-polyvinylchlorid',
      name: 'PVC-U / PVC-C',
      norm: 'DIBt 40-1.4 · 40-1.5 · 40-3.4',
      status:
        pvcLines.length === 0
          ? 'none'
          : rowHasHighA2OrWarn([...pvcuRows, ...pvccRows, ...gfkPvcuRows])
          ? 'warn'
          : 'ok',
      lines: pvcLines,
      emptyText: 'Nicht in DIBt-Positivlisten 40-1.4 / 1.5 / 3.4 gelistet.',
    };

    // 4. PVDF (DIBt 40-1.3; Hinweis: 40-3.3 GFK/PVDF wurde vom DIBt zurückgezogen)
    const pvdfRows = l.pvdf || [];
    const pvdfLines = pvdfRows.map((r) => ({
      listCode: '40-1.3',
      conc: r.conc,
      headline: `${r.conc} · bis ${r.maxTempText} °C${r.a2 ? ` (A₂ ${r.a2})` : ''}`,
      detail: '',
      notes: r.notes,
    }));
    const pvdfCard = {
      key: 'pvdf',
      name: 'PVDF (Fluorpolymer)',
      norm: 'DIBt 40-1.3',
      status:
        pvdfRows.length === 0
          ? 'none'
          : rowHasHighA2OrWarn(pvdfRows)
          ? 'warn'
          : 'ok',
      lines: pvdfLines,
      emptyText: 'Nicht in DIBt-Positivliste 40-1.3 für PVDF gelistet.',
    };

    // 5. ECTFE (Halar®) – Sonder-Fluorpolymer außerhalb DIBt 40
    const ectfeCard = {
      key: 'ectfe',
      name: 'ECTFE (Halar®)',
      norm: 'Hochleistungs-Fluorpolymer',
      status: 'special',
      lines: [],
      specialText:
        'Nicht in DIBt-Liste 40 geführt · Sehr hohe chemische & Permeationsbeständigkeit. Individuelle Prüfung anhand Ihres SDB.',
    };

    // 6. PFA – Vollfluorpolymer außerhalb DIBt 40
    const pfaCard = {
      key: 'pfa',
      name: 'PFA (Perfluoralkoxy)',
      norm: 'Vollfluorpolymer',
      status: 'special',
      lines: [],
      specialText:
        'Nicht in DIBt-Liste 40 geführt · Nahezu universelle chemische Inertheit bei hohen Temperaturen. Auslegung anhand Ihres SDB.',
    };

    return [peCard, ppCard, pvcCard, pvdfCard, ectfeCard, pfaCard];
  }, [selectedMedium]);

  const cardTheme = (status) => {
    if (status === 'ok') {
      return {
        wrap: 'bg-emerald-50/80 border-emerald-200 text-emerald-950',
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />,
        badge: 'bg-emerald-100 text-emerald-900 border-emerald-200',
        badgeText: 'In DIBt 40 gelistet',
      };
    }
    if (status === 'warn') {
      return {
        wrap: 'bg-amber-50/80 border-amber-200 text-amber-950',
        icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />,
        badge: 'bg-amber-100 text-amber-900 border-amber-200',
        badgeText: 'Auflage / A₂ > 1,4 beachten',
      };
    }
    if (status === 'special') {
      return {
        wrap: 'bg-slate-50 border-slate-200 text-slate-800',
        icon: <FlaskConical className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />,
        badge: 'bg-slate-200/70 text-slate-700 border-slate-300/70',
        badgeText: 'Außerhalb DIBt 40 (SDB)',
      };
    }
    return {
      wrap: 'bg-neutral-100/80 border-neutral-200 text-slate-600',
      icon: <MinusCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />,
      badge: 'bg-neutral-200/80 text-slate-600 border-neutral-300/60',
      badgeText: 'Nicht in Positivliste',
    };
  };

  const uniqueConcSummary = useMemo(() => {
    if (!selectedMedium?.lists) return 'Gemäß DIBt Medienliste 40';
    const set = new Set();
    Object.values(selectedMedium.lists).forEach((arr) => {
      arr.forEach((r) => {
        if (r.conc && r.conc !== '—') set.add(r.conc);
      });
    });
    const list = Array.from(set);
    return list.length > 0 ? list.slice(0, 4).join(' · ') : 'Gemäß DIBt Medienliste 40';
  }, [selectedMedium]);

  return (
    <div
      id="medien-check"
      className="bg-white rounded-3xl border border-neutral-200/90 p-6 sm:p-10 shadow-sm scroll-mt-28"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-7">
        <div className="max-w-3xl">
          <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Interaktiver Beständigkeits-Check nach Medium
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
            Durchsuchen Sie sämtliche{' '}
            <strong className="text-slate-900">{META.totalMedia || ALL_MEDIA.length} Medien</strong>{' '}
            aus den offiziellen <strong className="text-slate-900">DIBt Medienlisten 40</strong>{' '}
            (Ausgabe {META.edition || 'Juni 2025'}) – inklusive Konzentrationen, maximaler
            Betriebstemperatur, A₂-Faktoren und Prüfauflagen (WP).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowLegend((v) => !v)}
          className="inline-flex items-center gap-2 self-start lg:self-end px-3.5 py-2 rounded-xl bg-[#FBF9F5] hover:bg-neutral-100 border border-neutral-200 text-xs font-bold text-slate-700 transition-colors cursor-pointer shrink-0"
        >
          <Info className="w-3.5 h-3.5 text-[#1c5f2e]" />
          <span>{showLegend ? 'DIBt-Legende ausblenden' : 'DIBt-Legende & Kürzel'}</span>
        </button>
      </div>

      {/* Collapsible Official DIBt Legend (Abschnitt 0.4) */}
      {showLegend && (
        <div className="mb-7 p-4 sm:p-5 rounded-2xl bg-[#FBF9F5] border border-neutral-200/90 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-700">
          <div>
            <strong className="text-slate-900 font-mono">≤ GL / VL / TR / H / S:</strong>{' '}
            Gesättigte Lösung / Verdünnte Lösung ≤ 10 % / Technisch rein / Handelsüblich / Suspension
          </div>
          <div>
            <strong className="text-slate-900 font-mono">A₂-Faktor:</strong>{' '}
            Abminderungsfaktor für chem./thermischen Medieneinfluss (A₂ &gt; 1,4 gilt gem. DIBt 0.3 als kritisch)
          </div>
          <div>
            <strong className="text-slate-900 font-mono">WP:</strong>{' '}
            Wiederkehrende Prüfungen nach bauaufsichtlicher Zulassung, mindestens alle 5 Jahre
          </div>
          <div>
            <strong className="text-slate-900 font-mono">40-3.2 / 40-3.4:</strong>{' '}
            Verbundwerkstoffe (GFK mit PP- bzw. PVC-U-Auskleidung; GFK/PVDF 40-3.3 zurückgezogen)
          </div>
        </div>
      )}

      {/* Quick Category Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        {FILTER_TABS.map((tab) => {
          const isActive = activeTab === tab.id && !chemQuery.trim();
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setChemQuery('');
                setActiveTab(tab.id);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#0d2a14] text-white shadow-xs'
                  : 'bg-[#FBF9F5] text-slate-600 hover:text-slate-900 border border-neutral-200/90'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
        {chemQuery.trim() && (
          <span className="text-xs font-mono text-[#1c5f2e] font-bold ml-1">
            Vollsuche aktiv: {filteredChemicals.length} Treffer in {ALL_MEDIA.length} Medien
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Chemical Search + Scrollable List */}
        <div className="lg:col-span-5 bg-[#FBF9F5] rounded-2xl border border-neutral-200/90 p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={chemQuery}
              onChange={(e) => setChemQuery(e.target.value)}
              placeholder="Medium, Formel oder Synonym (z. B. HCl, H2SO4, Akkusäure)..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white border border-neutral-300 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1c5f2e]"
            />
            {chemQuery && (
              <button
                type="button"
                onClick={() => setChemQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Suche löschen"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 px-1">
            <span>
              {chemQuery.trim()
                ? `${filteredChemicals.length} Treffer gefunden`
                : activeTab === 'top'
                ? 'Auswahl der wichtigsten Industriemedien'
                : `${filteredChemicals.length} Einträge aus DIBt Medienliste 40`}
            </span>
            {activeTab === 'top' && !chemQuery.trim() && (
              <button
                type="button"
                onClick={() => setActiveTab('alle')}
                className="text-[#1c5f2e] font-bold hover:underline cursor-pointer"
              >
                Alle {ALL_MEDIA.length} öffnen →
              </button>
            )}
          </div>

          <div className="space-y-1.5 max-h-[455px] overflow-y-auto pr-1">
            {filteredChemicals.length === 0 ? (
              <div className="bg-white rounded-xl border border-neutral-200 p-5 text-center space-y-3">
                <p className="text-xs font-bold text-slate-800">
                  „{chemQuery}“ wurde in der DIBt-Positivliste 40 nicht direkt gefunden.
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Bei Mischsäuren, Sondermedien oder nicht gelisteten Stoffen prüfen unsere
                  Ingenieure die Beständigkeit direkt anhand Ihres Sicherheitsdatenblatts (SDB).
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onOpenRequestModal &&
                    onOpenRequestModal({
                      title: `Beständigkeitsprüfung / SDB für „${chemQuery}“`,
                      type: 'werkstoffe',
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-[#0d2a14] hover:bg-[#1c5f2e] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Medium kostenlos anfragen →
                </button>
              </div>
            ) : (
              filteredChemicals.map((item) => {
                const isSelected = selectedMedium?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedMedium(item)}
                    className={`w-full text-left px-4 py-3 rounded-xl transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-[#0d2a14] text-white shadow-xs border border-[#1c5f2e]'
                        : 'bg-white hover:bg-emerald-50/50 text-slate-900 border border-neutral-200/80 hover:border-[#1c5f2e]/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs sm:text-sm font-extrabold block truncate">
                        {item.name}
                      </span>
                      {item.aliases?.length > 0 && (
                        <span
                          className={`text-[11px] block truncate mt-0.5 ${
                            isSelected ? 'text-emerald-200/80' : 'text-slate-500'
                          }`}
                        >
                          u. a. {item.aliases.join(', ')}
                        </span>
                      )}
                    </div>
                    {item.formula && (
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold shrink-0 ${
                          isSelected
                            ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/30'
                            : 'bg-[#FBF9F5] text-slate-600 border border-neutral-200'
                        }`}
                      >
                        {item.formula}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Evaluation Matrix for ALL 6 Weber Materials */}
        <div className="lg:col-span-7 bg-[#FBF9F5] rounded-2xl border border-neutral-200/90 p-6 sm:p-7 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-neutral-200">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#1c5f2e]">
                <span>{selectedMedium?.category || 'DIBt Medienliste 40'}</span>
                {selectedMedium?.formula && (
                  <>
                    <span className="text-slate-300">·</span>
                    <span className="normal-case text-slate-700">{selectedMedium.formula}</span>
                  </>
                )}
              </div>
              <h4 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
                {selectedMedium?.name}
              </h4>
              <p className="text-xs text-slate-600 mt-1">
                Erfasste Konzentrationen in DIBt 40:{' '}
                <span className="font-semibold text-slate-800">{uniqueConcSummary}</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {materialCards.map((card) => {
              const theme = cardTheme(card.status);
              return (
                <div
                  key={card.key}
                  onClick={() => onNavigate(`/werkstoffe/${card.key}`)}
                  className={`p-4 rounded-xl border ${theme.wrap} flex flex-col justify-between gap-3 cursor-pointer hover:shadow-md transition-all`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-extrabold text-sm block">{card.name}</span>
                        <span className="text-[11px] font-mono opacity-75 block mt-0.5">
                          {card.norm}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 opacity-60 shrink-0 mt-0.5" />
                    </div>

                    <div className="mt-3 space-y-2">
                      {card.lines.length > 0 ? (
                        card.lines.slice(0, 5).map((ln, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2 text-xs leading-snug bg-white/60 rounded-lg p-2 border border-black/5"
                          >
                            {theme.icon}
                            <div className="min-w-0">
                              <span className="font-bold block text-slate-900">
                                {card.lines.some((x) => x.listCode !== card.lines[0].listCode) && (
                                  <span className="font-mono text-[10px] uppercase tracking-wide text-[#1c5f2e] mr-1.5">
                                    [{ln.listCode}]
                                  </span>
                                )}
                                {ln.headline}
                              </span>
                              {ln.notes && (
                                <span className="text-[11px] text-slate-600 block mt-0.5">
                                  Hinweis: {ln.notes}
                                </span>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="flex items-start gap-2 text-xs leading-snug">
                          {theme.icon}
                          <span>{card.specialText || card.emptyText}</span>
                        </div>
                      )}
                      {card.lines.length > 5 && (
                        <div className="text-[11px] font-mono text-slate-600 pl-1">
                          + {card.lines.length - 5} weitere Konzentrations-/Temperaturstufe(n)
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-1 flex items-center justify-between gap-2">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${theme.badge}`}
                    >
                      {theme.badgeText}
                    </span>
                    <span className="text-[11px] font-bold opacity-75">Datenblatt →</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* DIBt Pflichthinweis & Direkt-Anfrage */}
          <div className="p-4 sm:p-5 rounded-xl bg-white border border-neutral-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-600 leading-relaxed">
              <strong className="text-slate-900 block mb-0.5">
                DIBt-Anwendungshinweis & Werkstoffprüfung:
              </strong>
              <span>
                Die Angaben aus den DIBt Medienlisten 40 gelten ausschließlich für handelsübliche,
                technisch reine Einzelmedien in Verbindung mit der bauaufsichtlichen Zulassung –
                nicht für Gemische oder Abfälle. Unsere Werkstofftechnik prüft Ihren konkreten
                Einsatzfall anhand Ihres Sicherheitsdatenblatts (SDB).
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenRequestModal &&
                onOpenRequestModal({
                  title: `Werkstoff- & Behälterauslegung für ${selectedMedium?.name}${
                    selectedMedium?.formula ? ` (${selectedMedium.formula})` : ''
                  }`,
                })
              }
              className="px-4 py-2.5 rounded-xl bg-[#0d2a14] hover:bg-[#1c5f2e] text-white font-bold text-xs whitespace-nowrap transition-colors cursor-pointer shrink-0"
            >
              Medium anfragen →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
