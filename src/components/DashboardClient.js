"use client";
import { useState, useMemo, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import styles from '@/app/page.module.css';
import KanbanView from './KanbanView';

import SettingsPanel from './SettingsPanel';
import ManagementPanel from './ManagementPanel';
import ProjectsView from './ProjectsView';
import ClientsView from './ClientsView';
import AccessesView from './AccessesView';
import PomodoroTimer from './PomodoroTimer';
import HelpModal from './HelpModal';
import MyTasksView from './MyTasksView';
import DocumentImportModal from './DocumentImportModal';
import ClientNotebookModal from './ClientNotebookModal';
import CardModal from './CardModal';
import SocialCalendar from './SocialCalendar';
import InstagramFeedEditor from './InstagramFeedEditor';
import EditorialPlanner from './EditorialPlanner';
import MetaPostQaView from './MetaPostQaView';
import ArchiveView from './ArchiveView';
import WelcomeToast from './WelcomeToast';
import RogerMascot from './RogerMascot';
import NotificationPoller from './NotificationPoller';
import LeaderboardModal from './LeaderboardModal';
import CRMTab from './CRMTab';
import BoatsAIView from './BoatsAIView';
import EcoAIView from './EcoAIView';
import { canAccessTab, getUserAllowedTabs, resolveWorkspaceFromBoard } from '@/utils/permissions';
import { Layout, Columns, Search, Filter, Tag, User, Folder, Target, Zap, Activity, Grid, List as ListIcon, Building, ShieldCheck, Edit2, Bell, HelpCircle, Clock, Menu, X, Trophy } from 'lucide-react';

export default function DashboardClient({ initialBoards: initialBoardsProp, initialLists: initialListsProp, initialCards: initialCardsProp, initialMembers, initialClients: initialClientsProp }) {
  const [liveBoards, setLiveBoards] = useState(initialBoardsProp);
  const [liveLists, setLiveLists] = useState(initialListsProp);
  const [liveClients, setLiveClients] = useState(initialClientsProp);
  const [liveCards, setLiveCards] = useState(initialCardsProp);

  const initialBoards = liveBoards;
  const initialLists = liveLists;
  const initialClients = liveClients;
  const initialCards = liveCards;
  
  const [currentUser, setCurrentUser] = useState(null);

  const isAlessandro = Boolean(
    currentUser && (
      currentUser.email === 'alessandro@shinyup.it' ||
      currentUser.name?.toLowerCase() === 'ale' ||
      currentUser.name?.toLowerCase() === 'alessandro'
    )
  );

  const visibleBoards = useMemo(() => {
    return initialBoards.filter(b => 
      !currentUser || 
      currentUser.role === 'admin' || 
      !b.assignees || b.assignees.length === 0 || 
      b.assignees.some(u => u.id === currentUser.id)
    );
  }, [initialBoards, currentUser]);

  const [view, setView] = useState(visibleBoards.length > 0 ? 'kanban' : 'settings'); 
  const [socialSubView, setSocialSubView] = useState('planner'); // 'planner' | 'ig-feed' | 'calendar' | 'meta-qa'
  const [igFeedClientId, setIgFeedClientId] = useState('');
  const [selectedBoardId, setSelectedBoardId] = useState(visibleBoards.length > 0 ? visibleBoards[0].id : '');
  const [isHydrated, setIsHydrated] = useState(false);

  const toolSlugFromState = (v, sub) => {
    if (v === 'social') {
      if (sub === 'ig-feed') return 'feed';
      if (sub === 'calendar') return 'calendario';
      if (sub === 'meta-qa') return 'meta-qa';
      return 'ped';
    }
    const map = {
      kanban: 'kanban',
      projects: 'progetti',
      clients: 'clienti',
      accesses: 'accessi',
      crm: 'crm',
      management: 'management',
      'my-tasks': 'giornata',
      'boats-ai': 'barche-ai',
      'eco-ai': 'eco-ai',
      archive: 'archivio',
      settings: 'impostazioni'
    };
    return map[v] || 'kanban';
  };

  const applyToolFromSearch = (searchStr) => {
    const params = new URLSearchParams(searchStr);
    const tool = (params.get('tool') || '').toLowerCase();
    const clientParam = params.get('client');
    if (clientParam) setIgFeedClientId(clientParam);

    if (!tool) return false;
    if (tool === 'ped' || tool === 'piano-editoriale') {
      setView('social');
      setSocialSubView('planner');
      return true;
    }
    if (tool === 'feed' || tool === 'ig-feed') {
      setView('social');
      setSocialSubView('ig-feed');
      return true;
    }
    if (tool === 'calendario' || tool === 'social') {
      setView('social');
      setSocialSubView('calendar');
      return true;
    }
    if (tool === 'meta-qa' || tool === 'controllo-bm') {
      setView('social');
      setSocialSubView('meta-qa');
      return true;
    }
    const reverseMap = {
      kanban: 'kanban',
      progetti: 'projects',
      clienti: 'clients',
      accessi: 'accesses',
      crm: 'crm',
      management: 'management',
      giornata: 'my-tasks',
      'barche-ai': 'boats-ai',
      'eco-ai': 'eco-ai',
      archivio: 'archive',
      impostazioni: 'settings'
    };
    if (reverseMap[tool]) {
      setView(reverseMap[tool]);
      return true;
    }
    return false;
  };

  // Protezione tab personalizzati: se l'utente non ha accesso alla vista attiva, spostalo sul primo tab consentito
  useEffect(() => {
    if (!currentUser) return;
    const gatedTabs = ['kanban', 'social', 'projects', 'clients', 'accesses', 'crm', 'management'];
    if (gatedTabs.includes(view) && !canAccessTab(currentUser, view)) {
      const allowed = getUserAllowedTabs(currentUser);
      setView(allowed[0] || 'settings');
    }
  }, [currentUser, view]);

  const activeBoardObj = useMemo(
    () => visibleBoards.find(b => b.id === selectedBoardId) || visibleBoards[0] || null,
    [visibleBoards, selectedBoardId]
  );

  // Agenzia attiva determinata esclusivamente dal selettore bacheca/agenzia in alto a destra
  const activeAgency = useMemo(() => {
    const ws = resolveWorkspaceFromBoard(activeBoardObj?.name);
    return ws === 'Daphlab' ? 'Daphlab' : 'ShinyUp';
  }, [activeBoardObj]);

  // Isolamento rigido: in ShinyUp si vedono solo clienti ShinyUp, in Daphlab solo clienti Daphlab
  const agencyClients = useMemo(() => {
    return (initialClients || []).filter((c) => (c.agencyBrand || 'ShinyUp') === activeAgency);
  }, [initialClients, activeAgency]);

  // Contatore live di note/modifiche cliente non lette (per l'agenzia attiva) + note assegnate all'utente
  const [unreadSocialNotesCount, setUnreadSocialNotesCount] = useState(0);
  const [myAssignedSocialNotesCount, setMyAssignedSocialNotesCount] = useState(0);

  const refreshSocialNotesCount = async () => {
    try {
      const qs = new URLSearchParams();
      qs.set('brand', activeAgency);
      if (currentUser?.id) qs.set('assigneeId', currentUser.id);
      const res = await fetch(`/api/ig-feed/notes?${qs.toString()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUnreadSocialNotesCount(Number(data.unreadCount || 0));
        setMyAssignedSocialNotesCount(Number(data.assignedUnreadCount || 0));
      }
    } catch {}
  };

  useEffect(() => {
    refreshSocialNotesCount();
    const timer = setInterval(refreshSocialNotesCount, 15000);
    return () => clearInterval(timer);
  }, [activeAgency, currentUser?.id]);

  // Se si cambia agenzia dal selettore in alto a destra, azzera l'eventuale cliente dell'altra agenzia
  useEffect(() => {
    if (igFeedClientId && !agencyClients.some((c) => c.id === igFeedClientId)) {
      setIgFeedClientId('');
    }
  }, [activeAgency, agencyClients, igFeedClientId]);

  useEffect(() => {
    const board = visibleBoards.find(b => b.id === selectedBoardId);
    if (board && board.color) {
      document.documentElement.style.setProperty('--accent-primary', board.color);
    } else {
      document.documentElement.style.removeProperty('--accent-primary');
    }
  }, [selectedBoardId, visibleBoards]);

  useEffect(() => {
    const syncInterval = setInterval(async () => {
      try {
        const res = await fetch('/api/sync/state');
        if (res.ok) {
          const data = await res.json();
          setLiveCards(data.cards);
          setLiveBoards(data.boards);
          setLiveLists(data.lists);
          setLiveClients(data.clients);
        }
      } catch (err) {}
    }, 10000);
    return () => clearInterval(syncInterval);
  }, []);
  const router = useRouter();
  // Se non c'è una board, mostra settings. Altrimenti kanban.
  


  useEffect(() => {
    if (typeof window !== 'undefined' && !isHydrated) {
      const urlParams = new URLSearchParams(window.location.search);
      const urlBoardId = urlParams.get('board') || urlParams.get('boardId');
      const saved = localStorage.getItem('lastSelectedBoardId');

      applyToolFromSearch(window.location.search);

      if (visibleBoards.length > 0) {
        if (urlBoardId && visibleBoards.find(b => b.id === urlBoardId)) {
          setSelectedBoardId(urlBoardId);
          localStorage.setItem('lastSelectedBoardId', urlBoardId);
        } else if (saved && visibleBoards.find(b => b.id === saved)) {
          setSelectedBoardId(saved);
        } else if (!visibleBoards.find(b => b.id === selectedBoardId)) {
          setSelectedBoardId(visibleBoards[0].id);
        }
      }

      const cardId = urlParams.get('card');
      if (cardId) {
        setGlobalCardId(cardId);
      }
      setIsHydrated(true);
    }
  }, [visibleBoards, isHydrated, selectedBoardId]);

  // Sincronizza l'URL del browser con il tool/cliente/bacheca attivo (link diretti, bookmark e F5!)
  useEffect(() => {
    if (!isHydrated || typeof window === 'undefined') return;
    const slug = toolSlugFromState(view, socialSubView);
    const params = new URLSearchParams();
    params.set('tool', slug);
    if ((view === 'kanban' || view === 'social') && selectedBoardId) {
      params.set('board', selectedBoardId);
    }
    if (view === 'social' && (socialSubView === 'planner' || socialSubView === 'ig-feed') && igFeedClientId) {
      params.set('client', igFeedClientId);
    }
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      const currentTool = new URLSearchParams(window.location.search).get('tool');
      if (currentTool && currentTool !== slug) {
        window.history.pushState({ tool: slug }, '', nextUrl);
      } else {
        window.history.replaceState({ tool: slug }, '', nextUrl);
      }
    }
  }, [isHydrated, view, socialSubView, selectedBoardId, igFeedClientId]);

  // Supporta i pulsanti Indietro / Avanti del browser tra i tool
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      applyToolFromSearch(window.location.search);
      const b = new URLSearchParams(window.location.search).get('board');
      if (b && visibleBoards.find(x => x.id === b)) setSelectedBoardId(b);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [visibleBoards]);

  useEffect(() => {
    if (isHydrated && selectedBoardId && typeof window !== 'undefined') {
      localStorage.setItem('lastSelectedBoardId', selectedBoardId);
    }
  }, [selectedBoardId, isHydrated]);
  
  const [showImportModal, setShowImportModal] = useState(false);
  // currentUser now declared earlier
  const [currentTime, setCurrentTime] = useState(null);
  const [globalCardId, setGlobalCardId] = useState(null);
  const [globalNotebookClient, setGlobalNotebookClient] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    setCurrentTime(new Date());
    const interval = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(interval);
  }, []);
  
  // Filtri
  const [searchQuery, setSearchQuery] = useState('');
  const [filterUserId, setFilterUserId] = useState('');
  const [filterClientId, setFilterClientId] = useState('');
  const [filterProjectId, setFilterProjectId] = useState('');
  const [filterLabelId, setFilterLabelId] = useState('');
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);

  const activeFiltersCount = (filterClientId ? 1 : 0) + (filterProjectId ? 1 : 0) + (filterLabelId ? 1 : 0) + (filterUserId ? 1 : 0);

  const clearAllFilters = () => {
    setFilterClientId('');
    setFilterProjectId('');
    setFilterLabelId('');
    setFilterUserId('');
  };

  const [showSettings, setShowSettings] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const [allProjects, setAllProjects] = useState([]);
  const [allLabels, setAllLabels] = useState([]);

  // Notifications
  const [notifications, setNotifications] = useState([]);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);

  // Help Modal
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  useEffect(() => {
    fetch('/api/projects').then(r => r.json()).then(data => { if(Array.isArray(data)) setAllProjects(data) });
    if (selectedBoardId) {
      fetch(`/api/labels?boardId=${selectedBoardId}`).then(r => r.json()).then(data => { if(Array.isArray(data)) setAllLabels(data) });
    }
  }, [selectedBoardId]);

  useEffect(() => {
    fetchNotifications();
    fetchAnnouncements();
    const interval = setInterval(() => {
      fetchNotifications();
      fetchAnnouncements();
      fetch('/api/cron/process-queue?force=true').catch(() => {});
    }, 60000);

    const pedSyncInterval = setInterval(() => {
      fetch('/api/cron/sync-peds').catch(() => {});
    }, 30 * 60 * 1000); // 30 minutes
    
    // Auth and Tracking
    const storedUserId = localStorage.getItem('userId');
    if (storedUserId) {
      const userObj = initialMembers.find(m => m.id === storedUserId);
      setCurrentUser(userObj);
      
      if (userObj?.theme) {
        document.documentElement.setAttribute('data-theme', userObj.theme);
      } else {
        document.documentElement.setAttribute('data-theme', 'dark');
      }
      
      // Active tracking logic
      let lastActivityTime = Date.now();
      const updateActivity = () => { lastActivityTime = Date.now(); };
      window.addEventListener('mousemove', updateActivity);
      window.addEventListener('keydown', updateActivity);
      window.addEventListener('click', updateActivity);
      window.addEventListener('scroll', updateActivity);

      // Tracking ping
      const trackInterval = setInterval(() => {
        const timeSinceLastActivity = Date.now() - lastActivityTime;
        
        // Se inattivo da più di 5 minuti, smettiamo di tracciare il tempo loggato (pausa)
        if (timeSinceLastActivity > 5 * 60 * 1000) {
          return; 
        }

        // Se c'è stata attività negli ultimi 2 minuti, è considerato "Attivo"
        const isActive = timeSinceLastActivity < 120000;
        fetch('/api/auth/track', { 
          method: 'POST', 
          body: JSON.stringify({ userId: storedUserId, isActive }) 
        }).catch(() => {});
      }, 60000);

      return () => {
        clearInterval(interval);
        clearInterval(pedSyncInterval);
        clearInterval(trackInterval);
        window.removeEventListener('mousemove', updateActivity);
        window.removeEventListener('keydown', updateActivity);
        window.removeEventListener('click', updateActivity);
        window.removeEventListener('scroll', updateActivity);
      };
    } else {
      router.push('/login');
    }

    return () => clearInterval(interval);
  }, [initialMembers, router]);
  // Announcements
  const [announcements, setAnnouncements] = useState([]);
  const [showAnnouncementsModal, setShowAnnouncementsModal] = useState(false);
  const [hasNewAnnouncements, setHasNewAnnouncements] = useState(false);

  const fetchAnnouncements = async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = await res.json();
        if (data.ANNOUNCEMENTS) {
          const parsed = JSON.parse(data.ANNOUNCEMENTS);
          setAnnouncements(parsed);
          if (parsed.length > 0) {
            const lastSeen = localStorage.getItem('lastSeenAnnouncementAt');
            if (!lastSeen || new Date(parsed[0].createdAt) > new Date(lastSeen)) {
              setHasNewAnnouncements(true);
            } else {
              setHasNewAnnouncements(false);
            }
          } else {
            setHasNewAnnouncements(false);
          }
        }
      }
    } catch(e) {}
  };

  const fetchNotifications = async () => {
    const res = await fetch(`/api/notifications`);
    if (res.ok) {
      const data = await res.json();
      setNotifications(Array.isArray(data) ? data : []);
    }
  };

  const markNotificationAsRead = async (id, link) => {
    await fetch('/api/notifications', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    fetchNotifications();
    if (link) window.location.href = link;
  };

  const markAllAsRead = async () => {
    await fetch(`/api/notifications`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true })
    });
    fetchNotifications();
  };



  // Filtriamo Liste e Cards per la board selezionata
  const boardLists = useMemo(() => initialLists.filter(l => l.boardId === selectedBoardId), [initialLists, selectedBoardId]);
  
  const boardCards = useMemo(() => {
    let cards = liveCards.filter(c => c.boardId === selectedBoardId);
    
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      cards = cards.filter(c => c.name.toLowerCase().includes(q) || (c.description && c.description.toLowerCase().includes(q)));
    }
    
    if (filterUserId) {
      if (filterUserId === 'unassigned') {
         cards = cards.filter(c => !c.assignees || c.assignees.length === 0);
      } else {
         cards = cards.filter(c => c.assignees && c.assignees.some(a => a.id === filterUserId));
      }
    }

    if (filterClientId) {
      cards = cards.filter(c => c.clientId === filterClientId);
    }
    
    if (filterProjectId) {
      cards = cards.filter(c => c.projectId === filterProjectId);
    }

    if (filterLabelId) {
      cards = cards.filter(c => c.labels && c.labels.some(l => l.id === filterLabelId));
    }
    
    return cards;
  }, [liveCards, selectedBoardId, searchQuery, filterUserId, filterClientId, filterProjectId, filterLabelId]);

  const handleRefresh = () => {
    router.refresh(); 
  };

  const handleCardUpdate = (updatedCard) => {
    setLiveCards(prev => prev.map(c => c.id === updatedCard.id ? updatedCard : c));
  };

  const handleCardDelete = (deletedCardId) => {
    setLiveCards(prev => prev.filter(c => c.id !== deletedCardId));
  };

  return (
    <main className={styles.mainContainer}>
      <WelcomeToast currentUser={currentUser} />
      <NotificationPoller currentUser={currentUser} />
      <RogerMascot currentUser={currentUser} cards={liveCards} setView={setView} />
      
      <header className={`glass-panel ${styles.header}`} style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.6rem', padding: '1rem 1.5rem', borderTop: '3px solid var(--accent-primary)' }}>
        <div className={styles.mobileHeaderRow1} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <img src="/logo.png" alt="ShinyUp Logo" style={{ height: '30px', objectFit: 'contain' }} />
              <h1 className="text-gradient" style={{ margin: 0, fontSize: '1.3rem', textShadow: '0 0 20px rgba(161, 189, 207, 0.2)' }}><span style={{ color: 'var(--accent-primary)' }}>Gestion</span>Ale</h1>
            </div>
            <span style={{ background: 'transparent', border: '1px solid var(--accent-primary)', color: 'var(--accent-primary)', boxShadow: '0 0 10px rgba(161, 189, 207, 0.4)', padding: '0.15rem 0.5rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 'bold' }}>
              v2.77.0
            </span>
          </div>

          {/* Mobile Quick Controls (Bacheca + Notifiche + Hamburger) */}
          <div className={styles.mobileShow} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            {visibleBoards.length > 0 && (
              <select 
                value={selectedBoardId} 
                onChange={(e) => setSelectedBoardId(e.target.value)}
                className={styles.mobileBoardSelect}
                title="Cambia Bacheca"
              >
                {visibleBoards.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            )}

            <button 
              onClick={() => setShowNotificationsModal(!showNotificationsModal)} 
              style={{ 
                background: 'transparent', 
                border: 'none', 
                color: 'var(--text-primary)', 
                cursor: 'pointer', 
                position: 'relative', 
                padding: '0.3rem',
                display: 'flex',
                alignItems: 'center',
                animation: notifications.filter(n => !n.read).length > 0 ? 'pulse 1.5s infinite' : 'none'
              }}
              title="Notifiche"
            >
              <Bell size={18} />
              {notifications.filter(n => !n.read).length > 0 && (
                <span style={{ position: 'absolute', top: -2, right: -2, background: 'var(--status-danger)', color: 'white', fontSize: '0.55rem', padding: '1px 4px', borderRadius: '8px', fontWeight: 'bold' }}>
                  {notifications.filter(n => !n.read).length}
                </span>
              )}
            </button>

            <button 
              style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.35rem', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} 
              onClick={() => setIsMobileMenuOpen(true)}
              title="Apri Menu"
            >
              <Menu size={20} />
            </button>
          </div>
          
          <div className={styles.mobileHide} style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <button 
              onClick={() => {
                setShowAnnouncementsModal(true);
                setHasNewAnnouncements(false);
                if (announcements.length > 0) {
                  localStorage.setItem('lastSeenAnnouncementAt', announcements[0].createdAt);
                }
              }}
              style={{ 
                background: hasNewAnnouncements ? 'var(--status-danger)' : 'transparent', 
                color: hasNewAnnouncements ? 'white' : 'var(--text-secondary)', 
                border: 'none', 
                cursor: 'pointer', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.4rem', 
                transition: 'all 0.3s',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                justifyContent: 'center',
                animation: hasNewAnnouncements ? 'pulse 1.5s infinite' : 'none'
              }}
              title="Annunci Team"
            >
              📣
            </button>
            <button 
              onClick={() => setIsHelpOpen(true)}
              style={{ background: 'transparent', color: 'var(--text-secondary)', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', transition: 'all 0.3s' }}
              title="Guida e Automazioni"
            >
              <HelpCircle size={20} />
            </button>
            <button 
              onClick={() => setView(view === 'my-tasks' ? 'kanban' : 'my-tasks')}
              style={{ background: view === 'my-tasks' ? 'var(--status-success)' : 'rgba(161, 189, 207, 0.05)', color: view === 'my-tasks' ? 'white' : 'var(--text-primary)', border: view === 'my-tasks' ? '1px solid var(--status-success)' : '1px solid var(--border-color)', borderRadius: '20px', padding: '0.4rem 1rem', cursor: 'pointer', fontWeight: 'bold', display: 'flex', gap: '0.5rem', alignItems: 'center', transition: 'all 0.3s' }}
            >
              🎯 La Mia Giornata
              {myAssignedSocialNotesCount > 0 && (
                <span style={{ background: '#ef4444', color: '#fff', fontSize: '0.7rem', fontWeight: 800, padding: '1px 6px', borderRadius: 999 }}>
                  {myAssignedSocialNotesCount}
                </span>
              )}
            </button>
            {view === 'kanban' && (
              <button 
                onClick={() => setFilterUserId(filterUserId === currentUser?.id ? '' : currentUser?.id)}
                style={{ background: filterUserId === currentUser?.id ? 'var(--status-warning)' : 'rgba(161, 189, 207, 0.05)', color: filterUserId === currentUser?.id ? 'var(--bg-primary)' : 'var(--text-primary)', border: filterUserId === currentUser?.id ? '1px solid var(--status-warning)' : '1px solid var(--border-color)', borderRadius: '20px', padding: '0.4rem 1rem', cursor: 'pointer', fontWeight: 'bold', display: 'flex', gap: '0.5rem', alignItems: 'center', transition: 'all 0.3s' }}
                title="Filtra Kanban mostrando solo i task assegnati a te"
              >
                🙋‍♂️ I Miei Task
              </button>
            )}
            {view === 'kanban' && (
              <button 
                onClick={() => setShowImportModal(true)}
                style={{ background: 'var(--status-success)', color: 'white', border: 'none', borderRadius: '20px', padding: '0.4rem 1rem', cursor: 'pointer', fontWeight: 'bold', display: 'flex', gap: '0.5rem', alignItems: 'center', transition: 'all 0.3s' }}
                title="Crea Bacheca da Documento AI"
              >
                ✨ Importa Documento
              </button>
            )}
            
            {visibleBoards.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <select 
                  value={selectedBoardId} 
                  onChange={(e) => setSelectedBoardId(e.target.value)}
                  style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontWeight: 'bold' }}
                >
                  {visibleBoards.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                <button 
                  onClick={async () => {
                    const board = visibleBoards.find(b => b.id === selectedBoardId);
                    if (!board) return;
                    const newName = prompt('Nuovo nome bacheca:', board.name);
                    if (newName && newName.trim() !== '' && newName !== board.name) {
                      await fetch(`/api/boards/${selectedBoardId}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name: newName.trim() })
                      });
                      window.location.reload(); // Refresh veloce per aggiornare la UI
                    }
                  }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
                  title="Rinomina Bacheca"
                >
                  <Edit2 size={16} />
                </button>
              </div>
            )}
            {currentTime && (
              <div style={{ color: 'var(--text-secondary)', marginLeft: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', lineHeight: '1.2' }}>
                <div style={{ fontSize: '1rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>
                  {currentTime.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                </div>
                <div style={{ fontSize: '0.75rem' }}>
                  {currentTime.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Action Bar: bottoni rapidi visibili solo da smartphone */}
        <div className={styles.mobileActionBar}>
          <button 
            type="button"
            className={`${styles.mobileActionBtn} ${view === 'my-tasks' ? styles.active : ''}`}
            onClick={() => setView(view === 'my-tasks' ? 'kanban' : 'my-tasks')}
            style={view === 'my-tasks' ? { background: 'var(--status-success)', color: 'white', borderColor: 'var(--status-success)' } : {}}
          >
            🎯 La Mia Giornata
          </button>
          
          {isAlessandro && (
            <>
              <button 
                type="button"
                className={`${styles.mobileActionBtn} ${view === 'boats-ai' ? styles.active : ''}`}
                onClick={() => setView(view === 'boats-ai' ? 'kanban' : 'boats-ai')}
                style={view === 'boats-ai' ? { background: '#06b6d4', color: '#fff', borderColor: '#06b6d4' } : { borderColor: '#06b6d4', color: '#06b6d4' }}
              >
                🚤 Barche AI
              </button>
              <button 
                type="button"
                className={`${styles.mobileActionBtn} ${view === 'eco-ai' ? styles.active : ''}`}
                onClick={() => setView(view === 'eco-ai' ? 'kanban' : 'eco-ai')}
                style={view === 'eco-ai' ? { background: '#10b981', color: '#fff', borderColor: '#10b981' } : { borderColor: '#10b981', color: '#34d399' }}
              >
                🌿 Eco AI
              </button>
            </>
          )}
          
          {view === 'kanban' && (
            <button 
              type="button"
              className={`${styles.mobileActionBtn} ${filterUserId === currentUser?.id ? styles.active : ''}`}
              onClick={() => setFilterUserId(filterUserId === currentUser?.id ? '' : currentUser?.id)}
              style={filterUserId === currentUser?.id ? { background: 'var(--status-warning)', color: '#0f172a', borderColor: 'var(--status-warning)' } : {}}
            >
              🙋‍♂️ I Miei Task
            </button>
          )}

          {view === 'kanban' && (
            <button 
              type="button"
              className={styles.mobileActionBtn}
              onClick={() => setShowImportModal(true)}
              style={{ background: 'rgba(16, 185, 129, 0.15)', borderColor: '#10b981', color: '#10b981' }}
            >
              ✨ Importa AI
            </button>
          )}

          <button 
            type="button"
            className={styles.mobileActionBtn}
            onClick={() => {
              setShowAnnouncementsModal(true);
              setHasNewAnnouncements(false);
              if (announcements.length > 0) {
                localStorage.setItem('lastSeenAnnouncementAt', announcements[0].createdAt);
              }
            }}
          >
            📣 Annunci {hasNewAnnouncements && '🔴'}
          </button>

          <button 
            type="button"
            className={styles.mobileActionBtn}
            onClick={() => setIsHelpOpen(true)}
          >
            ❓ Guida
          </button>
        </div>

        <div className={styles.mobileHide}>
          <div className="header-row-scroll" style={{ display: 'flex', gap: '0.5rem', background: 'var(--bg-glass)', padding: '0.4rem 0.6rem', borderRadius: '8px', flexWrap: 'nowrap', alignItems: 'center', border: '1px solid var(--border-color)', backdropFilter: 'blur(12px)' }}>
            
            {view !== 'settings' && (<>
            {/* Search */}
            <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-primary)', padding: '0 0.4rem', borderRadius: '20px', border: '1px solid var(--border-color)', transition: 'width 0.3s ease', width: searchQuery ? '150px' : '32px', overflow: 'hidden' }}>
              <Search size={14} color="var(--text-secondary)" style={{ minWidth: '14px', cursor: 'pointer' }} onClick={(e) => { e.target.nextSibling?.focus(); }} />
              <input 
                type="text" 
                placeholder="Cerca..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onFocus={(e) => e.target.parentElement.style.width = '150px'}
                onBlur={(e) => { if (!searchQuery) e.target.parentElement.style.width = '32px' }}
                style={{ border: 'none', background: 'transparent', padding: '0.3rem', width: '100%', outline: 'none', color: 'var(--text-primary)', fontSize: '0.8rem', marginLeft: '0.3rem' }}
              />
            </div>
            
            {/* Filter Toggle Button */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <button
                type="button"
                onClick={() => setShowFilterDropdown(!showFilterDropdown)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  background: showFilterDropdown ? 'rgba(59, 130, 246, 0.25)' : (activeFiltersCount > 0 ? 'rgba(59, 130, 246, 0.18)' : 'var(--bg-primary)'),
                  color: (showFilterDropdown || activeFiltersCount > 0) ? 'var(--accent-primary)' : 'var(--text-secondary)',
                  border: (showFilterDropdown || activeFiltersCount > 0) ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                  borderRadius: '20px',
                  padding: '0.3rem 0.75rem',
                  fontSize: '0.8rem',
                  fontWeight: (showFilterDropdown || activeFiltersCount > 0) ? '600' : 'normal',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  boxShadow: (showFilterDropdown || activeFiltersCount > 0) ? '0 0 10px rgba(59, 130, 246, 0.3)' : 'none'
                }}
                title={showFilterDropdown ? "Nascondi barra filtri" : "Mostra menu filtri"}
              >
                <Filter size={13} color={(showFilterDropdown || activeFiltersCount > 0) ? 'var(--accent-primary)' : 'var(--text-secondary)'} />
                <span>Filtri</span>
                {activeFiltersCount > 0 && (
                  <span style={{
                    background: 'var(--accent-primary)',
                    color: '#0f172a',
                    borderRadius: '10px',
                    padding: '1px 6px',
                    fontSize: '0.68rem',
                    fontWeight: 'bold',
                    lineHeight: '1.2'
                  }}>
                    {activeFiltersCount}
                  </span>
                )}
              </button>

              {activeFiltersCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  title="Azzera tutti i filtri"
                  style={{
                    background: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    color: 'var(--status-danger)',
                    cursor: 'pointer',
                    borderRadius: '20px',
                    padding: '0.3rem 0.6rem',
                    fontSize: '0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <X size={12} />
                  <span>Azzera</span>
                </button>
              )}
            </div>
            </>)}

            <div style={{ flex: 1 }}></div>

            {/* Nav Tabs merged into the same row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              {canAccessTab(currentUser, 'kanban') && (
                <button className={`${styles.navButton} ${view === 'kanban' ? styles.active : ''}`} onClick={() => setView('kanban')} disabled={visibleBoards.length === 0} style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}>📋 Kanban</button>
              )}
              {canAccessTab(currentUser, 'social') && (
                <button className={`${styles.navButton} ${view === 'social' ? styles.active : ''}`} onClick={() => setView('social')} style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span>📅 Social</span>
                  {unreadSocialNotesCount > 0 && (
                    <span
                      title={`${unreadSocialNotesCount} note/modifiche cliente non lette`}
                      style={{ background: '#ef4444', color: '#fff', fontSize: '0.68rem', fontWeight: 800, padding: '1px 6px', borderRadius: 999, lineHeight: 1.2 }}
                    >
                      {unreadSocialNotesCount}
                    </span>
                  )}
                </button>
              )}
              {canAccessTab(currentUser, 'projects') && (
                <button className={`${styles.navButton} ${view === 'projects' ? styles.active : ''}`} onClick={() => setView('projects')} style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}>🏢 Progetti</button>
              )}
              {canAccessTab(currentUser, 'clients') && (
                <button className={`${styles.navButton} ${view === 'clients' ? styles.active : ''}`} onClick={() => setView('clients')} style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}>👥 Clienti</button>
              )}
              {canAccessTab(currentUser, 'accesses') && (
                <button className={`${styles.navButton} ${view === 'accesses' ? styles.active : ''}`} onClick={() => setView('accesses')} style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}>🔑 Accessi</button>
              )}
              {canAccessTab(currentUser, 'crm') && (
                <button className={`${styles.navButton} ${view === 'crm' ? styles.active : ''}`} onClick={() => setView('crm')} style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem', color: '#10b981' }}>🤝 Commerciale</button>
              )}
              {canAccessTab(currentUser, 'management') && (
                <button className={`${styles.navButton} ${view === 'management' ? styles.active : ''}`} onClick={() => setView('management')} style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem', color: 'var(--accent-primary)' }}>👑 Management</button>
              )}
              {isAlessandro && (
                <>
                  <button 
                    className={`${styles.navButton} ${view === 'boats-ai' ? styles.active : ''}`} 
                    onClick={() => setView('boats-ai')} 
                    style={{ 
                      padding: '0.3rem 0.6rem', 
                      fontSize: '0.8rem', 
                      color: '#06b6d4', 
                      fontWeight: 700, 
                      border: view === 'boats-ai' ? '1px solid #06b6d4' : '1px solid rgba(6, 182, 212, 0.4)',
                      background: view === 'boats-ai' ? 'rgba(6, 182, 212, 0.15)' : 'transparent'
                    }}
                    title="Test Assistente Barche AI WhatsApp"
                  >
                    🚤 Barche AI
                  </button>
                  <button 
                    className={`${styles.navButton} ${view === 'eco-ai' ? styles.active : ''}`} 
                    onClick={() => setView('eco-ai')} 
                    style={{ 
                      padding: '0.3rem 0.6rem', 
                      fontSize: '0.8rem', 
                      color: '#34d399', 
                      fontWeight: 700, 
                      border: view === 'eco-ai' ? '1px solid #10b981' : '1px solid rgba(16, 185, 129, 0.4)',
                      background: view === 'eco-ai' ? 'rgba(16, 185, 129, 0.16)' : 'transparent'
                    }}
                    title="Sperimentale (Solo Ale): Calcolatore Costo Ecologico Prompt AI"
                  >
                    🌿 Eco AI
                  </button>
                </>
              )}
              <button className={styles.navButton} onClick={() => setShowLeaderboard(true)} style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}>
                🏆 Classifica
              </button>
              <button className={`${styles.navButton} ${view === 'settings' ? styles.active : ''}`} onClick={() => setView('settings')} style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}>⚙️ Imposta</button>
              
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', marginLeft: '0.5rem' }}>
                <button 
                  onClick={() => setShowNotificationsModal(!showNotificationsModal)} 
                  style={{ 
                    background: 'transparent', 
                    border: 'none', 
                    color: 'var(--text-primary)', 
                    cursor: 'pointer', 
                    position: 'relative', 
                    padding: '0.2rem',
                    animation: notifications.filter(n => !n.read).length > 0 ? 'pulse 1.5s infinite' : 'none'
                  }}
                >
                  <Bell size={16} />
                  {notifications.filter(n => !n.read).length > 0 && (
                    <span style={{ position: 'absolute', top: -5, right: -5, background: 'var(--status-danger)', color: 'white', fontSize: '0.6rem', padding: '2px 4px', borderRadius: '10px', fontWeight: 'bold' }}>
                      {notifications.filter(n => !n.read).length}
                    </span>
                  )}
                </button>
                {showNotificationsModal && (
                  <div style={{ position: 'absolute', top: '100%', right: 0, width: '300px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.2)', zIndex: 1000, overflow: 'hidden' }}>
                    <div style={{ padding: '0.8rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h4 style={{ margin: 0 }}>Notifiche</h4>
                      <button onClick={markAllAsRead} style={{ fontSize: '0.75rem', background: 'transparent', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer' }}>Letto tutto</button>
                    </div>
                    <div style={{ maxHeight: '350px', overflowY: 'auto' }}>
                      {notifications.length === 0 ? (
                        <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Nessuna notifica.</div>
                      ) : (
                        notifications.map(n => (
                          <div key={n.id} onClick={() => markNotificationAsRead(n.id, n.link)} style={{ padding: '0.8rem', borderBottom: '1px solid var(--border-color)', cursor: 'pointer', background: n.read ? 'transparent' : 'rgba(var(--accent-rgb), 0.1)' }}>
                            <div style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>{n.message}</div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>{new Date(n.createdAt).toLocaleString()}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Dedicated Expandable Filter Toolbar (Row 3) */}
          {showFilterDropdown && view !== 'settings' && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              background: 'var(--bg-glass)',
              padding: '0.5rem 0.8rem',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              backdropFilter: 'blur(12px)',
              marginTop: '0.4rem',
              flexWrap: 'wrap',
              boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
              animation: 'fadeIn 0.2s ease'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--accent-primary)', fontSize: '0.8rem', fontWeight: 'bold' }}>
                <Filter size={13} color="var(--accent-primary)" />
                <span>Filtra per:</span>
              </div>

              {/* 1. Cliente */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>🏢</span>
                <select
                  value={filterClientId}
                  onChange={e => {
                    const cid = e.target.value;
                    setFilterClientId(cid);
                    if (cid) {
                      const client = initialClients.find(c => c.id === cid);
                      if (client) {
                        const board = initialBoards.find(b => b.name.toLowerCase().includes(client.name.toLowerCase()));
                        if (board) setSelectedBoardId(board.id);
                      }
                    }
                  }}
                  style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.78rem' }}
                >
                  <option value="">Tutti i Clienti</option>
                  {(initialClients || []).filter(c => c.status !== 'NASCOSTO' && c.status !== 'OBSOLETO').sort((a, b) => a.name.localeCompare(b.name)).map(c => <option key={c.id} value={c.id}>{c.name}{c.status === 'UNA_TANTUM' ? ' (Spot)' : ''}</option>)}
                </select>
              </div>

              {/* 2. Progetto */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>📁</span>
                <select
                  value={filterProjectId}
                  onChange={e => setFilterProjectId(e.target.value)}
                  style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.78rem' }}
                >
                  <option value="">Tutti i Progetti</option>
                  {allProjects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>

              {/* 3. Etichetta */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>🏷️</span>
                <select
                  value={filterLabelId}
                  onChange={e => setFilterLabelId(e.target.value)}
                  style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.78rem' }}
                >
                  <option value="">Tutte le Etichette</option>
                  {allLabels.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>

              {/* 4. Utente */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>👤</span>
                <select
                  value={filterUserId}
                  onChange={e => setFilterUserId(e.target.value)}
                  style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.78rem' }}
                >
                  <option value="">Tutti gli Utenti</option>
                  <option value="unassigned">Non Assegnati</option>
                  {initialMembers.map(m => {
                    const assignedCards = initialCards.filter(c => c.assignees && c.assignees.some(a => a.id === m.id));
                    let workloadEmoji = '🟢';
                    if (assignedCards.length >= 5 && assignedCards.length <= 10) workloadEmoji = '🟡';
                    if (assignedCards.length > 10) workloadEmoji = '🔴';
                    return <option key={m.id} value={m.id}>{workloadEmoji} {m.name} ({assignedCards.length})</option>;
                  })}
                </select>
              </div>

              {activeFiltersCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  style={{
                    background: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    color: 'var(--status-danger)',
                    cursor: 'pointer',
                    borderRadius: '6px',
                    padding: '0.25rem 0.6rem',
                    fontSize: '0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontWeight: 600
                  }}
                >
                  <X size={12} /> Azzera tutti ({activeFiltersCount})
                </button>
              )}

              <div style={{ flex: 1 }}></div>

              <button
                type="button"
                onClick={() => setShowFilterDropdown(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontSize: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.2rem',
                  padding: '0.2rem 0.4rem',
                  borderRadius: '4px'
                }}
                title="Chiudi barra filtri"
              >
                <X size={13} /> Chiudi
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Hamburger Menu Overlay */}
      {isMobileMenuOpen && (
        <div className={styles.hamburgerMenuOverlay}>
          <div className={styles.hamburgerHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <img src="/logo.png" alt="Logo" style={{ height: '24px', objectFit: 'contain' }} />
              <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Menu GestionAle</h3>
            </div>
            <button className={styles.hamburgerCloseBtn} onClick={() => setIsMobileMenuOpen(false)}>
              <X size={20} />
            </button>
          </div>

          {/* User Profile Card */}
          {currentUser && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', background: 'var(--bg-glass)', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: 'var(--accent-primary)', color: '#0f172a', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem', flexShrink: 0 }}>
                {currentUser.name?.[0]?.toUpperCase() || 'U'}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 'bold', fontSize: '0.9rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{currentUser.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{currentUser.email}</div>
              </div>
              <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', padding: '0.2rem 0.45rem', borderRadius: '4px', background: currentUser.role === 'admin' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(161, 189, 207, 0.2)', color: currentUser.role === 'admin' ? '#ef4444' : 'var(--accent-primary)', fontWeight: 'bold' }}>
                {currentUser.role}
              </span>
            </div>
          )}

          {/* Views List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', flex: 1, overflowY: 'auto' }}>
            <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-secondary)', fontWeight: 'bold', padding: '0.4rem 0.2rem 0.2rem 0.2rem' }}>Aree Operative</div>
            
            {canAccessTab(currentUser, 'kanban') && (
              <button onClick={() => { setIsMobileMenuOpen(false); setView('kanban'); }} className={styles.navButton} style={{ background: view === 'kanban' ? 'var(--accent-primary)' : 'transparent', color: view === 'kanban' ? '#0f172a' : 'var(--text-primary)', fontWeight: view === 'kanban' ? 'bold' : 'normal', padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
                📋 Bacheca Kanban
              </button>
            )}
            <button onClick={() => { setIsMobileMenuOpen(false); setView('my-tasks'); }} className={styles.navButton} style={{ background: view === 'my-tasks' ? 'var(--status-success)' : 'transparent', color: view === 'my-tasks' ? 'white' : 'var(--text-primary)', fontWeight: view === 'my-tasks' ? 'bold' : 'normal', padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
              🎯 La Mia Giornata
            </button>
            {canAccessTab(currentUser, 'projects') && (
              <button onClick={() => { setIsMobileMenuOpen(false); setView('projects'); }} className={styles.navButton} style={{ background: view === 'projects' ? 'var(--accent-primary)' : 'transparent', color: view === 'projects' ? '#0f172a' : 'var(--text-primary)', fontWeight: view === 'projects' ? 'bold' : 'normal', padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
                🏢 Progetti & Obiettivi
              </button>
            )}
            {canAccessTab(currentUser, 'clients') && (
              <button onClick={() => { setIsMobileMenuOpen(false); setView('clients'); }} className={styles.navButton} style={{ background: view === 'clients' ? 'var(--accent-primary)' : 'transparent', color: view === 'clients' ? '#0f172a' : 'var(--text-primary)', fontWeight: view === 'clients' ? 'bold' : 'normal', padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
                👥 Clienti & Knowledge Base
              </button>
            )}
            {canAccessTab(currentUser, 'accesses') && (
              <button onClick={() => { setIsMobileMenuOpen(false); setView('accesses'); }} className={styles.navButton} style={{ background: view === 'accesses' ? 'var(--accent-primary)' : 'transparent', color: view === 'accesses' ? '#0f172a' : 'var(--text-primary)', fontWeight: view === 'accesses' ? 'bold' : 'normal', padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
                🔑 Accessi & Password
              </button>
            )}
            {canAccessTab(currentUser, 'social') && (
              <>
                <button onClick={() => { setIsMobileMenuOpen(false); setSocialSubView('calendar'); setView('social'); }} className={styles.navButton} style={{ background: view === 'social' && socialSubView === 'calendar' ? 'var(--accent-primary)' : 'transparent', color: view === 'social' && socialSubView === 'calendar' ? '#0f172a' : 'var(--text-primary)', fontWeight: view === 'social' && socialSubView === 'calendar' ? 'bold' : 'normal', padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
                  📅 Calendario Social
                </button>
                <button onClick={() => { setIsMobileMenuOpen(false); setSocialSubView('ig-feed'); setView('social'); }} className={styles.navButton} style={{ background: view === 'social' && socialSubView === 'ig-feed' ? 'var(--accent-primary)' : 'transparent', color: view === 'social' && socialSubView === 'ig-feed' ? '#0f172a' : 'var(--text-primary)', fontWeight: view === 'social' && socialSubView === 'ig-feed' ? 'bold' : 'normal', padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
                  📸 Feed Instagram
                </button>
                <button onClick={() => { setIsMobileMenuOpen(false); setSocialSubView('meta-qa'); setView('social'); }} className={styles.navButton} style={{ background: view === 'social' && socialSubView === 'meta-qa' ? 'var(--accent-primary)' : 'transparent', color: view === 'social' && socialSubView === 'meta-qa' ? '#0f172a' : 'var(--text-primary)', fontWeight: view === 'social' && socialSubView === 'meta-qa' ? 'bold' : 'normal', padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
                  🛡️ Controllo Post BM
                </button>
              </>
            )}
            
            {canAccessTab(currentUser, 'crm') && (
              <button onClick={() => { setIsMobileMenuOpen(false); setView('crm'); }} className={styles.navButton} style={{ background: view === 'crm' ? '#10b981' : 'transparent', color: view === 'crm' ? 'white' : '#10b981', fontWeight: view === 'crm' ? 'bold' : 'normal', padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
                🤝 Commerciale CRM
              </button>
            )}
            {canAccessTab(currentUser, 'management') && (
              <button onClick={() => { setIsMobileMenuOpen(false); setView('management'); }} className={styles.navButton} style={{ background: view === 'management' ? 'var(--accent-primary)' : 'transparent', color: view === 'management' ? '#0f172a' : 'var(--accent-primary)', fontWeight: view === 'management' ? 'bold' : 'normal', padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
                👑 Management
              </button>
            )}
            <button onClick={() => { setIsMobileMenuOpen(false); setShowLeaderboard(true); }} className={styles.navButton} style={{ padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
              🏆 Classifica Team
            </button>
            <button onClick={() => { setIsMobileMenuOpen(false); setView('settings'); }} className={styles.navButton} style={{ background: view === 'settings' ? 'var(--accent-primary)' : 'transparent', color: view === 'settings' ? '#0f172a' : 'var(--text-primary)', fontWeight: view === 'settings' ? 'bold' : 'normal', padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
              ⚙️ Impostazioni
            </button>

            <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-secondary)', fontWeight: 'bold', padding: '0.8rem 0.2rem 0.2rem 0.2rem' }}>Strumenti & Supporto</div>

            <button onClick={() => { setIsMobileMenuOpen(false); setShowImportModal(true); }} className={styles.navButton} style={{ padding: '0.65rem 0.8rem', fontSize: '0.9rem', color: '#10b981' }}>
              ✨ Importa Documento AI
            </button>
            <button onClick={() => { setIsMobileMenuOpen(false); setShowAnnouncementsModal(true); }} className={styles.navButton} style={{ padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
              📣 Annunci Team {hasNewAnnouncements && '🔴'}
            </button>
            <button onClick={() => { setIsMobileMenuOpen(false); setIsHelpOpen(true); }} className={styles.navButton} style={{ padding: '0.65rem 0.8rem', fontSize: '0.9rem' }}>
              ❓ Guida & Note di Rilascio
            </button>

            <hr style={{ borderColor: 'var(--border-color)', margin: '0.5rem 0' }} />

            <button 
              onClick={() => {
                if (confirm('Vuoi davvero uscire da GestionAle?')) {
                  localStorage.removeItem('token');
                  router.push('/login');
                }
              }} 
              className={styles.navButton} 
              style={{ padding: '0.65rem 0.8rem', fontSize: '0.9rem', color: 'var(--status-danger)' }}
            >
              🚪 Esci dall&apos;account
            </button>
          </div>
        </div>
      )}
      
      <div className={styles.content}>
        <section className={styles.viewArea} style={{ padding: view === 'settings' ? '1rem' : 0 }}>
          {view === 'kanban' && (
            <KanbanView 
              boardId={selectedBoardId} 
              lists={boardLists} 
              cards={boardCards} 
              members={initialMembers} 
              clients={initialClients || []}
              onRefresh={handleRefresh} 
              onCardUpdate={handleCardUpdate}
              currentUser={currentUser}
              filterClientId={filterClientId}
              onCardClick={setGlobalCardId}
              onOpenNotebook={setGlobalNotebookClient}
              activeBoard={initialBoards.find(b => b.id === selectedBoardId)}
            />
          )}

          {view === 'projects' && (
            <ProjectsView 
              clients={initialClients || []} 
              members={initialMembers || []}
              currentUser={currentUser}
              onRefresh={handleRefresh} 
              onNavigateToBoard={(boardId) => {
                setView('kanban');
                setSelectedBoardId(boardId);
              }}
              onCardClick={setGlobalCardId}
            />
          )}
          {view === 'clients' && (
            <ClientsView
              clients={initialClients}
              cards={liveCards}
              members={initialMembers}
              onRefresh={handleRefresh}
              onOpenNotebook={setGlobalNotebookClient}
              onOpenIgFeed={(clientId) => {
                setIgFeedClientId(clientId);
                setSocialSubView('ig-feed');
                setView('social');
              }}
            />
          )}
          {view === 'social' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', padding: '0.6rem 1rem 0', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setSocialSubView('planner')}
                  style={{
                    padding: '0.45rem 1rem',
                    borderRadius: '8px',
                    border: socialSubView === 'planner' ? '1px solid #10b981' : '1px solid var(--border-color)',
                    background: socialSubView === 'planner' ? 'linear-gradient(135deg, #059669, #10b981)' : 'var(--bg-glass)',
                    color: socialSubView === 'planner' ? '#ffffff' : 'var(--text-primary)',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer'
                  }}
                >
                  📋 Piano Editoriale
                  {unreadSocialNotesCount > 0 && (
                    <span style={{ marginLeft: 6, background: '#ef4444', color: '#fff', fontSize: '0.72rem', fontWeight: 800, padding: '1px 7px', borderRadius: 999 }}>
                      {unreadSocialNotesCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSocialSubView('ig-feed')}
                  style={{
                    padding: '0.45rem 1rem',
                    borderRadius: '8px',
                    border: socialSubView === 'ig-feed' ? '1px solid #e1306c' : '1px solid var(--border-color)',
                    background: socialSubView === 'ig-feed' ? 'linear-gradient(135deg, #f58529, #dd2a7b, #8134af)' : 'var(--bg-glass)',
                    color: socialSubView === 'ig-feed' ? '#ffffff' : 'var(--text-primary)',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer'
                  }}
                >
                  📸 Feed Instagram (Interno)
                </button>
                <button
                  type="button"
                  onClick={() => setSocialSubView('calendar')}
                  style={{
                    padding: '0.45rem 1rem',
                    borderRadius: '8px',
                    border: socialSubView === 'calendar' ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                    background: socialSubView === 'calendar' ? 'var(--accent-primary)' : 'var(--bg-glass)',
                    color: socialSubView === 'calendar' ? '#0f172a' : 'var(--text-primary)',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer'
                  }}
                >
                  📅 Calendario Multi-Cliente
                </button>
                <button
                  type="button"
                  onClick={() => setSocialSubView('meta-qa')}
                  style={{
                    padding: '0.45rem 1rem',
                    borderRadius: '8px',
                    border: socialSubView === 'meta-qa' ? '1px solid #6366f1' : '1px solid var(--border-color)',
                    background: socialSubView === 'meta-qa' ? 'linear-gradient(135deg, #2563eb, #7c3aed)' : 'var(--bg-glass)',
                    color: socialSubView === 'meta-qa' ? '#ffffff' : 'var(--text-primary)',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer'
                  }}
                >
                  🛡️ Controllo Post BM
                </button>
              </div>

              {socialSubView === 'meta-qa' ? (
                <MetaPostQaView clients={agencyClients} />
              ) : socialSubView === 'planner' ? (
                <EditorialPlanner
                  key={`planner_${activeAgency}`}
                  clients={agencyClients}
                  members={initialMembers}
                  currentUser={currentUser}
                  activeAgency={activeAgency}
                  initialClientId={igFeedClientId}
                  onClientChange={setIgFeedClientId}
                  onNotesCountChanged={refreshSocialNotesCount}
                  onOpenIgFeed={(cid) => {
                    if (cid) setIgFeedClientId(cid);
                    setSocialSubView('ig-feed');
                  }}
                />
              ) : socialSubView === 'calendar' ? (
                <SocialCalendar
                  key={`calendar_${activeAgency}`}
                  clients={agencyClients}
                  activeAgency={activeAgency}
                  users={initialMembers}
                  currentUser={currentUser}
                  onNotesCountChanged={refreshSocialNotesCount}
                  onOpenPlanner={(cid) => {
                    if (cid) setIgFeedClientId(cid);
                    setSocialSubView('planner');
                  }}
                />
              ) : (
                <div style={{ padding: '0 0.8rem 1rem' }}>
                  <InstagramFeedEditor
                    key={`igfeed_${activeAgency}`}
                    mode="agency"
                    clients={agencyClients}
                    members={initialMembers}
                    currentUser={currentUser}
                    activeAgency={activeAgency}
                    initialClientId={igFeedClientId}
                    onNotesCountChanged={refreshSocialNotesCount}
                  />
                </div>
              )}
            </div>
          )}
          {view === 'accesses' && (
            <AccessesView clients={initialClients} onRefresh={handleRefresh} />
          )}
          {view === 'my-tasks' && (
            <MyTasksView 
              cards={liveCards} 
              currentUser={currentUser} 
              clients={initialClients || []} 
              boards={initialBoards} 
              allMembers={initialMembers}
              lists={initialLists || []}
              activeAgency={activeAgency}
              onCardUpdate={handleCardUpdate} 
              onRefresh={handleRefresh}
              onCardClick={setGlobalCardId}
              onOpenNotebook={setGlobalNotebookClient}
              onNotesCountChanged={refreshSocialNotesCount}
              onOpenEditorialPlanner={(cid) => {
                if (cid) setIgFeedClientId(cid);
                setSocialSubView('planner');
                setView('social');
              }}
            />
          )}
          {view === 'settings' && (
            <SettingsPanel 
              members={initialMembers} 
              boards={initialBoards} 
              clients={initialClients || []} 
              currentUser={currentUser}
              lists={initialLists || []}
              onRefresh={handleRefresh}
              setView={setView}
              onUserPermissionsUpdated={(updatedUser) => {
                if (currentUser && updatedUser && updatedUser.id === currentUser.id) {
                  setCurrentUser(prev => ({
                    ...prev,
                    allowedTabs: updatedUser.allowedTabs,
                    hasCrmAccess: updatedUser.hasCrmAccess
                  }));
                }
              }}
            />
          )}
          {view === 'crm' && canAccessTab(currentUser, 'crm') && (
            <CRMTab 
              users={initialMembers}
              currentUser={currentUser}
              activeBoard={visibleBoards.find(b => b.id === selectedBoardId)}
              boards={visibleBoards}
              onSelectBoard={setSelectedBoardId}
            />
          )}

          {view === 'management' && canAccessTab(currentUser, 'management') && (
            <ManagementPanel 
              members={initialMembers} 
              clients={initialClients}
              currentUser={currentUser}
            />
          )}
          {view === 'archive' && (
            <ArchiveView clients={initialClients} />
          )}
          {view === 'boats-ai' && isAlessandro && (
            <BoatsAIView currentUser={currentUser} />
          )}
          {view === 'eco-ai' && isAlessandro && (
            <EcoAIView currentUser={currentUser} />
          )}
          {visibleBoards.length === 0 && view !== 'settings' && view !== 'archive' && view !== 'boats-ai' && view !== 'eco-ai' && (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              Nessuna bacheca disponibile o creata.
            </div>
          )}
        </section>
      </div>
      
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
      {showLeaderboard && <LeaderboardModal onClose={() => setShowLeaderboard(false)} />}
      {isHelpOpen && <HelpModal onClose={() => setIsHelpOpen(false)} />}
      {showImportModal && (
        <DocumentImportModal 
          onClose={() => setShowImportModal(false)} 
          onRefresh={() => window.location.reload()}
          boardLists={boardLists}
          selectedBoardId={selectedBoardId}
        />
      )}
      {globalCardId && (
        <CardModal 
          cardId={globalCardId} 
          members={initialMembers} 
          currentUser={currentUser}
          onRefresh={handleRefresh}
          onDeleteCard={handleCardDelete}
          activeBoard={initialBoards.find(b => b.id === (liveCards.find(c => c.id === globalCardId)?.boardId))}
          onClose={() => {
            setGlobalCardId(null);
            const url = new URL(window.location.href);
            url.searchParams.delete('card');
            window.history.replaceState({}, '', url);
          }} 
          onOpenNotebook={setGlobalNotebookClient}
        />
      )}
      {globalNotebookClient && (
        <ClientNotebookModal 
          client={globalNotebookClient} 
          onClose={() => setGlobalNotebookClient(null)} 
        />
      )}
      
      {showAnnouncementsModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', zIndex: 100000, display: 'flex', justifyContent: 'center', alignItems: 'center' }} onClick={() => setShowAnnouncementsModal(false)}>
          <div style={{ background: 'var(--bg-primary)', padding: '2rem', borderRadius: '12px', maxWidth: '500px', width: '90%', maxHeight: '80vh', overflowY: 'auto', border: '1px solid var(--border-color)', boxShadow: '0 10px 25px rgba(0,0,0,0.5)' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>📣 Annunci Team</h2>
              <button onClick={() => setShowAnnouncementsModal(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '1.2rem' }}>✕</button>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {announcements.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', textAlign: 'center' }}>Nessun annuncio presente.</p>
              ) : (
                announcements.map(a => (
                  <div key={a.id} style={{ background: 'var(--bg-glass)', border: '1px solid var(--border-color)', padding: '1rem', borderRadius: '8px' }}>
                    <p style={{ margin: '0 0 0.5rem 0', whiteSpace: 'pre-wrap', lineHeight: '1.5' }}>{a.text}</p>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textAlign: 'right' }}>
                      — {a.author}, {new Date(a.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
            
            <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', textAlign: 'center', marginTop: '1rem', opacity: 0.7 }}>
              v2.77.0
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
