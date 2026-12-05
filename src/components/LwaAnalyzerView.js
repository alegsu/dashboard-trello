"use client";
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import * as XLSX from 'xlsx';
import {
  Search, Globe, ShieldAlert, Smartphone, Clock, Cpu, Settings,
  CheckSquare, Square, ArrowRightCircle, Download, Trash2, X,
  ExternalLink, Phone, Mail, Server, Sparkles, RefreshCw, MapPin, Copy
} from 'lucide-react';
import { GMB_TOTAL_COUNT, POPULAR_GMB_LABELS, findGmbCategory, searchGmbCategories } from '@/utils/gmbCategories';
import SitohEmailModal from './SitohEmailModal';
import { getPrimaryEmailFromLead } from '@/utils/sitohEmailTemplate';

const ITALIAN_REGIONS = [
  'Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Emilia-Romagna',
  'Friuli-Venezia Giulia', 'Lazio', 'Liguria', 'Lombardia', 'Marche',
  'Molise', 'Piemonte', 'Puglia', 'Sardegna', 'Sicilia', 'Toscana',
  'Trentino-Alto Adige', 'Umbria', "Valle d'Aosta", 'Veneto'
];

const GRADE_STYLE = {
  verde: { bg: 'rgba(16, 185, 129, 0.16)', color: '#10b981', border: 'rgba(16, 185, 129, 0.4)', label: 'OK' },
  giallo: { bg: 'rgba(245, 158, 11, 0.16)', color: '#f59e0b', border: 'rgba(245, 158, 11, 0.4)', label: 'Parziale' },
  rosso: { bg: 'rgba(239, 68, 68, 0.16)', color: '#ef4444', border: 'rgba(239, 68, 68, 0.4)', label: 'Critico' },
  nd: { bg: 'rgba(100, 116, 139, 0.15)', color: '#94a3b8', border: 'rgba(100, 116, 139, 0.35)', label: 'N/D' }
};

function scoreColor(score) {
  if (score >= 55) return '#ef4444'; // Hot sales opportunity!
  if (score >= 30) return '#f59e0b';
  return '#10b981';
}

function GradeBadge({ grade, score, summary }) {
  const st = GRADE_STYLE[grade] || GRADE_STYLE.nd;
  return (
    <span
      title={summary || ''}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 8px',
        borderRadius: '12px',
        fontSize: '0.72rem',
        fontWeight: 700,
        background: st.bg,
        color: st.color,
        border: `1px solid ${st.border}`,
        whiteSpace: 'nowrap'
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: st.color }} />
      {st.label}
      {typeof score === 'number' && grade !== 'nd' ? ` (${score})` : ''}
    </span>
  );
}

const DESIGN_OPTIONS = [
  { id: 'NONE', label: '— Valuta Design', badge: 'Non valutato', color: '#94a3b8', bg: 'rgba(148,163,184,0.14)', deltaText: '' },
  { id: 'MODERNO', label: '✨ Bello / Moderno', badge: '✨ Moderno', color: '#10b981', bg: 'rgba(16,185,129,0.16)', deltaText: '-15 opp.' },
  { id: 'DATATO', label: '😐 Datato / Migliorabile', badge: '😐 Datato', color: '#f59e0b', bg: 'rgba(245,158,11,0.16)', deltaText: '+25 opp.' },
  { id: 'BRUTTO', label: '💀 Brutto / Obsoleto', badge: '💀 Brutto', color: '#ef4444', bg: 'rgba(239,68,68,0.16)', deltaText: '+45 opp.' }
];
const DESIGN_MAP = Object.fromEntries(DESIGN_OPTIONS.map(d => [d.id, d]));

function getTechHealth(lead) {
  if (!lead) return 0;
  if (typeof lead.technicalScore === 'number' && lead.technicalScore > 0) return lead.technicalScore;
  if (!lead.reachable) return 0;
  const rawTechOpp = lead.audit?.opportunity_score ?? lead.opportunityScore ?? 0;
  return Math.max(0, Math.min(100, 100 - rawTechOpp));
}

export default function LwaAnalyzerView({ currentUser, activeWorkspace = 'ShinyUp', onOpportunitiesPromoted, onOpportunitySynced, onPipelineUpdated }) {
  // API Key settings
  const [apiStatus, setApiStatus] = useState({ configured: false, masked: '' });
  const [showApiModal, setShowApiModal] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [savingApiKey, setSavingApiKey] = useState(false);

  // Campaigns & Quick Audits history
  const [campaigns, setCampaigns] = useState([]);
  const [quickAudits, setQuickAudits] = useState([]);
  const [activeSource, setActiveSource] = useState('quick'); // 'quick' | <campaignId>
  const [activeCampaign, setActiveCampaign] = useState(null);
  const [leads, setLeads] = useState([]);
  const [loadingList, setLoadingList] = useState(false);

  // Quick Single Website Audit Form
  const [quickUrl, setQuickUrl] = useState('');
  const [quickName, setQuickName] = useState('');
  const [quickSector, setQuickSector] = useState('');
  const [showQuickGmbDropdown, setShowQuickGmbDropdown] = useState(false);
  const [quickCity, setQuickCity] = useState('');
  const [quickDesign, setQuickDesign] = useState('NONE');
  const [quickRunning, setQuickRunning] = useState(false);
  const [quickError, setQuickError] = useState('');
  const [updatingDesignId, setUpdatingDesignId] = useState(null);

  // Places Discovery Form
  const [showDiscoveryPanel, setShowDiscoveryPanel] = useState(false);
  const [discCategory, setDiscCategory] = useState('');
  const [discGoogleType, setDiscGoogleType] = useState(null);
  const [discStrictCategory, setDiscStrictCategory] = useState(false);
  const [showGmbDropdown, setShowGmbDropdown] = useState(false);
  const [discRegion, setDiscRegion] = useState('');
  const [discCity, setDiscCity] = useState('');
  const [discCaps, setDiscCaps] = useState('');
  const [discStrictCap, setDiscStrictCap] = useState(false);
  const [discExclude, setDiscExclude] = useState('');
  const [discCompaniesOnly, setDiscCompaniesOnly] = useState(false);
  const [discMax, setDiscMax] = useState('25');
  const [discRunning, setDiscRunning] = useState(false);
  const [discProgress, setDiscProgress] = useState({ done: 0, total: 0, text: '' });
  const [discError, setDiscError] = useState('');

  // Table Filters & Selection
  const [filterSearch, setFilterSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterWebsite, setFilterWebsite] = useState('ALL');
  const [filterEmail, setFilterEmail] = useState('ALL'); // ALL | WITH_EMAIL | WITHOUT_EMAIL
  const [filterContacted, setFilterContacted] = useState('ALL'); // ALL | NOT_CONTACTED | CONTACTED | REPLIED | DECLINED
  const [filterGrade, setFilterGrade] = useState('ALL');
  const [filterOppState, setFilterOppState] = useState('ALL'); // ALL | NOT_PROMOTED | PROMOTED
  const [selectedIds, setSelectedIds] = useState([]);
  const [promoting, setPromoting] = useState(false);
  const [runningLevel2, setRunningLevel2] = useState(false);
  const [reauditing, setReauditing] = useState(false);
  const [findingEmails, setFindingEmails] = useState(false);
  const [findEmailsProgress, setFindEmailsProgress] = useState('');

  // Detail Drawer
  const [detailLead, setDetailLead] = useState(null);
  const [manualEmailInput, setManualEmailInput] = useState('');
  const [savingManualEmail, setSavingManualEmail] = useState(false);
  const [toast, setToast] = useState('');

  // Sitoh! Outreach Email & IMAP Monitor (attivo SOLO sullo spazio Sitoh!)
  const isSitohWorkspace = String(activeWorkspace || '').toLowerCase().includes('sitoh');
  const [outreachModal, setOutreachModal] = useState({ open: false, tab: 'compose', leads: [] });
  const [outreachEmails, setOutreachEmails] = useState([]);
  const [mailCfgStatus, setMailCfgStatus] = useState({ smtpConfigured: false, imapConfigured: false });

  useEffect(() => {
    if (!isSitohWorkspace) {
      setOutreachModal({ open: false, tab: 'compose', leads: [] });
      setOutreachEmails([]);
    }
  }, [isSitohWorkspace]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(prev => (prev === msg ? '' : prev)), 2800);
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const wsParam = encodeURIComponent(activeWorkspace || 'ShinyUp');
      const [resSet, resCamp, resMailCfg, resOutreach] = await Promise.all([
        fetch('/api/lwa/settings', { cache: 'no-store' }),
        fetch(`/api/lwa/campaigns?workspace=${wsParam}`, { cache: 'no-store' }),
        isSitohWorkspace ? fetch(`/api/lwa/mail-config?workspace=${wsParam}`, { cache: 'no-store' }) : Promise.resolve(null),
        isSitohWorkspace ? fetch(`/api/lwa/outreach?workspace=${wsParam}`, { cache: 'no-store' }) : Promise.resolve(null)
      ]);
      if (resSet.ok) setApiStatus(await resSet.json());
      if (isSitohWorkspace && resMailCfg?.ok) setMailCfgStatus(await resMailCfg.json());
      if (isSitohWorkspace && resOutreach?.ok) {
        const od = await resOutreach.json();
        setOutreachEmails(od.emails || []);
      } else if (!isSitohWorkspace) {
        setOutreachEmails([]);
      }
      if (resCamp.ok) {
        const data = await resCamp.json();
        setCampaigns(data.campaigns || []);
        setQuickAudits(data.quickAudits || []);
        setActiveSource('quick');
        setActiveCampaign(null);
        setSelectedIds([]);
        setFilterCategory('ALL');
        setDetailLead(null);
        setLeads(data.quickAudits || []);
      }
    } catch (e) {
      console.error(e);
    }
  }, [activeWorkspace, isSitohWorkspace]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    setManualEmailInput(getPrimaryEmailFromLead(detailLead) || '');
  }, [detailLead?.id]);

  const selectCampaign = async (campId) => {
    setSelectedIds([]);
    setFilterCategory('ALL');
    if (campId === 'quick') {
      setActiveSource('quick');
      setActiveCampaign(null);
      setLeads(quickAudits);
      return;
    }
    setActiveSource(campId);
    setLoadingList(true);
    try {
      const res = await fetch(`/api/lwa/campaigns/${campId}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setActiveCampaign(data);
        setLeads(data.leads || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingList(false);
    }
  };

  // Save Google Places API Key
  const handleSaveApiKey = async () => {
    setSavingApiKey(true);
    try {
      const res = await fetch('/api/lwa/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKeyInput })
      });
      const data = await res.json();
      if (res.ok) {
        setApiStatus({ configured: data.configured, masked: data.masked || '' });
        setShowApiModal(false);
        setApiKeyInput('');
        showToast(data.configured ? 'Google Places API Key salvata ✓' : 'Chiave rimossa');
      }
    } finally {
      setSavingApiKey(false);
    }
  };

  // 1. SINGLE WEBSITE QUICK AUDIT
  const handleQuickAudit = async (e) => {
    e.preventDefault();
    if (!quickUrl.trim()) return;
    setQuickError('');
    setQuickRunning(true);
    try {
      const res = await fetch('/api/lwa/quick-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: quickUrl.trim(),
          businessName: quickName.trim(),
          sector: quickSector.trim(),
          city: quickCity.trim(),
          designRating: quickDesign,
          includeWhois: true,
          workspace: activeWorkspace
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setQuickError(data.error || 'Errore durante analisi sito');
        return;
      }
      const newLead = data.lead;
      setQuickAudits(prev => [newLead, ...prev]);
      setActiveSource('quick');
      setActiveCampaign(null);
      setLeads(prev => (activeSource === 'quick' ? [newLead, ...prev] : [newLead, ...quickAudits]));
      setDetailLead(newLead);
      setQuickUrl('');
      setQuickName('');
      setQuickSector('');
      setQuickCity('');
      setQuickDesign('NONE');
      showToast(`✅ Analisi completata: punteggio opportunità ${newLead.opportunityScore}/100`);
    } catch {
      setQuickError('Errore di connessione durante l’analisi');
    } finally {
      setQuickRunning(false);
    }
  };

  // 2. BATCH GOOGLE PLACES DISCOVERY + CHUNKED AUDIT (ZERO VERCEL TIMEOUT!)
  const handleStartDiscovery = async (e) => {
    e.preventDefault();
    if (!discCategory.trim()) return;
    setDiscError('');
    setDiscRunning(true);
    setDiscProgress({ done: 0, total: 0, text: 'Ricerca aziende su Google Places…' });

    try {
      const res = await fetch('/api/lwa/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: discCategory.trim(),
          googleType: discGoogleType || findGmbCategory(discCategory)?.googleType || null,
          strictCategory: Boolean(discStrictCategory),
          region: discRegion,
          city: discCity.trim(),
          caps: discCaps.trim(),
          strictCapFilter: discStrictCap,
          excludeKeywords: discExclude.trim(),
          companiesOnly: discCompaniesOnly,
          maxResults: parseInt(discMax, 10) || 25,
          createdById: currentUser?.id || null,
          workspace: activeWorkspace
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setDiscError(data.error || 'Errore ricerca Google Places');
        setDiscRunning(false);
        return;
      }

      const camp = data.campaign;
      const initialLeads = data.leads || [];
      setCampaigns(prev => [camp, ...prev]);
      setActiveSource(camp.id);
      setActiveCampaign(camp);
      setLeads(initialLeads);
      setSelectedIds([]);
      setShowDiscoveryPanel(false);

      if (initialLeads.length === 0) {
        setDiscRunning(false);
        setDiscProgress({ done: 0, total: 0, text: '' });
        showToast('Nessuna azienda trovata per questi criteri');
        return;
      }

      // Analizza in lotti da 5 siti alla volta per aggiornare la UI live senza mai superare i limiti serverless
      const BATCH_SIZE = 5;
      let doneCount = 0;
      const leadMap = new Map(initialLeads.map(l => [l.id, l]));

      for (let i = 0; i < initialLeads.length; i += BATCH_SIZE) {
        const chunk = initialLeads.slice(i, i + BATCH_SIZE);
        setDiscProgress({
          done: doneCount,
          total: initialLeads.length,
          text: `Analisi 4 pilastri siti web (${doneCount}/${initialLeads.length})…`
        });

        try {
          const auditRes = await fetch('/api/lwa/audit-batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              campaignId: camp.id,
              leadIds: chunk.map(c => c.id)
            })
          });
          if (auditRes.ok) {
            const auditData = await auditRes.json();
            for (const u of auditData.leads || []) {
              leadMap.set(u.id, u);
            }
          }
        } catch (batchErr) {
          console.error('Batch audit error:', batchErr);
        }

        doneCount += chunk.length;
        const sorted = Array.from(leadMap.values()).sort((a, b) => (b.opportunityScore || 0) - (a.opportunityScore || 0));
        setLeads(sorted);
      }

      setDiscProgress({ done: initialLeads.length, total: initialLeads.length, text: 'Analisi completata!' });
      setCampaigns(prev => prev.map(c => (c.id === camp.id ? { ...c, totalAnalyzed: initialLeads.length, status: 'DONE' } : c)));
      showToast(`✅ Analizzate ${initialLeads.length} aziende!`);
    } catch {
      setDiscError('Errore di rete durante la ricerca');
    } finally {
      setDiscRunning(false);
    }
  };

  // 3. PROMOTE TO OPPORTUNITÀ (Single checkbox or Bulk)
  const handlePromoteLeads = async (idsToPromote, { sendToPipeline = false } = {}) => {
    if (!idsToPromote || idsToPromote.length === 0) return;
    setPromoting(true);
    try {
      const res = await fetch('/api/lwa/promote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadIds: idsToPromote,
          brand: activeWorkspace,
          workspace: activeWorkspace,
          spottedById: currentUser?.id || null,
          sendToPipeline,
          pipelineStage: 'OPPORTUNITA'
        })
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Errore passaggio in Opportunità / Pipeline');
        return;
      }

      const map = data.leadOpportunityMap || {};
      const applyMap = (list) => list.map(l => (map[l.id] ? { ...l, opportunityId: map[l.id] } : l));
      setLeads(applyMap);
      setQuickAudits(applyMap);
      setDetailLead(prev => (prev && map[prev.id] ? { ...prev, opportunityId: map[prev.id] } : prev));
      setSelectedIds(prev => prev.filter(id => !map[id]));

      if (data.opportunities?.length > 0) {
        onOpportunitiesPromoted?.(data.opportunities);
      }
      if (sendToPipeline) {
        onPipelineUpdated?.();
        showToast(
          data.pipelineCreatedCount > 0
            ? `🤝 ${data.pipelineCreatedCount} ${data.pipelineCreatedCount === 1 ? 'attività inserita' : 'attività inserite'} in Pipeline (🎯 Opportunità)!`
            : '🤝 Attività già presente e aggiornata in Pipeline!'
        );
      } else {
        showToast(
          data.createdCount > 0
            ? `🎯 ${data.createdCount} ${data.createdCount === 1 ? 'attività passata' : 'attività passate'} in Opportunità!`
            : 'Già presente nelle Opportunità'
        );
      }
    } catch {
      alert('Errore di connessione');
    } finally {
      setPromoting(false);
    }
  };

  // 3b. UPDATE DESIGN RATING (5° pilastro estetico -> ricalcola punteggio e sincronizza Opportunità!)
  const handleUpdateDesign = async (leadId, newDesign) => {
    setUpdatingDesignId(leadId);
    try {
      const res = await fetch(`/api/lwa/leads/${leadId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ designRating: newDesign })
      });
      const data = await res.json();
      if (res.ok && data.lead) {
        const update = (list) => list.map(x => (x.id === leadId ? data.lead : x));
        setLeads(update);
        setQuickAudits(update);
        setDetailLead(prev => (prev && prev.id === leadId ? data.lead : prev));
        if (data.syncedOpportunity) {
          onOpportunitySynced?.(data.syncedOpportunity);
        }
        const dm = DESIGN_MAP[newDesign] || DESIGN_MAP.NONE;
        showToast(`🎨 Design aggiornato (${dm.badge}) → Opportunità ${data.lead.opportunityScore}/100`);
      }
    } catch {
      showToast('Errore aggiornamento valutazione design');
    } finally {
      setUpdatingDesignId(null);
    }
  };

  // 4b. RE-AUDIT SITI (es. siti precedentemente KO o da aggiornare)
  const handleReauditLeads = async (idsToAudit) => {
    if (!idsToAudit || idsToAudit.length === 0 || reauditing) return;
    setReauditing(true);
    try {
      const BATCH_SIZE = 5;
      let updatedCount = 0;
      let recoveredCount = 0;
      for (let i = 0; i < idsToAudit.length; i += BATCH_SIZE) {
        const chunk = idsToAudit.slice(i, i + BATCH_SIZE);
        const res = await fetch('/api/lwa/audit-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            campaignId: activeCampaign?.id || null,
            leadIds: chunk
          })
        });
        if (res.ok) {
          const data = await res.json();
          const byId = new Map((data.leads || []).map(l => [l.id, l]));
          updatedCount += byId.size;
          recoveredCount += (data.leads || []).filter(l => l.reachable).length;
          const update = (list) => list.map(l => byId.get(l.id) || l);
          setLeads(update);
          setQuickAudits(update);
          setDetailLead(prev => (prev && byId.has(prev.id) ? byId.get(prev.id) : prev));
        }
      }
      showToast(`🔄 Ri-analisi completata (${updatedCount} siti · ${recoveredCount} raggiungibili)!`);
    } catch {
      showToast('Errore durante la ri-analisi dei siti');
    } finally {
      setReauditing(false);
    }
  };

  // 4c. RECUPERO APPROFONDITO EMAIL (Contatti, Privacy, Iubenda, Cloudflare, Sitemap, MX)
  const handleFindEmails = async (idsToScan) => {
    if (!idsToScan || idsToScan.length === 0 || findingEmails) return;
    setFindingEmails(true);
    let done = 0;
    let totalFound = 0;
    try {
      const CHUNK = 5;
      for (let i = 0; i < idsToScan.length; i += CHUNK) {
        const chunk = idsToScan.slice(i, i + CHUNK);
        setFindEmailsProgress(`${Math.min(idsToScan.length, done + chunk.length)}/${idsToScan.length}`);
        const res = await fetch('/api/lwa/find-emails', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ leadIds: chunk })
        });
        if (res.ok) {
          const data = await res.json();
          const byId = new Map((data.leads || []).map(l => [l.id, l]));
          totalFound += Number(data.foundCount || 0);
          const update = (list) => list.map(l => byId.get(l.id) || l);
          setLeads(update);
          setQuickAudits(update);
          setDetailLead(prev => {
            if (!prev || !byId.has(prev.id)) return prev;
            const updated = byId.get(prev.id);
            const firstEm = getPrimaryEmailFromLead(updated);
            if (firstEm) setManualEmailInput(firstEm);
            return updated;
          });
          for (const opp of (data.syncedOpportunities || [])) {
            onOpportunitySynced?.(opp);
          }
        }
        done += chunk.length;
      }
      showToast(
        totalFound > 0
          ? `✉️ Recuperate +${totalFound} nuove email da Contatti/Privacy/Iubenda!`
          : `🔍 Scansione approfondita completata (${done} siti controllati)`
      );
    } catch {
      showToast('Errore durante il recupero email');
    } finally {
      setFindingEmails(false);
      setFindEmailsProgress('');
    }
  };

  // 4d. SALVA / AGGIORNA EMAIL MANUALE SU LEAD (E SINCRONIZZA CON OPPORTUNITÀ / PIPELINE)
  const handleSaveManualEmail = async (leadId, emailValue) => {
    if (!leadId || savingManualEmail) return;
    setSavingManualEmail(true);
    try {
      const res = await fetch(`/api/lwa/leads/${leadId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: String(emailValue || '').trim() })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(`⚠️ ${data.error || 'Email non valida'}`);
        return;
      }
      if (data.lead) {
        const update = (list) => list.map(l => (l.id === leadId ? data.lead : l));
        setLeads(update);
        setQuickAudits(update);
        setDetailLead(prev => (prev && prev.id === leadId ? data.lead : prev));
        setManualEmailInput(getPrimaryEmailFromLead(data.lead) || '');
        if (data.syncedOpportunity) {
          onOpportunitySynced?.(data.syncedOpportunity);
        }
        showToast(emailValue ? `✉️ Email salvata (${emailValue.trim()}) ✓` : 'Email rimossa');
      }
    } catch {
      showToast('Errore salvataggio email');
    } finally {
      setSavingManualEmail(false);
    }
  };

  // 4. LEVEL 2 ENRICHMENT (WHOIS + Hosting + OpenCorporates)
  const handleRunLevel2 = async (idsToEnrich) => {
    if (!idsToEnrich || idsToEnrich.length === 0) return;
    setRunningLevel2(true);
    try {
      const res = await fetch('/api/lwa/level2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadIds: idsToEnrich.slice(0, 10) })
      });
      const data = await res.json();
      if (res.ok && data.leads) {
        const byId = new Map(data.leads.map(l => [l.id, l]));
        const update = (list) => list.map(l => byId.get(l.id) || l);
        setLeads(update);
        setQuickAudits(update);
        setDetailLead(prev => (prev && byId.has(prev.id) ? byId.get(prev.id) : prev));
        showToast(`🔎 2° Livello (WHOIS & Azienda) completato per ${data.leads.length} siti!`);
      }
    } finally {
      setRunningLevel2(false);
    }
  };

  const handleDeleteCampaign = async (id) => {
    if (!window.confirm('Eliminare questa ricerca e tutti i suoi risultati?')) return;
    const res = await fetch(`/api/lwa/campaigns/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setCampaigns(prev => prev.filter(c => c.id !== id));
      if (activeSource === id) {
        setActiveSource('quick');
        setActiveCampaign(null);
        setLeads(quickAudits);
      }
      showToast('Ricerca eliminata');
    }
  };

  const handleDeleteQuickLead = async (id) => {
    if (!window.confirm('Eliminare questa analisi dallo storico?')) return;
    const res = await fetch(`/api/lwa/quick-audit?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      setQuickAudits(prev => prev.filter(l => l.id !== id));
      setLeads(prev => prev.filter(l => l.id !== id));
      if (detailLead?.id === id) setDetailLead(null);
    }
  };

  // Export Excel (.xlsx)
  const handleExportExcel = () => {
    if (!filteredLeads.length) return;
    const rows = filteredLeads.map(l => {
      const audit = l.audit || {};
      const whois = l.level2?.whois || audit.whois || {};
      return {
        'Score Opp.': l.opportunityScore,
        Priorità: l.opportunityLabel,
        Azienda: l.name,
        Categoria: l.category,
        Città: l.city,
        CAP: l.cap,
        Telefono: l.phone || (audit.contacts?.phones?.[0] || ''),
        Email: (audit.contacts?.emails || []).join(', '),
        'Sito Web': l.website || 'ASSENTE',
        'Instagram': audit.contacts?.socials?.instagram || '',
        'Facebook': audit.contacts?.socials?.facebook || '',
        'Normativa GDPR': `${l.normativaGrade.toUpperCase()} (${l.normativaScore}) - ${audit.normativa?.summary || ''}`,
        CMS: l.cmsSummary || 'N/D',
        Responsive: `${l.responsiveGrade.toUpperCase()} (${l.responsiveScore})`,
        Aggiornamento: `${l.aggiornamentoGrade.toUpperCase()} (${l.aggiornamentoScore}) - ${audit.aggiornamento?.summary || ''}`,
        Hosting: whois.hosting_provider || '',
        Registrar: whois.registrar || '',
        'Leve Commerciali': (audit.sales_pitch_points || []).join(' | '),
        'In Opportunità': l.opportunityId ? 'SÌ' : 'NO'
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Analisi Web LWA');
    XLSX.writeFile(wb, `ShinyUp_Analisi_Web_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Distinct GMB categories returned in current view
  const leadCategories = useMemo(() => {
    const map = new Map();
    for (const l of leads) {
      const cat = String(l.category || '').trim();
      if (!cat) continue;
      const key = cat.toLowerCase();
      if (!map.has(key)) map.set(key, { key, label: cat, count: 0 });
      map.get(key).count++;
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it'));
  }, [leads]);

  const gmbSuggestions = useMemo(() => searchGmbCategories(discCategory, 30), [discCategory]);
  const quickGmbSuggestions = useMemo(() => searchGmbCategories(quickSector, 30), [quickSector]);
  const matchedGmbCat = useMemo(() => findGmbCategory(discCategory), [discCategory]);

  // Indice cross-campagna dei contatti già raggiunti via email (match per ID, email o nome attività!)
  const outreachLookup = useMemo(() => {
    const byLeadId = new Map();
    const byEmail = new Map();
    const byName = new Map();
    const rank = (status) => (status === 'REPLIED' ? 3 : status === 'DECLINED' ? 2 : status === 'SENT' ? 1 : 0);
    const putBest = (map, key, rec) => {
      if (!key) return;
      const existing = map.get(key);
      if (!existing || rank(rec.status) > rank(existing.status)) {
        map.set(key, rec);
      }
    };
    for (const em of outreachEmails) {
      if (!em || em.status === 'ERROR') continue;
      if (em.lwaLeadId) putBest(byLeadId, em.lwaLeadId, em);
      const normEm = String(em.toEmail || '').trim().toLowerCase();
      if (normEm) putBest(byEmail, normEm, em);
      const normName = String(em.businessName || '').trim().toLowerCase();
      if (normName && normName.length >= 3) putBest(byName, normName, em);
    }
    return { byLeadId, byEmail, byName };
  }, [outreachEmails]);

  const getOutreachForLead = useCallback((lead) => {
    if (!lead || !isSitohWorkspace) return null;
    if (outreachLookup.byLeadId.has(lead.id)) return outreachLookup.byLeadId.get(lead.id);
    const allLeadEmails = lead.audit?.contacts?.emails || [];
    for (const em of allLeadEmails) {
      const k = String(em || '').trim().toLowerCase();
      if (k && outreachLookup.byEmail.has(k)) return outreachLookup.byEmail.get(k);
    }
    const normName = String(lead.name || '').trim().toLowerCase();
    if (normName && outreachLookup.byName.has(normName)) return outreachLookup.byName.get(normName);
    return null;
  }, [outreachLookup, isSitohWorkspace]);

  // Filtered table rows
  const filteredLeads = useMemo(() => {
    const q = filterSearch.trim().toLowerCase();
    return leads.filter(l => {
      if (filterCategory !== 'ALL' && String(l.category || '').trim().toLowerCase() !== filterCategory) return false;
      if (filterWebsite === 'without' && l.website && l.reachable) return false;
      if (filterWebsite === 'with' && !l.website) return false;
      const hasEm = Boolean(getPrimaryEmailFromLead(l));
      if (filterEmail === 'WITH_EMAIL' && !hasEm) return false;
      if (filterEmail === 'WITHOUT_EMAIL' && hasEm) return false;
      if (isSitohWorkspace && filterContacted !== 'ALL') {
        const sent = getOutreachForLead(l);
        if (filterContacted === 'NOT_CONTACTED' && sent) return false;
        if (filterContacted === 'CONTACTED' && !sent) return false;
        if (filterContacted === 'REPLIED' && sent?.status !== 'REPLIED') return false;
        if (filterContacted === 'DECLINED' && sent?.status !== 'DECLINED') return false;
      }
      if (filterGrade !== 'ALL') {
        const grades = [l.normativaGrade, l.responsiveGrade, l.aggiornamentoGrade, l.cmsGrade];
        if (filterGrade === 'rosso' && !grades.includes('rosso')) return false;
        if (filterGrade === 'giallo' && (grades.includes('rosso') || !grades.includes('giallo'))) return false;
        if (filterGrade === 'verde' && (grades.includes('rosso') || grades.includes('giallo'))) return false;
      }
      if (filterOppState === 'NOT_PROMOTED' && l.opportunityId) return false;
      if (filterOppState === 'PROMOTED' && !l.opportunityId) return false;
      if (q) {
        const emailsStr = (l.audit?.contacts?.emails || []).join(' ');
        const hay = [l.name, l.category, l.city, l.cap, l.website, l.cmsSummary, emailsStr].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leads, filterSearch, filterCategory, filterWebsite, filterEmail, filterContacted, filterGrade, filterOppState, isSitohWorkspace, getOutreachForLead]);

  const kpis = useMemo(() => ({
    total: leads.length,
    high: leads.filter(l => l.opportunityScore >= 55).length,
    noSite: leads.filter(l => !l.website || !l.reachable).length,
    withEmail: leads.filter(l => Boolean(getPrimaryEmailFromLead(l))).length,
    contacted: isSitohWorkspace ? leads.filter(l => Boolean(getOutreachForLead(l))).length : 0,
    critical: leads.filter(l => l.normativaGrade === 'rosso' || l.responsiveGrade === 'rosso').length,
    promoted: leads.filter(l => Boolean(l.opportunityId)).length
  }), [leads, isSitohWorkspace, getOutreachForLead]);

  const repliedOutreachCount = useMemo(
    () => outreachEmails.filter(e => e.status === 'REPLIED').length,
    [outreachEmails]
  );

  // Siti idonei per proposta Sitoh!: hanno una email estratta E sito non buono / migliorabile / non ancora contattati (anche cross-campagna!)
  const sitohReadyLeads = useMemo(() => {
    return filteredLeads.filter((l) => {
      const em = getPrimaryEmailFromLead(l);
      if (!em) return false;
      const badSite =
        !l.reachable ||
        (l.opportunityScore || 0) >= 30 ||
        l.designRating === 'BRUTTO' ||
        l.designRating === 'DATATO' ||
        l.normativaGrade === 'rosso' ||
        l.responsiveGrade === 'rosso';
      const alreadySent = Boolean(getOutreachForLead(l));
      return badSite && !alreadySent;
    });
  }, [filteredLeads, getOutreachForLead]);

  const toggleSelect = (id) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    const visibleIds = filteredLeads.map(l => l.id);
    if (visibleIds.every(id => selectedIds.includes(id)) && visibleIds.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleIds);
    }
  };

  const copyPitch = (lead) => {
    const pts = lead.audit?.sales_pitch_points || [];
    const txt = `Leve commerciali per ${lead.name} (${lead.website || 'senza sito'}) — Score ${lead.opportunityScore}/100:\n` + pts.map(p => `- ${p}`).join('\n');
    navigator.clipboard?.writeText(txt).then(() => showToast('Leve commerciali copiate negli appunti ✓'));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {/* TOP BAR: Unified 2-Mode Search Switcher + Clean Contextual Settings */}
      <div style={{ padding: '0.75rem 1.8rem', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', flexWrap: 'wrap', gap: '0.6rem' }}>
          {/* Clean 2-Mode Segmented Toggle */}
          <div style={{ display: 'inline-flex', background: 'var(--bg-primary)', padding: '3px', borderRadius: '8px', border: '1px solid var(--border-color)', gap: '3px' }}>
            <button
              type="button"
              onClick={() => setShowDiscoveryPanel(false)}
              style={{
                padding: '0.36rem 0.78rem',
                borderRadius: '6px',
                border: 'none',
                background: !showDiscoveryPanel ? 'var(--accent-primary)' : 'transparent',
                color: !showDiscoveryPanel ? '#0f172a' : 'var(--text-secondary)',
                fontWeight: 700,
                fontSize: '0.79rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              ⚡ Analisi Singolo Sito
            </button>
            <button
              type="button"
              onClick={() => setShowDiscoveryPanel(true)}
              style={{
                padding: '0.36rem 0.78rem',
                borderRadius: '6px',
                border: 'none',
                background: showDiscoveryPanel ? 'var(--accent-primary)' : 'transparent',
                color: showDiscoveryPanel ? '#0f172a' : 'var(--text-secondary)',
                fontWeight: 700,
                fontSize: '0.79rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <MapPin size={13} /> Ricerca Massiva Places
            </button>
          </div>

          {/* Right Action / Config Group */}
          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {isSitohWorkspace && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setOutreachModal({
                      open: true,
                      tab: outreachEmails.length > 0 && selectedIds.length === 0 ? 'history' : 'compose',
                      leads: selectedIds.length > 0 ? leads.filter(l => selectedIds.includes(l.id)) : sitohReadyLeads.slice(0, 15)
                    })
                  }
                  style={{
                    padding: '0.38rem 0.82rem',
                    borderRadius: '7px',
                    border: 'none',
                    background: '#f97316',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                  title="Invia mail HTML di presentazione Sitoh! e monitora le risposte"
                >
                  <Mail size={13} /> Mail Sitoh!
                  {repliedOutreachCount > 0 && (
                    <span style={{ background: 'rgba(0,0,0,0.24)', color: '#fff', borderRadius: '999px', padding: '0 6px', fontSize: '0.68rem', fontWeight: 800 }}>
                      {repliedOutreachCount} risp.
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setOutreachModal({ open: true, tab: 'settings', leads: [] })}
                  style={{
                    padding: '0.38rem 0.75rem',
                    borderRadius: '7px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-primary)',
                    color: 'var(--text-primary)',
                    fontSize: '0.77rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                  title="Configura Server Email SMTP/IMAP per Sitoh!"
                >
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: mailCfgStatus.smtpConfigured ? '#10b981' : '#f59e0b' }} />
                  Server Mail
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowApiModal(true)}
              style={{
                padding: '0.38rem 0.75rem',
                borderRadius: '7px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '0.77rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
              title="Configura Google Places API Key per le ricerche massive"
            >
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: apiStatus.configured ? '#10b981' : '#ef4444' }} />
              <Settings size={13} /> API Places
            </button>
          </div>
        </div>

        {!showDiscoveryPanel && (
        <form onSubmit={handleQuickAudit} style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            required
            value={quickUrl}
            onChange={e => setQuickUrl(e.target.value)}
            placeholder="Inserisci URL del sito (es. www.hotelbelvedere.it)…"
            style={{ flex: '2 1 260px', padding: '0.55rem 0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.88rem' }}
          />
          <input
            type="text"
            value={quickName}
            onChange={e => setQuickName(e.target.value)}
            placeholder="Nome attività (opz.)"
            style={{ flex: '1 1 150px', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
          />
          <div style={{ position: 'relative', flex: '0.9 1 150px' }}>
            <input
              type="text"
              value={quickSector}
              onFocus={() => setShowQuickGmbDropdown(true)}
              onBlur={() => setTimeout(() => setShowQuickGmbDropdown(false), 180)}
              onChange={e => { setQuickSector(e.target.value); setShowQuickGmbDropdown(true); }}
              placeholder="Categoria GMB (es. Cantiere navale, Hotel…)"
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
            />
            {showQuickGmbDropdown && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 4px)',
                  left: 0,
                  minWidth: '270px',
                  maxHeight: '240px',
                  overflowY: 'auto',
                  background: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  boxShadow: '0 10px 28px rgba(0,0,0,0.45)',
                  zIndex: 500,
                  padding: '0.25rem'
                }}
              >
                <div style={{ padding: '0.25rem 0.5rem', fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-color)', marginBottom: '2px' }}>
                  📍 {GMB_TOTAL_COUNT.toLocaleString('it-IT')} Categorie GMB (o scrivi a mano)
                </div>
                {quickGmbSuggestions.map(cat => (
                  <button
                    key={cat.gcid}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setQuickSector(cat.label);
                      setShowQuickGmbDropdown(false);
                    }}
                    style={{ width: '100%', textAlign: 'left', padding: '0.35rem 0.5rem', borderRadius: '5px', border: 'none', background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '0.78rem', display: 'flex', justifyContent: 'space-between', gap: '6px' }}
                  >
                    <span style={{ fontWeight: 600 }}>{cat.label}</span>
                    <span style={{ fontSize: '0.64rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{cat.gcid}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <input
            type="text"
            value={quickCity}
            onChange={e => setQuickCity(e.target.value)}
            placeholder="Città (opz.)"
            style={{ flex: '0.7 1 100px', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
          />
          <select
            value={quickDesign}
            onChange={e => setQuickDesign(e.target.value)}
            title="Valutazione estetica / design del sito (incide sullo score)"
            style={{ flex: '0.9 1 155px', padding: '0.55rem 0.65rem', borderRadius: '8px', border: quickDesign !== 'NONE' ? `1px solid ${(DESIGN_MAP[quickDesign] || DESIGN_MAP.NONE).color}` : '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.82rem', fontWeight: quickDesign !== 'NONE' ? 700 : 400 }}
          >
            {DESIGN_OPTIONS.map(d => (
              <option key={d.id} value={d.id}>🎨 {d.label}</option>
            ))}
          </select>
          <button
            type="submit"
            disabled={quickRunning}
            style={{
              padding: '0.52rem 1.1rem',
              borderRadius: '7px',
              border: 'none',
              background: '#3b82f6',
              color: '#fff',
              fontWeight: 700,
              fontSize: '0.83rem',
              cursor: quickRunning ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap'
            }}
          >
            <Search size={14} /> {quickRunning ? 'Analisi…' : 'Analizza Sito'}
          </button>
        </form>
        )}
        {!showDiscoveryPanel && quickError && <div style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.4rem' }}>⚠️ {quickError}</div>}
      </div>

      {/* Expandable Google Places Batch Discovery Panel */}
      {showDiscoveryPanel && (
        <div style={{ padding: '1rem 2rem', background: 'rgba(59, 130, 246, 0.06)', borderBottom: '1px solid var(--border-color)' }}>
          <form onSubmit={handleStartDiscovery} style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>🗺️ Nuova Ricerca Massiva Aziende (Google Places API)</strong>
              {!apiStatus.configured && (
                <button type="button" onClick={() => setShowApiModal(true)} style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#ef4444', borderRadius: '6px', padding: '3px 10px', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>
                  ⚠️ Configura prima la Google Places API Key
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.6rem' }}>
              {/* Searchable Official Google Business Profile (GMB) Category Picker */}
              <div style={{ position: 'relative' }}>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    required
                    value={discCategory}
                    onFocus={() => setShowGmbDropdown(true)}
                    onBlur={() => setTimeout(() => setShowGmbDropdown(false), 180)}
                    onChange={e => {
                      const val = e.target.value;
                      setDiscCategory(val);
                      const m = findGmbCategory(val);
                      setDiscGoogleType(m?.googleType || null);
                      setShowGmbDropdown(true);
                    }}
                    placeholder="Categoria Google My Business * (es. Hotel, Idraulico…)"
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.7rem',
                      paddingRight: matchedGmbCat ? '62px' : '0.7rem',
                      borderRadius: '6px',
                      border: matchedGmbCat ? '1px solid #10b981' : '1px solid var(--border-color)',
                      background: 'var(--bg-primary)',
                      color: 'var(--text-primary)',
                      fontSize: '0.84rem'
                    }}
                  />
                  {matchedGmbCat && (
                    <span
                      title={matchedGmbCat.googleType ? `Categoria GMB ufficiale (Google Places type: ${matchedGmbCat.googleType})` : 'Categoria GMB ufficiale'}
                      style={{
                        position: 'absolute',
                        right: '6px',
                        fontSize: '0.65rem',
                        fontWeight: 800,
                        padding: '2px 6px',
                        borderRadius: '10px',
                        background: 'rgba(16, 185, 129, 0.18)',
                        color: '#10b981',
                        border: '1px solid rgba(16, 185, 129, 0.45)',
                        pointerEvents: 'none'
                      }}
                    >
                      GMB ✓
                    </span>
                  )}
                </div>

                {showGmbDropdown && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 4px)',
                      left: 0,
                      right: 0,
                      minWidth: '320px',
                      maxHeight: '300px',
                      overflowY: 'auto',
                      background: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      boxShadow: '0 12px 30px rgba(0,0,0,0.45)',
                      zIndex: 500,
                      padding: '0.3rem'
                    }}
                  >
                    <div style={{ padding: '0.3rem 0.5rem', fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', borderBottom: '1px solid var(--border-color)', marginBottom: '0.2rem', display: 'flex', justifyContent: 'space-between' }}>
                      <span>📍 Categorie Google My Business ({GMB_TOTAL_COUNT.toLocaleString('it-IT')})</span>
                      <span>o scrivi a mano</span>
                    </div>
                    {gmbSuggestions.map(cat => (
                      <button
                        key={cat.gcid}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setDiscCategory(cat.label);
                          setDiscGoogleType(cat.googleType || null);
                          setShowGmbDropdown(false);
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '0.4rem 0.55rem',
                          borderRadius: '6px',
                          border: 'none',
                          background: discCategory.toLowerCase() === cat.label.toLowerCase() ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.5rem',
                          fontSize: '0.8rem'
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700 }}>{cat.label}</div>
                          <div style={{ fontSize: '0.64rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                            gcid:{cat.gcid}
                          </div>
                        </div>
                        {cat.googleType && (
                          <span
                            title="Supporta filtro esatto Google Places API"
                            style={{ fontSize: '0.62rem', padding: '1px 5px', borderRadius: '6px', background: 'rgba(16, 185, 129, 0.16)', color: '#34d399', whiteSpace: 'nowrap', fontWeight: 700 }}
                          >
                            Exact ✓
                          </span>
                        )}
                      </button>
                    ))}
                    {discCategory.trim() && !matchedGmbCat && (
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setDiscGoogleType(null);
                          setShowGmbDropdown(false);
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '0.45rem 0.55rem',
                          marginTop: '0.2rem',
                          borderRadius: '6px',
                          border: '1px dashed var(--border-color)',
                          background: 'rgba(59, 130, 246, 0.1)',
                          color: '#93c5fd',
                          cursor: 'pointer',
                          fontSize: '0.78rem',
                          fontWeight: 600
                        }}
                      >
                        ✍️ Usa categoria libera: &ldquo;{discCategory.trim()}&rdquo;
                      </button>
                    )}
                  </div>
                )}
              </div>
              <select
                value={discRegion}
                onChange={e => setDiscRegion(e.target.value)}
                style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
              >
                <option value="">-- Regione (opz.) --</option>
                {ITALIAN_REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <input
                value={discCity}
                onChange={e => setDiscCity(e.target.value)}
                placeholder="Città (es. Firenze, Verona…)"
                style={{ padding: '0.5rem 0.7rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
              />
              <input
                value={discCaps}
                onChange={e => setDiscCaps(e.target.value)}
                placeholder="CAP separati da virgola (es. 50122, 50123)"
                style={{ padding: '0.5rem 0.7rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
              />
              <input
                value={discExclude}
                onChange={e => setDiscExclude(e.target.value)}
                placeholder="Escludi parole (es. catena, franchise)"
                style={{ padding: '0.5rem 0.7rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
              />
              <select
                value={discMax}
                onChange={e => setDiscMax(e.target.value)}
                style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
              >
                <option value="15">Max 15 attività (veloce)</option>
                <option value="25">Max 25 attività (consigliato)</option>
                <option value="40">Max 40 attività</option>
                <option value="60">Max 60 attività</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', flexWrap: 'wrap' }}>
              <label
                title="Se attivo, mostra solo le attività con il CAP identico. Se disattivo, include anche i comuni limitrofi nella stessa zona (~18-30 km), escludendo sempre risultati fuori area."
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <input type="checkbox" checked={discStrictCap} onChange={e => setDiscStrictCap(e.target.checked)} />
                Filtra solo i CAP esatti inseriti (altrimenti include comuni limitrofi)
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input type="checkbox" checked={discCompaniesOnly} onChange={e => setDiscCompaniesOnly(e.target.checked)} />
                Solo sedi / aziende (S.r.l., S.p.A.)
              </label>
              {(discGoogleType || matchedGmbCat?.googleType) && (
                <label
                  title="Usa strictTypeFiltering su Google Places API per restituire SOLO attività con questa categoria primaria GMB"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#34d399', cursor: 'pointer', fontWeight: 600 }}
                >
                  <input type="checkbox" checked={discStrictCategory} onChange={e => setDiscStrictCategory(e.target.checked)} />
                  🎯 Solo categoria GMB esatta ({discGoogleType || matchedGmbCat?.googleType})
                </label>
              )}
              <button
                type="submit"
                disabled={discRunning}
                style={{ marginLeft: 'auto', padding: '0.5rem 1.2rem', borderRadius: '8px', border: 'none', background: '#10b981', color: '#fff', fontWeight: 700, cursor: discRunning ? 'wait' : 'pointer' }}
              >
                {discRunning ? 'Ricerca & Analisi in corso…' : '🚀 Cerca e Analizza Siti'}
              </button>
            </div>
            {discError && <div style={{ color: '#ef4444', fontSize: '0.8rem' }}>⚠️ {discError}</div>}
          </form>
        </div>
      )}

      {/* Progress Banner for Batch Discovery */}
      {discRunning && (
        <div style={{ padding: '0.8rem 2rem', background: 'rgba(16, 185, 129, 0.1)', borderBottom: '1px solid rgba(16,185,129,0.3)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', fontWeight: 600, marginBottom: '6px' }}>
            <span>🔄 {discProgress.text}</span>
            <span>{discProgress.total > 0 ? `${discProgress.done}/${discProgress.total}` : ''}</span>
          </div>
          <div style={{ height: 6, background: 'var(--bg-secondary)', borderRadius: 4, overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                background: '#10b981',
                width: discProgress.total > 0 ? `${Math.max(8, Math.round((discProgress.done / discProgress.total) * 100))}%` : '20%',
                transition: 'width 0.3s ease'
              }}
            />
          </div>
        </div>
      )}

      {/* Main Split Area: Left History Sidebar + Right Results Table */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {/* Left Sidebar: Storico Analisi */}
        <aside style={{ width: '250px', flexShrink: 0, borderRight: '1px solid var(--border-color)', background: 'var(--bg-secondary)', overflowY: 'auto', padding: '0.9rem' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '0.6rem', letterSpacing: '0.5px' }}>
            Archivio Analisi Web
          </div>

          <button
            type="button"
            onClick={() => selectCampaign('quick')}
            style={{
              width: '100%',
              textAlign: 'left',
              padding: '0.65rem 0.75rem',
              borderRadius: '8px',
              border: activeSource === 'quick' ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
              background: activeSource === 'quick' ? 'rgba(161, 189, 207, 0.16)' : 'var(--bg-primary)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              marginBottom: '0.6rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, fontSize: '0.83rem' }}>
              <span>⚡ Analisi Singole</span>
              <span style={{ fontSize: '0.72rem', padding: '1px 6px', borderRadius: '10px', background: 'var(--bg-elevated)' }}>
                {quickAudits.length}
              </span>
            </div>
            <div style={{ fontSize: '0.71rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Tutti i siti analizzati singolarmente
            </div>
          </button>

          <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', margin: '0.9rem 0 0.45rem' }}>
            Ricerche Google Places ({campaigns.length})
          </div>

          {campaigns.length === 0 ? (
            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', padding: '0.5rem 0.2rem' }}>
              Nessuna ricerca massiva ancora avviata.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {campaigns.map(c => (
                <div
                  key={c.id}
                  onClick={() => selectCampaign(c.id)}
                  style={{
                    padding: '0.6rem 0.7rem',
                    borderRadius: '8px',
                    border: activeSource === c.id ? '1px solid #10b981' : '1px solid var(--border-color)',
                    background: activeSource === c.id ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-primary)',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '4px' }}>
                    <strong style={{ fontSize: '0.82rem', color: 'var(--text-primary)', wordBreak: 'break-word' }}>{c.category}</strong>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleDeleteCampaign(c.id); }}
                      style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '2px' }}
                      title="Elimina ricerca"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  <div style={{ fontSize: '0.71rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {[c.region, c.caps].filter(Boolean).join(' · ') || 'Italia'}
                  </div>
                  <div style={{ fontSize: '0.69rem', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{c.totalAnalyzed || c._count?.leads || 0} siti</span>
                    <span>{new Date(c.createdAt).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* Right Main Area */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
          {/* KPIs + Filters + Export (2 tidy rows) */}
          <div style={{ padding: '0.68rem 1.4rem', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.55rem', background: 'var(--bg-primary)' }}>
            {/* Row 1: Compact Stats + Primary Utility Actions */}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.77rem', padding: '4px 9px', borderRadius: '6px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                Totale: <strong style={{ color: 'var(--text-primary)' }}>{kpis.total}</strong>
              </span>
              <span style={{ fontSize: '0.77rem', padding: '4px 9px', borderRadius: '6px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}>
                🔥 Alta Opp.: <strong>{kpis.high}</strong>
              </span>
              <span style={{ fontSize: '0.77rem', padding: '4px 9px', borderRadius: '6px', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', color: '#fbbf24' }}>
                🚫 Senza sito / KO: <strong>{kpis.noSite}</strong>
              </span>
              <span
                onClick={() => setFilterEmail(prev => (prev === 'WITH_EMAIL' ? 'ALL' : 'WITH_EMAIL'))}
                title="Clicca per filtrare solo le attività con email trovata"
                style={{
                  fontSize: '0.77rem',
                  padding: '4px 9px',
                  borderRadius: '6px',
                  background: filterEmail === 'WITH_EMAIL' ? 'rgba(56,189,248,0.25)' : 'rgba(56,189,248,0.1)',
                  border: '1px solid rgba(56,189,248,0.38)',
                  color: '#7dd3fc',
                  cursor: 'pointer'
                }}
              >
                ✉️ Con Email: <strong>{kpis.withEmail}/{kpis.total}</strong>
              </span>
              <span style={{ fontSize: '0.77rem', padding: '4px 9px', borderRadius: '6px', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', color: '#34d399' }}>
                🎯 In Opportunità: <strong>{kpis.promoted}</strong>
              </span>
              {isSitohWorkspace && (
                <button
                  type="button"
                  onClick={() => setFilterContacted(prev => (prev === 'NOT_CONTACTED' ? 'CONTACTED' : prev === 'CONTACTED' ? 'ALL' : 'NOT_CONTACTED'))}
                  title="Clicca per alternare: Solo NON contattati → Solo GIÀ contattati → Tutti"
                  style={{
                    fontSize: '0.77rem',
                    padding: '4px 9px',
                    borderRadius: '6px',
                    background:
                      filterContacted === 'NOT_CONTACTED'
                        ? 'rgba(16,185,129,0.22)'
                        : filterContacted === 'CONTACTED'
                          ? 'rgba(249,115,22,0.24)'
                          : 'rgba(249,115,22,0.1)',
                    border:
                      filterContacted === 'NOT_CONTACTED'
                        ? '1px solid #10b981'
                        : '1px solid rgba(249,115,22,0.45)',
                    color: filterContacted === 'NOT_CONTACTED' ? '#34d399' : '#fb923c',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {filterContacted === 'NOT_CONTACTED'
                    ? `🆕 Solo da contattare ✓ (${kpis.total - kpis.contacted})`
                    : filterContacted === 'CONTACTED'
                      ? `✅ Solo già contattati ✓ (${kpis.contacted})`
                      : `✅ Già contattati: ${kpis.contacted}/${kpis.total}`}
                </button>
              )}

              <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
                {(() => {
                  const missingEmailWebsiteIds = leads
                    .filter(l => {
                      if (getPrimaryEmailFromLead(l)) return false;
                      if (!l.website) return false;
                      return !/facebook\.com|instagram\.com|linkedin\.com|tiktok\.com|youtube\.com/i.test(l.website);
                    })
                    .map(l => l.id);
                  if (missingEmailWebsiteIds.length === 0) return null;
                  return (
                    <button
                      type="button"
                      disabled={findingEmails}
                      onClick={() => handleFindEmails(missingEmailWebsiteIds)}
                      title="Scansiona Contatti, Privacy Policy, Iubenda, Cloudflare e Sitemap sui siti senza email"
                      style={{
                        fontSize: '0.75rem',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        background: 'rgba(16,185,129,0.16)',
                        border: '1px solid rgba(16,185,129,0.45)',
                        color: '#34d399',
                        fontWeight: 700,
                        cursor: findingEmails ? 'wait' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                    >
                      <Mail size={12} /> {findingEmails ? `Ricerca (${findEmailsProgress || '…'})…` : `🔍 Recupera Email (${missingEmailWebsiteIds.length})`}
                    </button>
                  );
                })()}
                {isSitohWorkspace && sitohReadyLeads.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const ids = sitohReadyLeads.map(l => l.id);
                      setSelectedIds(ids);
                      setOutreachModal({ open: true, tab: 'compose', leads: sitohReadyLeads });
                    }}
                    title="Seleziona automaticamente i siti non buoni con email trovata e apri il compositore Sitoh!"
                    style={{
                      fontSize: '0.75rem',
                      padding: '4px 10px',
                      borderRadius: '6px',
                      background: '#f97316',
                      border: 'none',
                      color: '#ffffff',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    ✉️ Pronti Mail Sitoh! ({sitohReadyLeads.length})
                  </button>
                )}
                {(() => {
                  const retryableIds = leads
                    .filter(l => l.website && !l.reachable && !/facebook\.com|instagram\.com|linkedin\.com|tiktok\.com/i.test(l.website))
                    .map(l => l.id);
                  if (retryableIds.length === 0) return null;
                  return (
                    <button
                      type="button"
                      disabled={reauditing}
                      onClick={() => handleReauditLeads(retryableIds)}
                      title="Ri-analizza i siti marcati come non raggiungibili"
                      style={{
                        fontSize: '0.75rem',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        background: 'rgba(59,130,246,0.14)',
                        border: '1px solid rgba(59,130,246,0.4)',
                        color: '#60a5fa',
                        fontWeight: 700,
                        cursor: reauditing ? 'wait' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                    >
                      <RefreshCw size={12} /> {reauditing ? 'Ri-analisi…' : `Ri-analizza KO (${retryableIds.length})`}
                    </button>
                  );
                })()}
              </div>
            </div>

            {/* Row 2: Tidy Filters & Export */}
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                value={filterSearch}
                onChange={e => setFilterSearch(e.target.value)}
                placeholder="Filtra risultati…"
                style={{ padding: '0.35rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.8rem', width: '165px' }}
              />
              {leadCategories.length > 1 && (
                <select
                  value={filterCategory}
                  onChange={e => setFilterCategory(e.target.value)}
                  style={{
                    padding: '0.35rem 0.5rem',
                    borderRadius: '6px',
                    border: filterCategory !== 'ALL' ? '1px solid #8b5cf6' : '1px solid var(--border-color)',
                    background: filterCategory !== 'ALL' ? 'rgba(139, 92, 246, 0.14)' : 'var(--bg-secondary)',
                    color: 'var(--text-primary)',
                    fontSize: '0.78rem'
                  }}
                >
                  <option value="ALL">📂 Tutte le Categorie GMB</option>
                  {leadCategories.map(c => (
                    <option key={c.key} value={c.key}>{c.label} ({c.count})</option>
                  ))}
                </select>
              )}
              <select value={filterWebsite} onChange={e => setFilterWebsite(e.target.value)} style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.78rem' }}>
                <option value="ALL">Tutti i siti</option>
                <option value="without">Senza sito / KO</option>
                <option value="with">Solo con sito</option>
              </select>
              <select
                value={filterEmail}
                onChange={e => setFilterEmail(e.target.value)}
                style={{
                  padding: '0.35rem 0.5rem',
                  borderRadius: '6px',
                  border: filterEmail !== 'ALL' ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                  background: filterEmail !== 'ALL' ? 'rgba(56,189,248,0.14)' : 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  fontSize: '0.78rem'
                }}
              >
                <option value="ALL">Tutte le email</option>
                <option value="WITH_EMAIL">✉️ Solo con Email</option>
                <option value="WITHOUT_EMAIL">❌ Senza Email</option>
              </select>
              {isSitohWorkspace && (
                <select
                  value={filterContacted}
                  onChange={e => setFilterContacted(e.target.value)}
                  style={{
                    padding: '0.35rem 0.55rem',
                    borderRadius: '6px',
                    border: filterContacted !== 'ALL' ? '1px solid #f97316' : '1px solid var(--border-color)',
                    background: filterContacted !== 'ALL' ? 'rgba(249,115,22,0.16)' : 'var(--bg-secondary)',
                    color: 'var(--text-primary)',
                    fontSize: '0.78rem',
                    fontWeight: filterContacted !== 'ALL' ? 700 : 400
                  }}
                >
                  <option value="ALL">📬 Contatto Mail: Tutti</option>
                  <option value="NOT_CONTACTED">🆕 Escludi già contattati ({kpis.total - kpis.contacted})</option>
                  <option value="CONTACTED">✅ Solo già contattati ({kpis.contacted})</option>
                  <option value="REPLIED">💬 Solo con Risposta</option>
                  <option value="DECLINED">🚫 Solo Click NO</option>
                </select>
              )}
              <select value={filterGrade} onChange={e => setFilterGrade(e.target.value)} style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.78rem' }}>
                <option value="ALL">Tutte le valutazioni</option>
                <option value="rosso">🔴 Criticità gravi</option>
                <option value="giallo">🟡 Migliorabili</option>
                <option value="verde">🟢 Buoni</option>
              </select>
              <select value={filterOppState} onChange={e => setFilterOppState(e.target.value)} style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.78rem' }}>
                <option value="ALL">Stato Opportunità</option>
                <option value="NOT_PROMOTED">Da passare in Opp.</option>
                <option value="PROMOTED">Già in Opportunità</option>
              </select>
              {filteredLeads.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportExcel}
                  style={{ padding: '0.38rem 0.75rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <Download size={13} /> Excel
                </button>
              )}
            </div>
          </div>

          {/* Bulk Selection Action Bar */}
          {selectedIds.length > 0 && (
            <div style={{ padding: '0.65rem 1.4rem', background: 'rgba(16, 185, 129, 0.12)', borderBottom: '1px solid rgba(16, 185, 129, 0.35)', display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '0.86rem', color: '#10b981' }}>
                ✓ {selectedIds.length} {selectedIds.length === 1 ? 'sito selezionato' : 'siti selezionati'}
              </strong>

              <span style={{ padding: '0.32rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.78rem', fontWeight: 700 }}>
                🏢 Spazio: {activeWorkspace}
              </span>

              {isSitohWorkspace && (
                <button
                  type="button"
                  onClick={() =>
                    setOutreachModal({
                      open: true,
                      tab: 'compose',
                      leads: leads.filter(l => selectedIds.includes(l.id))
                    })
                  }
                  style={{
                    padding: '0.42rem 0.95rem',
                    borderRadius: '6px',
                    border: 'none',
                    background: '#f97316',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  <Mail size={14} /> Invia Mail Sitoh! ({selectedIds.length})
                </button>
              )}

              <button
                type="button"
                disabled={promoting}
                onClick={() => handlePromoteLeads(selectedIds, { sendToPipeline: true })}
                title="Inserisce direttamente le attività selezionate nella Pipeline CRM (colonna 🎯 Opportunità) con email, telefono e leve commerciali"
                style={{ padding: '0.42rem 1rem', borderRadius: '6px', border: 'none', background: '#10b981', color: '#fff', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <ArrowRightCircle size={14} /> {promoting ? 'Passaggio…' : `🤝 Invia ${selectedIds.length} in Pipeline`}
              </button>

              <button
                type="button"
                disabled={promoting}
                onClick={() => handlePromoteLeads(selectedIds, { sendToPipeline: false })}
                style={{ padding: '0.42rem 0.9rem', borderRadius: '6px', border: '1px solid #10b981', background: 'rgba(16,185,129,0.12)', color: '#34d399', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                🎯 Solo Radar Opportunità
              </button>

              <button
                type="button"
                disabled={findingEmails}
                onClick={() => handleFindEmails(selectedIds)}
                title="Scansiona Contatti, Privacy Policy, Iubenda, Cloudflare e Sitemap sui siti selezionati"
                style={{ padding: '0.42rem 0.9rem', borderRadius: '6px', border: '1px solid #38bdf8', background: 'rgba(56,189,248,0.14)', color: '#38bdf8', fontWeight: 700, fontSize: '0.8rem', cursor: findingEmails ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Search size={14} /> {findingEmails ? `Ricerca email (${findEmailsProgress || '…'})…` : '🔍 Recupera Email'}
              </button>

              <button
                type="button"
                disabled={runningLevel2}
                onClick={() => handleRunLevel2(selectedIds)}
                style={{ padding: '0.42rem 0.9rem', borderRadius: '6px', border: '1px solid var(--accent-primary)', background: 'var(--bg-primary)', color: 'var(--accent-primary)', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Server size={14} /> {runningLevel2 ? 'Analisi WHOIS…' : '2° Livello (WHOIS & Azienda)'}
              </button>

              <button
                type="button"
                onClick={() => setSelectedIds([])}
                style={{ marginLeft: 'auto', background: 'transparent', border: 'none', color: 'var(--text-secondary)', fontSize: '0.78rem', cursor: 'pointer' }}
              >
                Deseleziona
              </button>
            </div>
          )}

          {/* Results Table */}
          <div style={{ flex: 1, overflow: 'auto', padding: '0.8rem 1.4rem 1.5rem' }}>
            {loadingList ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Caricamento analisi…</div>
            ) : filteredLeads.length === 0 ? (
              <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-secondary)', border: '1px dashed var(--border-color)', borderRadius: '10px', background: 'var(--bg-secondary)' }}>
                <div style={{ fontSize: '2.2rem', marginBottom: '0.5rem' }}>🔬</div>
                <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: '0.4rem' }}>
                  Analizza subito un sito web o avvia una ricerca Google Places
                </strong>
                <span style={{ fontSize: '0.84rem' }}>
                  Incolla un URL nella barra in alto per ottenere in 5 secondi i 4 pilastri (GDPR, CMS, Responsive, Aggiornamento), WHOIS/Hosting e leve commerciali pronte da passare in Opportunità.
                </span>
              </div>
            ) : (
              <div style={{ border: '1px solid var(--border-color)', borderRadius: '10px', overflow: 'hidden', background: 'var(--bg-elevated)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)', fontSize: '0.7rem', textTransform: 'uppercase' }}>
                      <th style={{ padding: '0.65rem 0.6rem', width: 32, textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={filteredLeads.length > 0 && filteredLeads.every(l => selectedIds.includes(l.id))}
                          onChange={toggleSelectAll}
                          title="Seleziona tutti"
                        />
                      </th>
                      <th style={{ padding: '0.65rem 0.5rem', width: 62 }}>Score</th>
                      <th style={{ padding: '0.65rem 0.6rem' }}>Attività &amp; Sito</th>
                      <th style={{ padding: '0.65rem 0.5rem' }}>1. Normativa</th>
                      <th style={{ padding: '0.65rem 0.5rem' }}>2. CMS</th>
                      <th style={{ padding: '0.65rem 0.5rem' }}>3. Mobile</th>
                      <th style={{ padding: '0.65rem 0.5rem' }}>4. Aggiorn.</th>
                      <th style={{ padding: '0.65rem 0.5rem', width: 138 }}>5. 🎨 Design</th>
                      <th style={{ padding: '0.65rem 0.6rem', textAlign: 'center', width: 125 }}>In Opportunità</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLeads.map(l => {
                      const isSelected = selectedIds.includes(l.id);
                      const isPromoted = Boolean(l.opportunityId);
                      const dMeta = DESIGN_MAP[l.designRating || 'NONE'] || DESIGN_MAP.NONE;
                      const techH = getTechHealth(l);
                      const designPenalized = techH >= 65 && (l.designRating === 'BRUTTO' || l.designRating === 'DATATO');
                      const sentInfo = isSitohWorkspace ? getOutreachForLead(l) : null;
                      const sentDateLabel = sentInfo?.sentAt
                        ? new Date(sentInfo.sentAt).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })
                        : '';
                      const rowBg = isSelected
                        ? 'rgba(16,185,129,0.09)'
                        : sentInfo
                          ? sentInfo.status === 'REPLIED'
                            ? 'rgba(16,185,129,0.08)'
                            : sentInfo.status === 'DECLINED'
                              ? 'rgba(239,68,68,0.07)'
                              : 'rgba(249,115,22,0.07)'
                          : 'transparent';
                      const rowBorderLeft = sentInfo
                        ? sentInfo.status === 'REPLIED'
                          ? '4px solid #10b981'
                          : sentInfo.status === 'DECLINED'
                            ? '4px solid #ef4444'
                            : '4px solid #f97316'
                        : '4px solid transparent';
                      return (
                        <tr
                          key={l.id}
                          onClick={() => setDetailLead(l)}
                          style={{
                            borderBottom: '1px solid var(--border-color)',
                            borderLeft: rowBorderLeft,
                            cursor: 'pointer',
                            background: rowBg
                          }}
                        >
                          <td style={{ padding: '0.6rem', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelect(l.id)}
                            />
                          </td>
                          <td style={{ padding: '0.6rem 0.5rem' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', alignItems: 'flex-start' }}>
                              <span
                                title={designPenalized ? `Salute Tecnica buona (${techH}/100) ma penalizzata dal Design (${dMeta.badge}) → Opportunità ${l.opportunityScore}/100` : `Punteggio Opportunità ${l.opportunityScore}/100`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '3px',
                                  minWidth: 40,
                                  padding: '3px 6px',
                                  borderRadius: '8px',
                                  fontWeight: 800,
                                  fontSize: '0.82rem',
                                  background: `${scoreColor(l.opportunityScore)}22`,
                                  color: scoreColor(l.opportunityScore),
                                  border: `1px solid ${scoreColor(l.opportunityScore)}55`
                                }}
                              >
                                {l.analyzed ? l.opportunityScore : '…'}
                                {designPenalized && <span style={{ fontSize: '0.7rem' }}>🎨</span>}
                              </span>
                              {designPenalized && (
                                <span style={{ fontSize: '0.62rem', color: '#f59e0b', fontWeight: 700, whiteSpace: 'nowrap' }}>
                                  Tec. OK · Design KO
                                </span>
                              )}
                            </div>
                          </td>
                          <td style={{ padding: '0.6rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{l.name}</span>
                              {sentInfo && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOutreachModal({ open: true, tab: 'history', leads: [] });
                                  }}
                                  title={`Email già inviata a ${sentInfo.toEmail} il ${sentInfo.sentAt ? new Date(sentInfo.sentAt).toLocaleString('it-IT') : ''} — clicca per vedere lo storico`}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    fontSize: '0.68rem',
                                    fontWeight: 800,
                                    letterSpacing: '0.2px',
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                    border:
                                      sentInfo.status === 'REPLIED'
                                        ? '1px solid rgba(16,185,129,0.6)'
                                        : sentInfo.status === 'DECLINED'
                                          ? '1px solid rgba(239,68,68,0.6)'
                                          : '1px solid rgba(249,115,22,0.65)',
                                    cursor: 'pointer',
                                    background:
                                      sentInfo.status === 'REPLIED'
                                        ? 'rgba(16,185,129,0.22)'
                                        : sentInfo.status === 'DECLINED'
                                          ? 'rgba(239,68,68,0.2)'
                                          : 'rgba(249,115,22,0.22)',
                                    color:
                                      sentInfo.status === 'REPLIED'
                                        ? '#34d399'
                                        : sentInfo.status === 'DECLINED'
                                          ? '#f87171'
                                          : '#fb923c',
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  {sentInfo.status === 'REPLIED'
                                    ? `💬 HA RISPOSTO${sentDateLabel ? ` · ${sentDateLabel}` : ''}`
                                    : sentInfo.status === 'DECLINED'
                                      ? `🚫 CLICK NO${sentDateLabel ? ` · ${sentDateLabel}` : ''}`
                                      : `✅ GIÀ CONTATTATO${sentDateLabel ? ` · ${sentDateLabel}` : ''}`}
                                </button>
                              )}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '3px' }}>
                              {l.website ? (
                                <a
                                  href={l.website.startsWith('http') ? l.website : `https://${l.website}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={e => e.stopPropagation()}
                                  style={{ color: 'var(--accent-primary)', textDecoration: 'none' }}
                                >
                                  🌐 {l.website.replace(/^https?:\/\//i, '').replace(/\/+$/, '').slice(0, 44)}
                                </a>
                              ) : (
                                <span style={{ color: '#ef4444', fontWeight: 600 }}>🚫 Senza sito web</span>
                              )}
                              {l.category && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const key = l.category.trim().toLowerCase();
                                    setFilterCategory(prev => (prev === key ? 'ALL' : key));
                                  }}
                                  title="Categoria Google My Business (clicca per filtrare)"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    padding: '1px 6px',
                                    borderRadius: '10px',
                                    background: 'rgba(139, 92, 246, 0.16)',
                                    color: '#c4b5fd',
                                    border: '1px solid rgba(139, 92, 246, 0.38)',
                                    cursor: 'pointer'
                                  }}
                                >
                                  📂 {l.category}
                                </button>
                              )}
                              {l.city && <span>📍 {l.city}</span>}
                              {(() => {
                                const foundEm = getPrimaryEmailFromLead(l);
                                const emSource = foundEm ? l.audit?.contacts?.emailSources?.[foundEm] : '';
                                const pecList = l.audit?.contacts?.pecEmails || [];
                                const suggestedEm = !foundEm ? l.audit?.contacts?.suggestedEmail : '';
                                return (
                                  <>
                                    {foundEm ? (
                                      <span
                                        style={{ color: '#38bdf8', fontWeight: 700 }}
                                        title={`Email estratta${emSource ? ` (${emSource})` : ''}: ${foundEm}`}
                                      >
                                        ✉️ {foundEm}{emSource && emSource !== 'Homepage' ? ` (${emSource})` : ''}
                                      </span>
                                    ) : pecList.length > 0 ? (
                                      <span
                                        style={{ color: '#fbbf24', fontWeight: 600 }}
                                        title={`Solo PEC trovata: ${pecList[0]}`}
                                      >
                                        📮 PEC: {pecList[0]}
                                      </span>
                                    ) : suggestedEm ? (
                                      <span
                                        style={{ color: '#a78bfa', fontWeight: 600 }}
                                        title={`Dominio con posta attiva (MX ✓). Apri la scheda per confermare ${suggestedEm}`}
                                      >
                                        💡 MX: {suggestedEm}
                                      </span>
                                    ) : null}
                                  </>
                                );
                              })()}
                            </div>
                          </td>
                          <td style={{ padding: '0.6rem 0.5rem' }}>
                            <GradeBadge grade={l.normativaGrade} score={l.normativaScore} summary={l.audit?.normativa?.summary} />
                          </td>
                          <td style={{ padding: '0.6rem 0.5rem' }}>
                            <span style={{ fontSize: '0.74rem', color: 'var(--text-primary)' }}>{l.cmsSummary || '—'}</span>
                          </td>
                          <td style={{ padding: '0.6rem 0.5rem' }}>
                            <GradeBadge grade={l.responsiveGrade} score={l.responsiveScore} summary={l.audit?.responsive?.summary} />
                          </td>
                          <td style={{ padding: '0.6rem 0.5rem' }}>
                            <GradeBadge grade={l.aggiornamentoGrade} score={l.aggiornamentoScore} summary={l.audit?.aggiornamento?.summary} />
                          </td>
                          <td style={{ padding: '0.6rem 0.5rem' }} onClick={e => e.stopPropagation()}>
                            <select
                              value={l.designRating || 'NONE'}
                              disabled={updatingDesignId === l.id}
                              onChange={e => handleUpdateDesign(l.id, e.target.value)}
                              style={{
                                fontSize: '0.73rem',
                                fontWeight: l.designRating && l.designRating !== 'NONE' ? 700 : 400,
                                padding: '4px 6px',
                                borderRadius: '6px',
                                border: `1px solid ${dMeta.color}66`,
                                background: dMeta.bg,
                                color: l.designRating && l.designRating !== 'NONE' ? dMeta.color : 'var(--text-secondary)',
                                cursor: 'pointer',
                                maxWidth: 132
                              }}
                            >
                              {DESIGN_OPTIONS.map(opt => (
                                <option key={opt.id} value={opt.id} style={{ background: '#1e293b', color: '#fff' }}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td style={{ padding: '0.6rem', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <label
                                title={isPromoted ? 'Già presente nelle Opportunità' : 'Spunta per passare subito nelle Opportunità'}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  padding: '4px 8px',
                                  borderRadius: '6px',
                                  fontSize: '0.73rem',
                                  fontWeight: 700,
                                  cursor: isPromoted ? 'default' : 'pointer',
                                  background: isPromoted ? 'rgba(16,185,129,0.18)' : 'var(--bg-secondary)',
                                  border: `1px solid ${isPromoted ? '#10b981' : 'var(--border-color)'}`,
                                  color: isPromoted ? '#10b981' : 'var(--text-primary)'
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={isPromoted}
                                  disabled={isPromoted || promoting}
                                  onChange={() => { if (!isPromoted) handlePromoteLeads([l.id]); }}
                                  style={{ cursor: isPromoted ? 'default' : 'pointer' }}
                                />
                                <span>{isPromoted ? 'In Opp.' : 'Passa'}</span>
                              </label>
                              {activeSource === 'quick' && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteQuickLead(l.id)}
                                  style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '2px' }}
                                  title="Elimina analisi"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* DETAIL DOSSIER DRAWER (Full 4-Pillar Audit + Sales Pitch + WHOIS + Promote) */}
      {detailLead && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 10000, display: 'flex', justifyContent: 'flex-end' }}
          onClick={() => setDetailLead(null)}
        >
          <div
            style={{ width: '560px', maxWidth: '100vw', height: '100%', background: 'var(--bg-primary)', borderLeft: '1px solid var(--border-color)', overflowY: 'auto', padding: '1.4rem', display: 'flex', flexDirection: 'column', gap: '1rem', boxShadow: '-12px 0 40px rgba(0,0,0,0.45)' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.8rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.9rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--text-primary)' }}>{detailLead.name}</h2>
                  <span style={{ padding: '2px 9px', borderRadius: '12px', fontSize: '0.78rem', fontWeight: 800, background: `${scoreColor(detailLead.opportunityScore ?? 0)}22`, color: scoreColor(detailLead.opportunityScore ?? 0), border: `1px solid ${scoreColor(detailLead.opportunityScore ?? 0)}55` }}>
                    Score {detailLead.opportunityScore ?? 0}/100 · {detailLead.opportunityLabel || (detailLead.analyzed ? 'N/D' : 'In analisi…')}
                  </span>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  {[detailLead.category, detailLead.city, detailLead.cap].filter(Boolean).join(' · ')}
                  {detailLead.loadTimeMs ? ` · Caricamento ${detailLead.loadTimeMs}ms` : ''}
                </div>
                {detailLead.website && (
                  <a
                    href={detailLead.website.startsWith('http') ? detailLead.website : `https://${detailLead.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '5px', fontSize: '0.8rem', color: 'var(--accent-primary)' }}
                  >
                    <Globe size={13} /> {detailLead.website} <ExternalLink size={11} />
                  </a>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setOutreachModal({ open: true, tab: 'compose', leads: [detailLead] })}
                  title="Prepara e invia l'email HTML di presentazione Sitoh! per questo sito"
                  style={{ padding: '4px 9px', borderRadius: '999px', border: '1.5px solid #111', background: '#faf8f4', color: '#111', boxShadow: '2px 2px 0 #b9d9ea', fontSize: '0.73rem', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <Mail size={12} /> Mail Sitoh!
                </button>
                {detailLead.website && (
                  <button
                    type="button"
                    disabled={reauditing}
                    onClick={() => handleReauditLeads([detailLead.id])}
                    title="Ri-analizza questo sito web"
                    style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.74rem', fontWeight: 600, cursor: reauditing ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <RefreshCw size={12} /> {reauditing ? '…' : 'Ri-analizza'}
                  </button>
                )}
                <button type="button" onClick={() => setDetailLead(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* 5° Pilastro: Valutazione Estetica & Breakdown Visivo (Tecnico vs Design) */}
            {(() => {
              const techH = getTechHealth(detailLead);
              const siteQuality = Math.max(0, 100 - (detailLead.opportunityScore || 0));
              const dRating = detailLead.designRating || 'NONE';
              const dMeta = DESIGN_MAP[dRating] || DESIGN_MAP.NONE;
              const isDesignPullDown = techH >= 65 && (dRating === 'BRUTTO' || dRating === 'DATATO');

              return (
                <div style={{ padding: '0.95rem 1rem', borderRadius: '10px', background: 'var(--bg-secondary)', border: `1px solid ${isDesignPullDown ? '#ef444488' : 'var(--border-color)'}`, display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <div>
                      <strong style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>🎨 5° Pilastro — Valutazione Estetica / Design</strong>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                        Incide direttamente sullo score globale e sulla proposta di restyling.
                      </div>
                    </div>
                    <select
                      value={dRating}
                      disabled={updatingDesignId === detailLead.id}
                      onChange={e => handleUpdateDesign(detailLead.id, e.target.value)}
                      style={{
                        padding: '0.42rem 0.7rem',
                        borderRadius: '8px',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        border: `1.5px solid ${dMeta.color}`,
                        background: dMeta.bg,
                        color: dMeta.color,
                        cursor: 'pointer'
                      }}
                    >
                      {DESIGN_OPTIONS.map(opt => (
                        <option key={opt.id} value={opt.id} style={{ background: '#1e293b', color: '#fff' }}>
                          {opt.label}{opt.deltaText ? ` (${opt.deltaText})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Visual Score Breakdown Bars */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.55rem' }}>
                    <div style={{ padding: '0.55rem 0.65rem', borderRadius: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)' }}>
                      <div style={{ fontSize: '0.67rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>⚙️ Salute Tecnica</div>
                      <div style={{ fontSize: '1rem', fontWeight: 800, color: techH >= 70 ? '#10b981' : techH >= 45 ? '#f59e0b' : '#ef4444' }}>
                        {techH}/100
                      </div>
                      <div style={{ height: 4, background: 'var(--bg-secondary)', borderRadius: 3, marginTop: 4, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${techH}%`, background: techH >= 70 ? '#10b981' : techH >= 45 ? '#f59e0b' : '#ef4444' }} />
                      </div>
                    </div>

                    <div style={{ padding: '0.55rem 0.65rem', borderRadius: '8px', background: 'var(--bg-primary)', border: `1px solid ${dMeta.color}55` }}>
                      <div style={{ fontSize: '0.67rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>🎨 Aspetto Sito</div>
                      <div style={{ fontSize: '0.92rem', fontWeight: 800, color: dMeta.color, marginTop: 2 }}>
                        {dMeta.badge}
                      </div>
                      <div style={{ fontSize: '0.66rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                        {dMeta.deltaText || 'Nessuna variazione'}
                      </div>
                    </div>

                    <div style={{ padding: '0.55rem 0.65rem', borderRadius: '8px', background: 'var(--bg-primary)', border: `1px solid ${scoreColor(detailLead.opportunityScore)}66` }}>
                      <div style={{ fontSize: '0.67rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>📊 Qualità Globale</div>
                      <div style={{ fontSize: '1rem', fontWeight: 800, color: siteQuality >= 70 ? '#10b981' : siteQuality >= 45 ? '#f59e0b' : '#ef4444' }}>
                        {siteQuality}/100
                      </div>
                      <div style={{ fontSize: '0.66rem', color: scoreColor(detailLead.opportunityScore), fontWeight: 700, marginTop: 2 }}>
                        🎯 Opp. {detailLead.opportunityScore}/100
                      </div>
                    </div>
                  </div>

                  {/* Explicit visual callout when Technical is Good but Design pulls Quality down */}
                  {isDesignPullDown && (
                    <div style={{ padding: '0.6rem 0.8rem', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.4)', fontSize: '0.78rem', color: '#fca5a5', lineHeight: 1.45 }}>
                      <strong>🎨 Perché la qualità sito è bassa ({siteQuality}/100) nonostante l&apos;analisi tecnica sia buona ({techH}/100):</strong> il sito supera i controlli tecnici, ma l&apos;aspetto grafico è valutato <strong>{dMeta.label}</strong> — questo alza l&apos;<strong>Opportunità Commerciale a {detailLead.opportunityScore}/100</strong> per proporre un nuovo sito moderno!
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Promote to Pipeline / Opportunità CTA Box */}
            <div style={{ padding: '0.85rem 1rem', borderRadius: '10px', background: detailLead.opportunityId ? 'rgba(16,185,129,0.14)' : 'var(--bg-secondary)', border: `1px solid ${detailLead.opportunityId ? '#10b981' : 'var(--border-color)'}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.8rem', flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.86rem', color: detailLead.opportunityId ? '#10b981' : 'var(--text-primary)' }}>
                  {detailLead.opportunityId ? '✅ Già presente nel Radar Opportunità' : 'Porta questa attività in Pipeline / Opportunità'}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                  Trasferisce automaticamente email, telefono, sito, flag e leve commerciali.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ padding: '0.35rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.76rem', fontWeight: 700 }}>
                  🏢 {activeWorkspace}
                </span>
                <button
                  type="button"
                  disabled={promoting}
                  onClick={() => handlePromoteLeads([detailLead.id], { sendToPipeline: true })}
                  style={{ padding: '0.45rem 0.95rem', borderRadius: '6px', border: 'none', background: '#10b981', color: '#fff', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <ArrowRightCircle size={14} /> {promoting ? '…' : '🤝 Invia in Pipeline'}
                </button>
                {!detailLead.opportunityId && (
                  <button
                    type="button"
                    disabled={promoting}
                    onClick={() => handlePromoteLeads([detailLead.id], { sendToPipeline: false })}
                    style={{ padding: '0.45rem 0.85rem', borderRadius: '6px', border: '1px solid #10b981', background: 'transparent', color: '#34d399', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
                  >
                    🎯 Solo Opportunità
                  </button>
                )}
              </div>
            </div>

            {/* Sales Pitch Levers */}
            <div style={{ padding: '0.9rem 1rem', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <strong style={{ fontSize: '0.86rem', color: '#f59e0b' }}>💡 Leve Commerciali Pronte per la Chiamata</strong>
                <button
                  type="button"
                  onClick={() => copyPitch(detailLead)}
                  style={{ padding: '3px 8px', borderRadius: '5px', border: '1px solid rgba(245,158,11,0.4)', background: 'transparent', color: '#f59e0b', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <Copy size={11} /> Copia spunti
                </button>
              </div>
              <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.82rem', lineHeight: 1.55, color: 'var(--text-primary)' }}>
                {detailLead.designRating === 'BRUTTO' && (
                  <li style={{ color: '#f87171', fontWeight: 600 }}>
                    [Design / Estetica] Aspetto grafico obsoleto/poco curato nonostante la base tecnica: forte leva commerciale per proporre un nuovo sito web moderno.
                  </li>
                )}
                {detailLead.designRating === 'DATATO' && (
                  <li style={{ color: '#fbbf24', fontWeight: 600 }}>
                    [Design / Estetica] Grafica datata e migliorabile: ottima leva per proporre un restyling moderno ad alta conversione.
                  </li>
                )}
                {(detailLead.audit?.sales_pitch_points || ['Nessuna criticità rilevata.']).map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>

            {/* 4-Pillar Detailed Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              {[
                { key: 'normativa', title: '1. Normativa GDPR', icon: <ShieldAlert size={14} />, data: detailLead.audit?.normativa },
                { key: 'cms', title: '2. CMS & Tecnologia', icon: <Cpu size={14} />, data: detailLead.audit?.cms },
                { key: 'responsive', title: '3. Responsive Mobile', icon: <Smartphone size={14} />, data: detailLead.audit?.responsive },
                { key: 'aggiornamento', title: '4. Aggiornamento', icon: <Clock size={14} />, data: detailLead.audit?.aggiornamento }
              ].map(p => (
                <div key={p.key} style={{ padding: '0.8rem', borderRadius: '8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ fontSize: '0.76rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      {p.icon} {p.title}
                    </span>
                    <GradeBadge grade={p.data?.grade || 'nd'} score={p.data?.score} />
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-primary)', fontWeight: 600, marginBottom: '6px' }}>
                    {p.data?.summary || 'N/D'}
                  </div>
                  {p.data?.issues?.length > 0 && (
                    <ul style={{ margin: 0, paddingLeft: '1rem', fontSize: '0.73rem', color: '#f87171', lineHeight: 1.4 }}>
                      {p.data.issues.map((iss, idx) => <li key={idx}>{iss}</li>)}
                    </ul>
                  )}
                  {p.key === 'normativa' && p.data?.details && (
                    <div style={{ marginTop: '6px', fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      <span>HTTPS: {p.data.details.https ? '✅' : '❌'}</span>
                      <span>· Privacy: {p.data.details.privacy_policy ? '✅' : '❌'}</span>
                      <span>· CMP: {p.data.details.detected_cmp?.length ? p.data.details.detected_cmp.join(', ') : '❌'}</span>
                      <span>· P.IVA: {p.data.details.partita_iva_footer ? '✅' : '❌'}</span>
                    </div>
                  )}
                  {p.key === 'cms' && p.data?.details?.technologies?.length > 0 && (
                    <div style={{ marginTop: '6px', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                      Stack: {p.data.details.technologies.join(', ')}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Contacts & Socials Extracted + Deep Email Finder & Manual Edit */}
            <div style={{ padding: '0.85rem', borderRadius: '8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '0.55rem' }}>
                <strong style={{ fontSize: '0.82rem' }}>📇 Contatti &amp; Email ({isSitohWorkspace ? 'pronti per Pipeline & Mail Sitoh!' : 'pronti per Pipeline'})</strong>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                  {detailLead.website && !/facebook\.com|instagram\.com|linkedin\.com|tiktok\.com|youtube\.com/i.test(detailLead.website) && (
                    <button
                      type="button"
                      disabled={findingEmails}
                      onClick={() => handleFindEmails([detailLead.id])}
                      style={{
                        padding: '3px 9px',
                        borderRadius: '6px',
                        border: '1px solid rgba(16,185,129,0.55)',
                        background: 'rgba(16,185,129,0.14)',
                        color: '#34d399',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: findingEmails ? 'wait' : 'pointer'
                      }}
                    >
                      {findingEmails ? 'Ricerca…' : '🔍 Cerca Email Approfondita'}
                    </button>
                  )}
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(`"${detailLead.name}" ${detailLead.city || ''} email OR "@"`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      padding: '3px 9px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-primary)',
                      color: 'var(--text-secondary)',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      textDecoration: 'none'
                    }}
                    title="Cerca l'email su Google in una nuova scheda"
                  >
                    🔎 Cerca su Google ↗
                  </a>
                </div>
              </div>

              {(() => {
                const emailsList = detailLead.audit?.contacts?.emails || [];
                const pecList = detailLead.audit?.contacts?.pecEmails || [];
                const sourcesMap = detailLead.audit?.contacts?.emailSources || {};
                const suggestedEm = detailLead.audit?.contacts?.suggestedEmail || '';
                return (
                  <div style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '8px', color: 'var(--text-secondary)' }}>
                    {emailsList.length > 0 ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                        <span>✉️ Email trovate:</span>
                        {emailsList.map((em) => (
                          <span
                            key={em}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              background: 'rgba(56,189,248,0.14)',
                              border: '1px solid rgba(56,189,248,0.4)',
                              color: '#7dd3fc',
                              fontWeight: 700,
                              fontSize: '0.74rem'
                            }}
                          >
                            {em}
                            {sourcesMap[em] && (
                              <span style={{ fontSize: '0.64rem', opacity: 0.85, background: 'rgba(0,0,0,0.22)', padding: '0px 5px', borderRadius: '6px' }}>
                                {sourcesMap[em]}
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div>✉️ Email: <strong style={{ color: '#f87171' }}>Nessuna rilevata sul sito</strong></div>
                    )}

                    {pecList.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                        <span>📮 PEC rilevata:</span>
                        {pecList.map((pec) => (
                          <span
                            key={pec}
                            style={{
                              padding: '2px 8px',
                              borderRadius: '999px',
                              background: 'rgba(245,158,11,0.14)',
                              border: '1px solid rgba(245,158,11,0.35)',
                              color: '#fbbf24',
                              fontWeight: 600,
                              fontSize: '0.72rem'
                            }}
                          >
                            {pec}
                          </span>
                        ))}
                      </div>
                    )}

                    {emailsList.length === 0 && suggestedEm && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', padding: '6px 10px', borderRadius: '7px', background: 'rgba(139,92,246,0.12)', border: '1px dashed rgba(139,92,246,0.45)' }}>
                        <span style={{ color: '#c4b5fd', fontSize: '0.74rem' }}>
                          💡 Dominio con server posta attivo (MX ✓): vuoi provare <strong>{suggestedEm}</strong>?
                        </span>
                        <button
                          type="button"
                          disabled={savingManualEmail}
                          onClick={() => handleSaveManualEmail(detailLead.id, suggestedEm)}
                          style={{
                            padding: '2px 9px',
                            borderRadius: '6px',
                            border: 'none',
                            background: '#8b5cf6',
                            color: '#fff',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          + Usa {suggestedEm}
                        </button>
                      </div>
                    )}

                    {/* Manual Email Input / Override (auto-syncs to Opportunità / Pipeline!) */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSaveManualEmail(detailLead.id, manualEmailInput);
                      }}
                      style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', marginTop: '2px' }}
                    >
                      <input
                        type="email"
                        value={manualEmailInput}
                        onChange={(e) => setManualEmailInput(e.target.value)}
                        placeholder="Inserisci o modifica email manualmente (es. info@azienda.it)…"
                        style={{
                          flex: '1 1 220px',
                          padding: '0.38rem 0.65rem',
                          borderRadius: '6px',
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-primary)',
                          color: 'var(--text-primary)',
                          fontSize: '0.77rem'
                        }}
                      />
                      <button
                        type="submit"
                        disabled={savingManualEmail}
                        style={{
                          padding: '0.38rem 0.8rem',
                          borderRadius: '6px',
                          border: 'none',
                          background: '#0ea5e9',
                          color: '#fff',
                          fontWeight: 700,
                          fontSize: '0.75rem',
                          cursor: savingManualEmail ? 'wait' : 'pointer'
                        }}
                      >
                        {savingManualEmail ? 'Salvataggio…' : '💾 Salva Email'}
                      </button>
                    </form>

                    <div>📞 Telefono: <strong style={{ color: 'var(--text-primary)' }}>{[detailLead.phone, ...(detailLead.audit?.contacts?.phones || [])].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ') || 'Nessuno rilevato'}</strong></div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '2px' }}>
                      {Object.entries(detailLead.audit?.contacts?.socials || {}).length === 0 ? (
                        <span>Social: Nessun link social rilevato nel sito</span>
                      ) : (
                        Object.entries(detailLead.audit.contacts.socials).map(([plat, href]) => (
                          <a key={plat} href={href} target="_blank" rel="noopener noreferrer" style={{ padding: '2px 8px', borderRadius: '6px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--accent-primary)', fontSize: '0.74rem', textDecoration: 'none', textTransform: 'capitalize' }}>
                            {plat} ↗
                          </a>
                        ))
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* WHOIS & Hosting (Level 2) */}
            <div style={{ padding: '0.85rem', borderRadius: '8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                <strong style={{ fontSize: '0.82rem' }}>🖥️ WHOIS, Hosting &amp; Server OS</strong>
                {detailLead.website && (
                  <button
                    type="button"
                    disabled={runningLevel2}
                    onClick={() => handleRunLevel2([detailLead.id])}
                    style={{ padding: '3px 8px', borderRadius: '5px', border: '1px solid var(--accent-primary)', background: 'transparent', color: 'var(--accent-primary)', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    {runningLevel2 ? 'Aggiornamento…' : '🔄 Esegui / Aggiorna 2° Livello'}
                  </button>
                )}
              </div>
              {(() => {
                const w = detailLead.level2?.whois || detailLead.audit?.whois || {};
                const co = detailLead.level2?.company || {};
                if (!w.domain && !co.opencorp_name) {
                  return <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>Clicca &quot;Esegui 2° Livello&quot; per ispezionare Hosting, Registrar, IP, OS Server e dati societari.</div>;
                }
                return (
                  <div style={{ fontSize: '0.77rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 10px', color: 'var(--text-secondary)' }}>
                    {w.hosting_provider && <div>Hosting: <strong style={{ color: 'var(--text-primary)' }}>{w.hosting_provider}</strong></div>}
                    {w.registrar && <div>Registrar: <strong style={{ color: 'var(--text-primary)' }}>{w.registrar}</strong></div>}
                    {w.ip && <div>IP: <strong style={{ color: 'var(--text-primary)' }}>{w.ip} {w.server_country ? `(${w.server_country})` : ''}</strong></div>}
                    {w.server_os && <div>OS: <strong style={{ color: 'var(--text-primary)' }}>{w.server_os}</strong></div>}
                    {w.created_date && <div>Dominio creato: <strong style={{ color: 'var(--text-primary)' }}>{w.created_date}</strong></div>}
                    {w.expires_date && <div>Scadenza: <strong style={{ color: 'var(--text-primary)' }}>{w.expires_date}</strong></div>}
                    {co.opencorp_name && <div style={{ gridColumn: '1 / -1', marginTop: '4px' }}>Registro Imprese: <strong style={{ color: 'var(--text-primary)' }}>{co.opencorp_name}</strong> ({co.legal_form || co.company_status || ''})</div>}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Google Places API Settings Modal */}
      {showApiModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 10001, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          onClick={() => setShowApiModal(false)}
        >
          <div
            style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '12px', width: '460px', maxWidth: '100%', padding: '1.4rem' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem' }}>🔑 Google Places API Key (New)</h3>
              <button type="button" onClick={() => setShowApiModal(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 0 }}>
              Serve solo per la <strong>Ricerca Massiva Aziende</strong> (Regione/CAP/Tipologia). L&apos;<strong>Analisi Rapida Singolo Sito</strong> funziona sempre gratuitamente senza chiave API!
            </p>
            {apiStatus.configured && (
              <div style={{ fontSize: '0.78rem', color: '#10b981', marginBottom: '0.7rem', padding: '0.45rem 0.65rem', borderRadius: '6px', background: 'rgba(16,185,129,0.12)' }}>
                ✅ Chiave attuale salvata: <code>{apiStatus.masked}</code>
              </div>
            )}
            <input
              type="password"
              value={apiKeyInput}
              onChange={e => setApiKeyInput(e.target.value)}
              placeholder="Incolla la tua Google Places API Key (AIza…)"
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', marginBottom: '1rem' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" onClick={() => setShowApiModal(false)} style={{ padding: '0.45rem 0.9rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer' }}>
                Annulla
              </button>
              <button type="button" onClick={handleSaveApiKey} disabled={savingApiKey} style={{ padding: '0.45rem 1rem', borderRadius: '6px', border: 'none', background: 'var(--accent-primary)', color: '#0f172a', fontWeight: 700, cursor: 'pointer' }}>
                {savingApiKey ? 'Salvataggio…' : 'Salva Chiave'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sitoh! Outreach Email Composer, History & SMTP/IMAP Settings Modal (solo spazio Sitoh!) */}
      {isSitohWorkspace && (
        <SitohEmailModal
          isOpen={outreachModal.open}
          initialTab={outreachModal.tab}
          selectedLeads={outreachModal.leads}
          activeWorkspace={activeWorkspace}
          currentUser={currentUser}
          onClose={() => {
            setOutreachModal(prev => ({ ...prev, open: false }));
            fetch(`/api/lwa/mail-config?workspace=${encodeURIComponent(activeWorkspace || 'Sitoh!')}`, { cache: 'no-store' })
              .then(r => (r.ok ? r.json() : null))
              .then(d => { if (d) setMailCfgStatus(d); })
              .catch(() => {});
          }}
          onOutreachUpdated={(updatedList) => {
            setOutreachEmails(updatedList);
            onPipelineUpdated?.();
          }}
        />
      )}

      {/* Toast */}
      {toast && (
        <div style={{ position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', background: '#1e293b', color: '#fff', padding: '10px 18px', borderRadius: '8px', fontSize: '0.84rem', fontWeight: 600, zIndex: 20000, border: '1px solid rgba(255,255,255,0.15)', boxShadow: '0 8px 25px rgba(0,0,0,0.45)' }}>
          {toast}
        </div>
      )}
    </div>
  );
}
