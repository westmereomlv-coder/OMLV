import React, { useState, useEffect } from 'react';
import styles from './App.module.css';
import { Sidebar } from './components/Sidebar/Sidebar';
import { Topbar } from './components/Topbar/Topbar';
import { ActivityHistoryDrawer } from './components/Layout/ActivityHistoryDrawer';
import { DashboardView } from './components/Dashboard/DashboardView';
import { GenericPageView } from './components/PageView/GenericPageView';
import { DueReportsModal } from './components/DueReportsModal/DueReportsModal';
import { LoginModal } from './components/Modals/LoginModal';
import { PAGES_CONFIG } from './data/pagesConfig';
import { GarageDashboardView } from './components/Dashboard/GarageDashboardView';
import { DailyMaintenanceDashboardView } from './components/Dashboard/DailyMaintenanceDashboardView';
import { DailyMaintenanceChatView } from './components/Maintenance/DailyMaintenanceChatView';
import { SoftwareWhatsAppChatView } from './components/Maintenance/SoftwareWhatsAppChatView';
import { SpareDashboardView } from './components/Dashboard/SpareDashboardView';
import { StaffDashboardView } from './components/StaffDashboard/StaffDashboardView';
import { TTLoadingSuiteView } from './components/TTLoading/TTLoadingSuiteView';
import { BalanceMasterView } from './components/TTLoading/BalanceMasterView';
import { AllotExtraHsdView } from './components/TTLoading/AllotExtraHsdView';
import { CardMasterView } from './components/OtpFuel/CardMasterView';
import { OtpFuelView } from './components/OtpFuel/OtpFuelView';
import { TTDocumentsView } from './components/TTDocuments/TTDocumentsView';
import { TTVaultView } from './components/TTDocuments/TTVaultView';
import { DriverExpenseSuiteView } from './components/DriverExpense/DriverExpenseSuiteView';
import { MaintenanceSuiteView } from './components/Maintenance/MaintenanceSuiteView';
import { AccountAdminSuiteView } from './components/Accounts/AccountAdminSuiteView';
import { GarageManagementView } from './components/Portals/GarageManagementView';
import { SpareManagementView } from './components/Portals/SpareManagementView';
import { PumpManagementView } from './components/Portals/PumpManagementView';
import { PumpDashboardView } from './components/Dashboard/PumpDashboardView';
import { VendorManagementView } from './components/Vendors/VendorManagementView';
import { FleetSupervisorHubView } from './components/Supervisor/FleetSupervisorHubView';
import { PortalProfileView } from './components/Portals/PortalProfileView';
import { MobilOilHubView } from './components/FleetAssets/MobilOilHubView';
import { TyreMasterView } from './components/FleetAssets/TyreMasterView';
import { TyreManagementView } from './components/FleetAssets/TyreManagementView';
import { BatteryManagementView } from './components/FleetAssets/BatteryManagementView';
import { VehicleKhataView } from './components/Accounts/VehicleKhataView';
import { CentralPassingHubView } from './components/Passing/CentralPassingHubView';
import { MenuAdjustmentView } from './components/Settings/MenuAdjustmentView';
import { LandingPageView } from './components/Landing/LandingPageView';
import { LegalPageView } from './components/Landing/LegalPageView';
import { MonthlyReportView } from './components/Reports/MonthlyReportView';
import { BankReconciliationView } from './components/Accounts/BankReconciliationView';
import { BankFlowDiagramView } from './components/Accounts/BankFlowDiagramView';
import { IconDashboardView } from './components/Dashboard/IconDashboardView';
import { SoftwareFlowMapView } from './components/Dashboard/SoftwareFlowMapView';
import { WhatsAppApiMasterView } from './components/Admin/WhatsAppApiMasterView';
import { MobileAppHome } from './components/Mobile/MobileAppHome';
import mobileStyles from './components/Mobile/MobileAppHome.module.css';
import { MinakiAgroView } from './components/Agro/MinakiAgroView';
import { seedService } from './services/seedService';
import { authService } from './services/authService';
import { userService } from './services/userService';
import { loadingTracker } from './services/loadingTracker';
import { GlobalLoader } from './components/Common/GlobalLoader';
import { ToastContainer } from './components/Common/ToastContainer';
import { installGlobalAlertToast } from './utils/toast';
import { ShieldAlert, LayoutDashboard, Truck, BookOpen, MessageSquare, Menu, X } from 'lucide-react';

installGlobalAlertToast();

const ACTIVE_PAGE_KEY = 'omlv_active_page';
const INSPECT_VENDOR_KEY = 'omlv_inspecting_vendor';
const PRIMARY_ADMIN_KEY = 'omlv_primary_admin_user';
const SHOW_LANDING_KEY = 'omlv_show_landing';

const VALID_SPECIAL_ROUTES = new Set([
  'account-admin-suite',
  'payment-received',
  'credit-ledger',
  'vendor-payments',
  'toll-check',
  'freight-check',
  'tt-loading-bpcl',
  'tt-loading-kccl',
  'tt-loading-reliance',
  'driver-ledger'
]);

const isValidRoute = (pageId) => {
  if (!pageId || typeof pageId !== 'string') return false;
  return Boolean(PAGES_CONFIG[pageId] || VALID_SPECIAL_ROUTES.has(pageId));
};

const getHashPage = () => {
  try {
    const raw = (window.location.hash || '').replace(/^#\/?/, '').trim();
    return isValidRoute(raw) ? raw : null;
  } catch {
    return null;
  }
};

export function App() {
  const [currentUser, setCurrentUser] = useState(() => authService.getCurrentUser());
  const [primaryAdminUser, setPrimaryAdminUser] = useState(() => {
    try {
      const saved = localStorage.getItem(PRIMARY_ADMIN_KEY);
      if (saved) return JSON.parse(saved);
      const curr = authService.getCurrentUser();
      if (curr && (curr.role === 'Super Administrator' || curr.isSuperAdmin)) {
        return curr;
      }
      return null;
    } catch {
      return null;
    }
  });
  const [showLanding, setShowLanding] = useState(() => {
    try {
      const curr = authService.getCurrentUser();
      if (!curr) return true;
      if (sessionStorage.getItem(SHOW_LANDING_KEY) === '1') return true;
      return !sessionStorage.getItem(ACTIVE_PAGE_KEY) && !getHashPage();
    } catch {
      return true;
    }
  });
  const [inspectingVendorContext, setInspectingVendorContext] = useState(() => {
    try {
      const saved = localStorage.getItem(INSPECT_VENDOR_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [activePage, setActivePage] = useState(() => {
    try {
      localStorage.removeItem(ACTIVE_PAGE_KEY);
      const savedPage = sessionStorage.getItem(ACTIVE_PAGE_KEY);
      if (isValidRoute(savedPage)) return savedPage;
    } catch {
      // ignore storage errors
    }
    const hashPage = getHashPage();
    if (hashPage) return hashPage;
    const user = authService.getCurrentUser();
    return userService.getLandingPage(user);
  });
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 768);
  const [showMobileHome, setShowMobileHome] = useState(true);
  const [mobileStatsOpen, setMobileStatsOpen] = useState(false);

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const [isActivityHistoryOpen, setIsActivityHistoryOpen] = useState(false);
  const [isDueModalOpen, setIsDueModalOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [financialYear, setFinancialYear] = useState('2024-2025');
  const [isSeeding, setIsSeeding] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [vaultInitialTT, setVaultInitialTT] = useState('');

  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('omlv_theme') || 'light';
  });

  // Apply theme to root html element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('omlv_theme', theme);
  }, [theme]);

  // Persist activePage across browser refreshes in session & sync URL hash
  useEffect(() => {
    if (!activePage) return;
    try {
      sessionStorage.setItem(ACTIVE_PAGE_KEY, activePage);
    } catch {
      // ignore storage errors
    }
    const targetHash = `#${activePage}`;
    if (window.location.hash !== targetHash) {
      try {
        window.history.replaceState(null, '', targetHash);
      } catch {
        window.location.hash = targetHash;
      }
    }
  }, [activePage]);

  // Support browser back/forward navigation with URL hash
  useEffect(() => {
    const onHashChange = () => {
      const next = getHashPage();
      if (next && next !== activePage) {
        setActivePage(next);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [activePage]);

  // Persist vendor inspection context across browser refresh
  useEffect(() => {
    try {
      if (inspectingVendorContext) {
        localStorage.setItem(INSPECT_VENDOR_KEY, JSON.stringify(inspectingVendorContext));
      } else {
        localStorage.removeItem(INSPECT_VENDOR_KEY);
      }
    } catch {
      // ignore
    }
  }, [inspectingVendorContext]);

  // Refresh active user permissions from DB on startup so permission updates apply on reload
  useEffect(() => {
    const syncCurrentUserPermissions = async () => {
      if (!currentUser?.id) return;
      try {
        const fresh = await userService.getUser(currentUser.id, { silent: true });
        if (fresh) {
          const refreshedSession = {
            ...currentUser,
            name: fresh.name || currentUser.name,
            displayName: fresh.name || currentUser.displayName,
            role: fresh.role || currentUser.role,
            portalType: fresh.portalType ?? currentUser.portalType ?? null,
            pumpId: fresh.pumpId ?? currentUser.pumpId ?? null,
            companyName: fresh.companyName ?? currentUser.companyName ?? null,
            permissions: userService.normalizeUserPermissions(fresh.permissions, fresh.role || currentUser.role),
            isSuperAdmin: (fresh.role || currentUser.role) === 'Super Administrator'
          };
          localStorage.setItem('omlv_session_user', JSON.stringify(refreshedSession));
          setCurrentUser(refreshedSession);
        }
      } catch (err) {
        console.warn('[App] User permission sync note:', err);
      }
    };
    syncCurrentUserPermissions();
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist showLanding flag inside current browser session
  useEffect(() => {
    try {
      if (showLanding) {
        sessionStorage.setItem(SHOW_LANDING_KEY, '1');
      } else {
        sessionStorage.removeItem(SHOW_LANDING_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [showLanding]);

  // Persist primaryAdminUser when Super Admin is impersonating another user
  useEffect(() => {
    try {
      if (primaryAdminUser) {
        localStorage.setItem(PRIMARY_ADMIN_KEY, JSON.stringify(primaryAdminUser));
      } else {
        localStorage.removeItem(PRIMARY_ADMIN_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [primaryAdminUser]);

  // One-time global wipe of legacy/dummy records + ensure bootstrap admin exists
  useEffect(() => {
    let mounted = true;
    seedService
      .wipeAllWebsiteDataOnce()
      .then(async (res) => {
        if (!mounted) return;
        if (res?.wiped) {
          setCurrentUser(null);
          setPrimaryAdminUser(null);
          setInspectingVendorContext(null);
          setShowLanding(true);
          setIsLoginModalOpen(false);
          setRefreshKey((k) => k + 1);
          return;
        }
        const users = await userService.listUsers(true);
        if (!mounted || !currentUser || !Array.isArray(users)) return;
        const dbUser = users.find((u) =>
          (currentUser.id && u.id === currentUser.id) ||
          (currentUser.userId && u.userId && u.userId.toLowerCase() === currentUser.userId.toLowerCase())
        );
        if (dbUser && dbUser.menuPreference && !currentUser.menuPreference) {
          const synced = { ...currentUser, menuPreference: dbUser.menuPreference };
          localStorage.setItem('omlv_session_user', JSON.stringify(synced));
          setCurrentUser(synced);
        }
      })
      .catch((err) => console.warn('[App] Boot wipe/user init note:', err));

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleSelectPage = (pageId) => {
    setShowLanding(false);
    setActivePage(pageId);
    setIsMobileDrawerOpen(false);
    try {
      if (window.location.hash !== `#${pageId}`) {
        window.history.pushState(null, '', `#${pageId}`);
      }
    } catch {
      window.location.hash = `#${pageId}`;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoToLanding = () => {
    setIsMobileDrawerOpen(false);
    setShowLanding(true);
  };

  const handleSeedData = async () => {
    setIsSeeding(true);
    try {
      const summary = await loadingTracker.trackAction(
        'Seeding Master Data & Freight Rates...',
        () => seedService.seedAllInitialData()
      );
      alert(
        `Master Data Seeded Successfully!\n` +
        `• Companies Created: ${summary.companiesCreated}\n` +
        `• Sub-Companies Created: ${summary.subCompaniesCreated}\n` +
        `• Plants Created: ${summary.plantsCreated}\n` +
        `• Freight Rate Schedules: ${summary.ratesCreated}\n` +
        `• Skipped (Already existed): ${summary.skipped}`
      );
      setRefreshKey(k => k + 1);
    } catch (err) {
      alert(`Seeding failed: ${err.message}`);
    } finally {
      setIsSeeding(false);
    }
  };

  const handleLogout = async () => {
    if (window.confirm('Are you sure you want to sign out?')) {
      await authService.signOut();
      sessionStorage.removeItem(ACTIVE_PAGE_KEY);
      sessionStorage.removeItem(SHOW_LANDING_KEY);
      localStorage.removeItem(ACTIVE_PAGE_KEY);
      localStorage.removeItem(INSPECT_VENDOR_KEY);
      localStorage.removeItem(PRIMARY_ADMIN_KEY);
      try {
        window.history.replaceState(null, '', '#');
      } catch {
        // ignore
      }
      setCurrentUser(null);
      setPrimaryAdminUser(null);
      setInspectingVendorContext(null);
      setShowLanding(true);
      setIsLoginModalOpen(false);
    }
  };

  const handleLoginSuccess = (user) => {
    const isAdmin = user?.role === 'Super Administrator' || user?.isSuperAdmin;
    setCurrentUser(user);
    setPrimaryAdminUser(isAdmin ? user : null);
    setIsLoginModalOpen(false);
    setInspectingVendorContext(null);
    setShowLanding(false);
    const landing = userService.getLandingPage(user);
    setActivePage(landing);
  };

  const handleEnterOwnDashboard = () => {
    const owner = primaryAdminUser || currentUser;
    if (!owner) return;
    if (primaryAdminUser && currentUser?.id !== primaryAdminUser.id) {
      localStorage.setItem('omlv_session_user', JSON.stringify(primaryAdminUser));
      setCurrentUser(primaryAdminUser);
    }
    setInspectingVendorContext(null);
    setShowLanding(false);
    const landing = userService.getLandingPage(owner);
    setActivePage(landing);
  };

  const handleSwitchUserDashboard = (targetUser) => {
    if (!targetUser) return;
    const isOriginAdmin = Boolean(
      (primaryAdminUser && (primaryAdminUser.role === 'Super Administrator' || primaryAdminUser.isSuperAdmin)) ||
        (currentUser && (currentUser.role === 'Super Administrator' || currentUser.isSuperAdmin))
    );
    if (!isOriginAdmin) return;

    if (!primaryAdminUser && currentUser) {
      setPrimaryAdminUser(currentUser);
    }

    const sessionUser = {
      uid: targetUser.id,
      id: targetUser.id,
      userId: targetUser.userId,
      name: targetUser.name || targetUser.userId,
      displayName: targetUser.name || targetUser.userId,
      role: targetUser.role || 'Staff',
      portalType: targetUser.portalType || null,
      pumpId: targetUser.pumpId || null,
      companyName: targetUser.companyName || null,
      permissions: userService.normalizeUserPermissions(targetUser.permissions, targetUser.role),
      menuPreference: targetUser.menuPreference || null,
      lastLogin: targetUser.lastLogin || 'Switched by Admin',
      isSuperAdmin: targetUser.role === 'Super Administrator'
    };

    localStorage.setItem('omlv_session_user', JSON.stringify(sessionUser));
    setCurrentUser(sessionUser);
    setInspectingVendorContext(null);
    setShowLanding(false);
    const landing = userService.getLandingPage(sessionUser);
    setActivePage(landing);
  };

  const isSuperAdmin = currentUser?.role === 'Super Administrator' || currentUser?.isSuperAdmin;
  const isChatPage = activePage === 'daily-maintenance-chat';
  const [isChatFullScreen, setIsChatFullScreen] = useState(false);
  const hideChromeForChat = isChatPage && isChatFullScreen;

  const isDailyMaintPortalRoute =
    activePage === 'daily-maintenance-dashboard' || activePage === 'daily-maintenance-index';

  const canAccessActivePage = activePage === 'menu-adjustment'
    ? Boolean(currentUser)
    : isDailyMaintPortalRoute
    ? currentUser?.role === 'Daily Maintenance Admin'
    : (isSuperAdmin || userService.hasPermission(currentUser, activePage, 'read'));

  const currentPageConfig = PAGES_CONFIG[activePage] || {
    title: 'Page Not Found',
    subtitle: 'Selected screen is not available',
    category: 'System',
    columns: ['ID', 'Details'],
    data: []
  };

  const [legalRoute, setLegalRoute] = useState(() => {
    if (typeof window === 'undefined') return null;
    const p = window.location.pathname.toLowerCase();
    const h = window.location.hash.toLowerCase();
    if (p === '/privacy-policy' || h === '#/privacy-policy') return 'privacy';
    if (p === '/terms-of-service' || h === '#/terms-of-service') return 'terms';
    return null;
  });

  const navigateLegal = (type) => {
    if (!type) {
      setLegalRoute(null);
      if (typeof window !== 'undefined') {
        window.history.pushState({}, '', '/');
      }
      return;
    }
    setLegalRoute(type);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', type === 'privacy' ? '/privacy-policy' : '/terms-of-service');
    }
  };

  if (legalRoute) {
    return (
      <LegalPageView
        type={legalRoute}
        theme={theme}
        onToggleTheme={toggleTheme}
        onBackHome={() => navigateLegal(null)}
        onNavigateLegal={navigateLegal}
      />
    );
  }

  if (!currentUser || showLanding) {
    return (
      <>
        <LandingPageView
          currentUser={currentUser}
          primaryAdminUser={primaryAdminUser}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLoginSuccess={handleLoginSuccess}
          onEnterOwnDashboard={handleEnterOwnDashboard}
          onSwitchUserDashboard={handleSwitchUserDashboard}
          onLogout={handleLogout}
          onNavigateLegal={navigateLegal}
        />

        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
          onLoginSuccess={handleLoginSuccess}
        />

        <GlobalLoader />
        <ToastContainer />
      </>
    );
  }

  if (isMobileViewport && showMobileHome) {
    return (
      <>
        <MobileAppHome
          currentUser={currentUser}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
          onOpenApp={(pageId) => {
            handleSelectPage(pageId);
            setShowMobileHome(false);
          }}
        />
        <GlobalLoader />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className={styles.appLayout}>
      {/* Mobile Drawer Backdrop Overlay */}
      {isMobileDrawerOpen && (
        <div
          className={styles.drawerBackdrop}
          onClick={() => setIsMobileDrawerOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      {!hideChromeForChat && (
        <Sidebar
          activePage={activePage}
          onSelectPage={handleSelectPage}
          onGoToLanding={handleGoToLanding}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
          currentUser={currentUser}
          isMobileOpen={isMobileDrawerOpen}
          onCloseMobile={() => setIsMobileDrawerOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <div className={styles.mainContent}>
        {isMobileViewport ? (
          <div className={mobileStyles.mobileAppTopBar}>
            <button
              type="button"
              className={mobileStyles.backBtn}
              onClick={() => {
                setMobileStatsOpen(false);
                setShowMobileHome(true);
              }}
            >
              <span>&larr; Apps</span>
            </button>
            <div className={mobileStyles.mobilePageTitle}>{currentPageConfig.title}</div>
            <button
              type="button"
              className={mobileStyles.iconBtn}
              style={mobileStatsOpen ? { borderColor: 'var(--primary)', color: 'var(--primary)', background: 'var(--primary-light)' } : undefined}
              onClick={() => setMobileStatsOpen((v) => !v)}
              title="Toggle Page Summary Stats"
            >
              📊
            </button>
            <button type="button" className={mobileStyles.iconBtn} onClick={toggleTheme} title="Toggle Theme">
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
          </div>
        ) : !hideChromeForChat && (
          <Topbar
            category={currentPageConfig.category}
            title={currentPageConfig.title}
            activePage={activePage}
            onNavigate={handleSelectPage}
            theme={theme}
            onToggleTheme={toggleTheme}
            financialYear={financialYear}
            onChangeFinancialYear={setFinancialYear}
            onOpenDueModal={() => setIsDueModalOpen(true)}
            currentUser={currentUser}
            onLogout={handleLogout}
            onToggleMobileMenu={() => setIsMobileDrawerOpen(prev => !prev)}
            onOpenActivityHistory={() => setIsActivityHistoryOpen(true)}
            hideMobileSubBar={isChatPage}
          />
        )}

        <ActivityHistoryDrawer
          isOpen={isActivityHistoryOpen}
          onClose={() => setIsActivityHistoryOpen(false)}
        />

        <main
          key={refreshKey}
          data-mobile-stats={mobileStatsOpen ? 'open' : 'closed'}
          className={`${styles.pageContent} ${isChatPage ? styles.pageContentChat : ''}`}
        >
          {!canAccessActivePage ? (
            <div
              style={{
                textAlign: 'center',
                padding: '60px 20px',
                background: 'var(--bg-surface, #ffffff)',
                borderRadius: 'var(--radius-lg, 12px)',
                border: '1px solid var(--border-color, #e2e8f0)',
                maxWidth: '520px',
                margin: '50px auto',
                boxShadow: 'var(--shadow-sm)'
              }}
            >
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  background: 'var(--warning-light, #fef3c7)',
                  color: 'var(--warning, #d97706)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px'
                }}
              >
                <ShieldAlert size={32} />
              </div>
              <h2 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '8px', color: 'var(--text-primary)' }}>
                Access Restricted
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '13.5px', marginBottom: '24px', lineHeight: 1.5 }}>
                Your assigned role <strong>({currentUser?.role || 'Staff'})</strong> does not have permission to access <strong>{currentPageConfig.title}</strong>.
              </p>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => handleSelectPage(userService.getLandingPage(currentUser))}
                style={{
                  padding: '10px 24px',
                  background: 'var(--primary, #0284c7)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: '600',
                  fontSize: '13px',
                  cursor: 'pointer'
                }}
              >
                Return to Home Screen
              </button>
            </div>
          ) : activePage === 'dashboard' ? (
            <DashboardView
              onNavigate={handleSelectPage}
              onOpenDueModal={() => setIsDueModalOpen(true)}
            />
          ) : activePage === 'staff-dashboard' ? (
            <StaffDashboardView
              onNavigate={handleSelectPage}
            />
          ) : activePage === 'fleet-supervisor-hub' ? (
            <FleetSupervisorHubView
              currentUser={currentUser}
              onNavigateToMaster={(page) => handleSelectPage(page || 'tt-master')}
              onInspectVendor={(type, vendorId) => {
                setInspectingVendorContext({ id: vendorId });
                if (type === 'garage') setActivePage('garage-dashboard');
                else if (type === 'spare') setActivePage('spare-dashboard');
              }}
            />
          ) : activePage === 'tt-loading-suite' || activePage === 'tt-loading-index' || activePage === 'tt-loading-bpcl' ? (
            <TTLoadingSuiteView
              pageId={activePage}
              initialCompany="BPCL"
              initialTab="loading"
              onNavigateToDashboard={() => handleSelectPage('dashboard')}
            />
          ) : activePage === 'tt-loading-kccl' ? (
            <TTLoadingSuiteView
              initialCompany="KCCL"
              initialTab="loading"
              onNavigateToDashboard={() => handleSelectPage('dashboard')}
            />
          ) : activePage === 'reliance-tt-loading' || activePage === 'tt-loading-reliance' ? (
            <TTLoadingSuiteView
              pageId="reliance-tt-loading"
              initialCompany="RELIANCE"
              initialTab="loading"
              onNavigateToDashboard={() => handleSelectPage('dashboard')}
            />
          ) : activePage === 'hsd-balance-master' ? (
            <BalanceMasterView currentUser={currentUser} />
          ) : activePage === 'allot-hsd' ? (
            <AllotExtraHsdView currentUser={currentUser} />
          ) : activePage === 'otp-card-master' ? (
            <CardMasterView currentUser={currentUser} />
          ) : activePage === 'otp-fuel' ? (
            <OtpFuelView currentUser={currentUser} />
          ) : activePage === 'tt-document-index' || activePage === 'tt-document-create' ? (
            <TTDocumentsView
              currentUser={currentUser}
              initialTab="list"
              onOpenVaultForTT={(ttNo) => {
                setVaultInitialTT(ttNo || '');
                handleSelectPage('tt-vault');
              }}
            />
          ) : activePage === 'tt-document-warnings' ? (
            <TTDocumentsView
              currentUser={currentUser}
              initialTab="warnings"
              onOpenVaultForTT={(ttNo) => {
                setVaultInitialTT(ttNo || '');
                handleSelectPage('tt-vault');
              }}
            />
          ) : activePage === 'tt-vault' ? (
            <TTVaultView
              currentUser={currentUser}
              initialTT={vaultInitialTT}
            />
          ) : activePage === 'tt-loading-report' ? (
            <TTLoadingSuiteView
              initialCompany="ALL"
              initialTab="shortage"
              onNavigateToDashboard={() => handleSelectPage('dashboard')}
            />
          ) : activePage === 'toll-check' ? (
            <TTLoadingSuiteView
              initialCompany="ALL"
              initialTab="toll"
              onNavigateToDashboard={() => handleSelectPage('dashboard')}
            />
          ) : activePage === 'freight-check' ? (
            <TTLoadingSuiteView
              initialCompany="ALL"
              initialTab="freight"
              onNavigateToDashboard={() => handleSelectPage('dashboard')}
            />
          ) : activePage === 'driver-expense-suite' || activePage === 'driver-expense-index' || activePage === 'driver-ledger' ? (
            <DriverExpenseSuiteView
              initialTab={activePage === 'driver-ledger' ? 'driver-ledger' : 'transactions'}
            />
          ) : activePage === 'daily-maintenance-dashboard' || activePage === 'daily-maintenance-index' ? (
            <DailyMaintenanceDashboardView
              currentUser={currentUser}
              onSwitchUser={handleLogout}
            />
          ) : activePage === 'daily-maintenance-chat' ? (
            <DailyMaintenanceChatView
              currentUser={currentUser}
              isFullScreen={isChatFullScreen}
              onToggleFullScreen={() => setIsChatFullScreen((prev) => !prev)}
            />
          ) : activePage === 'software-whatsapp-chat' ? (
            <SoftwareWhatsAppChatView />
          ) : activePage === 'maintenance-suite' ? (
            <MaintenanceSuiteView
              currentUser={currentUser}
              initialTab="workflow"
            />
          ) : activePage === 'monthly-report' ? (
            <MonthlyReportView
              currentUser={currentUser}
              onNavigate={handleSelectPage}
            />
          ) : activePage === 'bank-reconciliation' ? (
            <BankReconciliationView />
          ) : activePage === 'bank-flow-diagram' ? (
            <BankFlowDiagramView />
          ) : activePage === 'icon-dashboard' ? (
            <IconDashboardView onNavigate={handleSelectPage} />
          ) : activePage === 'software-flow-map' ? (
            <SoftwareFlowMapView onNavigate={handleSelectPage} />
          ) : activePage === 'whatsapp-api-master' ? (
            <WhatsAppApiMasterView />
          ) : activePage === 'minaki-agro' ? (
            <MinakiAgroView />
          ) : activePage === 'account-admin-suite' || activePage === 'payment-received' || activePage === 'credit-ledger' || activePage === 'vendor-payments' || activePage === 'petrol-pump-management' || activePage === 'emi-payment-index' ? (
            <AccountAdminSuiteView
              pageId={activePage}
              initialTab={
                activePage === 'emi-payment-index'
                  ? 'emi-management'
                  : activePage === 'payment-received'
                  ? 'payment-received'
                  : activePage === 'petrol-pump-management'
                  ? 'petrol-pump'
                  : activePage === 'credit-ledger'
                  ? 'credit-ledger'
                  : activePage === 'vendor-payments'
                  ? 'petrol-pump'
                  : 'payment-received'
              }
            />
          ) : activePage === 'garage-dashboard' ? (
            <GarageDashboardView
              currentUser={currentUser}
              garageContext={inspectingVendorContext}
              onBackToAdmin={() => {
                setInspectingVendorContext(null);
                setActivePage(currentUser?.role === 'Vendor Manager' ? 'vendor-management' : 'garage-users');
              }}
            />
          ) : activePage === 'garage-profile' ? (
            <PortalProfileView
              portalType="garage"
              currentUser={currentUser}
              vendorContext={inspectingVendorContext}
              onBackToAdmin={() => {
                setInspectingVendorContext(null);
                setActivePage(currentUser?.role === 'Vendor Manager' ? 'vendor-management' : 'garage-users');
              }}
              onNavigateToDashboard={() => setActivePage('garage-dashboard')}
            />
          ) : activePage === 'spare-dashboard' ? (
            <SpareDashboardView
              currentUser={currentUser}
              spareContext={inspectingVendorContext}
              onBackToAdmin={() => {
                setInspectingVendorContext(null);
                setActivePage(currentUser?.role === 'Vendor Manager' ? 'vendor-management' : 'spare-users');
              }}
            />
          ) : activePage === 'spare-profile' ? (
            <PortalProfileView
              portalType="spare"
              currentUser={currentUser}
              vendorContext={inspectingVendorContext}
              onBackToAdmin={() => {
                setInspectingVendorContext(null);
                setActivePage(currentUser?.role === 'Vendor Manager' ? 'vendor-management' : 'spare-users');
              }}
              onNavigateToDashboard={() => setActivePage('spare-dashboard')}
            />
          ) : activePage === 'vendor-management' ? (
            <VendorManagementView
              currentUser={currentUser}
              onViewVendorPortal={(type, vendor) => {
                setInspectingVendorContext(vendor);
                if (type === 'garage') setActivePage('garage-dashboard');
                else if (type === 'spare') setActivePage('spare-dashboard');
                else if (type === 'pump') setActivePage('pump-dashboard');
              }}
              onNavigateToUsers={(targetPage) => setActivePage(targetPage)}
            />
          ) : activePage === 'garage-users' ? (
            <GarageManagementView
              onViewGarageDashboard={(garage) => {
                setInspectingVendorContext(garage);
                setActivePage('garage-dashboard');
              }}
              onViewGarageProfile={(garage) => {
                setInspectingVendorContext(garage);
                setActivePage('garage-profile');
              }}
            />
          ) : activePage === 'spare-users' ? (
            <SpareManagementView
              onViewSpareDashboard={(vendor) => {
                setInspectingVendorContext(vendor);
                setActivePage('spare-dashboard');
              }}
              onViewSpareProfile={(vendor) => {
                setInspectingVendorContext(vendor);
                setActivePage('spare-profile');
              }}
            />
          ) : activePage === 'pump-dashboard' ? (
            <PumpDashboardView
              currentUser={currentUser}
              pumpContext={inspectingVendorContext}
              onBackToAdmin={() => {
                setInspectingVendorContext(null);
                setActivePage(currentUser?.role === 'Vendor Manager' ? 'vendor-management' : 'pump-users');
              }}
            />
          ) : activePage === 'pump-users' ? (
            <PumpManagementView
              onViewPumpDashboard={(pump) => {
                setInspectingVendorContext(pump);
                setActivePage('pump-dashboard');
              }}
            />
          ) : activePage === 'mobil-oil-hub' ? (
            <MobilOilHubView
              onNavigateToDashboard={() => handleSelectPage('dashboard')}
            />
          ) : activePage === 'tyre-master' ? (
            <TyreMasterView />
          ) : activePage === 'tyre-management' ? (
            <TyreManagementView onNavigateToTyreMaster={() => handleSelectPage('tyre-master')} />
          ) : activePage === 'battery-management' ? (
            <BatteryManagementView />
          ) : activePage === 'vehicle-khata' ? (
            <VehicleKhataView />
          ) : activePage === 'central-passing' ? (
            <CentralPassingHubView />
          ) : activePage === 'menu-adjustment' ? (
            <MenuAdjustmentView
              currentUser={currentUser}
              onUserUpdated={setCurrentUser}
            />
          ) : (
            <GenericPageView
              key={`${activePage}_${refreshKey}`}
              pageId={activePage}
              config={currentPageConfig}
              currentUser={currentUser}
              onUserUpdated={setCurrentUser}
            />
          )}
        </main>

        {/* Footer (hidden on full-bleed chat canvas) */}
        {!isChatPage && (
          <footer className={styles.footer}>
            <div className={styles.footerLeft}>
              Copyright &copy; {new Date().getFullYear()} OMM MAA LOGIVENTURES PVT LTD. All rights reserved.
            </div>
            <div className={styles.footerRight}>
              Powered By: Westmere
            </div>
          </footer>
        )}
      </div>

      {/* Native Android Mobile Bottom Navigation Bar (disabled in Mobile App Launcher mode) */}
      {!isChatPage && !isMobileViewport && (
        <nav className={styles.bottomNav} aria-label="Mobile Navigation">
          {!['Garage', 'Spare', 'Petrol Pump'].includes(currentUser?.role) && (
            <button
              type="button"
              className={`${styles.bottomNavItem} ${activePage === 'daily-maintenance-chat' ? styles.bottomNavActive : ''}`}
              onClick={() => handleSelectPage('daily-maintenance-chat')}
              aria-label="Maint Chat"
            >
              <MessageSquare size={20} />
              <span>Chat</span>
            </button>
          )}

          {currentUser?.role === 'Daily Maintenance Admin' ? (
            <button
              type="button"
              className={`${styles.bottomNavItem} ${activePage === 'daily-maintenance-dashboard' ? styles.bottomNavActive : ''}`}
              onClick={() => handleSelectPage('daily-maintenance-dashboard')}
              aria-label="Daily Maintenance"
            >
              <LayoutDashboard size={20} />
              <span>Daily Maint</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                className={`${styles.bottomNavItem} ${activePage === 'dashboard' ? styles.bottomNavActive : ''}`}
                onClick={() => handleSelectPage('dashboard')}
                aria-label="Dashboard"
              >
                <LayoutDashboard size={20} />
                <span>Dashboard</span>
              </button>

              <button
                type="button"
                className={`${styles.bottomNavItem} ${activePage === 'tt-loading-suite' ? styles.bottomNavActive : ''}`}
                onClick={() => handleSelectPage('tt-loading-suite')}
                aria-label="TT Loading"
              >
                <Truck size={20} />
                <span>Loading</span>
              </button>

              <button
                type="button"
                className={`${styles.bottomNavItem} ${activePage === 'vehicle-khata' ? styles.bottomNavActive : ''}`}
                onClick={() => handleSelectPage('vehicle-khata')}
                aria-label="Vehicle Khata"
              >
                <BookOpen size={20} />
                <span>Khata</span>
              </button>
            </>
          )}

          <button
            type="button"
            className={`${styles.bottomNavItem} ${isMobileDrawerOpen ? styles.bottomNavActive : ''}`}
            onClick={() => setIsMobileDrawerOpen(prev => !prev)}
            aria-label="Menu"
          >
            {isMobileDrawerOpen ? <X size={20} /> : <Menu size={20} />}
            <span>Menu</span>
          </button>
        </nav>
      )}

      {/* Expiry Due Reports Modal */}
      <DueReportsModal
        isOpen={isDueModalOpen}
        onClose={() => setIsDueModalOpen(false)}
        onNavigateToWarnings={() => handleSelectPage('tt-document-warnings')}
      />

      {/* Login Portal Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* Global Activity & Database Action Loader */}
      <GlobalLoader />

      {/* Global Non-Blocking Toast Notifications */}
      <ToastContainer />
    </div>
  );
}

export default App;
