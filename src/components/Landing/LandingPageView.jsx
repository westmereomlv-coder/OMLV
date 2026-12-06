import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  ChevronRight,
  Eye,
  EyeOff,
  Fuel,
  Layers,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  Truck,
  User,
  Users
} from 'lucide-react';
import { authService } from '../../services/authService';
import { userService } from '../../services/userService';
import tankerHeroImg from '../../assets/tanker-hero.jpg';
import styles from './LandingPageView.module.css';

const FEATURE_PILLS = [
  { icon: Truck, title: 'Fleet Operations', featured: true },
  { icon: Layers, title: 'Freight & Dispatch', featured: false },
  { icon: Fuel, title: 'Fuel & Tyre Management', featured: false },
  { icon: BarChart3, title: 'Finance & Reports', featured: false }
];

const MlvSlantLogo = () => (
  <span className={styles.mlvLogo}>
    <svg
      width="24"
      height="18"
      viewBox="0 0 24 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M5.5 17H1L7.5 1H12L5.5 17Z" fill="#2563EB" />
      <path d="M14.5 17H10L16.5 1H21L14.5 17Z" fill="#1D4ED8" />
    </svg>
    <span className={styles.mlvWordmark}>OMLV</span>
  </span>
);

export const LandingPageView = ({
  currentUser,
  primaryAdminUser,
  theme,
  onToggleTheme,
  onLoginSuccess,
  onEnterOwnDashboard,
  onSwitchUserDashboard,
  onLogout,
  onNavigateLegal
}) => {
  const effectiveOriginUser = primaryAdminUser || currentUser;
  const isSuperAdminOrigin = Boolean(
    effectiveOriginUser &&
      (effectiveOriginUser.role === 'Super Administrator' || effectiveOriginUser.isSuperAdmin)
  );

  const [portalUsers, setPortalUsers] = useState([]);
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let isMounted = true;
    if (!currentUser || !isSuperAdminOrigin) {
      return undefined;
    }

    const loadUsers = async () => {
      try {
        const list = (await userService.listUsers(false)) || [];
        if (isMounted) {
          const originId = effectiveOriginUser?.id;
          const originUserId = String(effectiveOriginUser?.userId || '').toLowerCase();
          const others = list.filter((u) => {
            if (originId && u.id === originId) return false;
            if (originUserId && String(u.userId || '').toLowerCase() === originUserId) return false;
            return true;
          });
          setPortalUsers(others);
        }
      } catch (err) {
        console.warn('[LandingPageView] Failed to load portal users:', err);
      }
    };

    loadUsers();
    return () => {
      isMounted = false;
    };
  }, [currentUser, isSuperAdminOrigin, effectiveOriginUser?.id, effectiveOriginUser?.userId]);

  const handleSubmitLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setAuthLoading(true);
    try {
      const res = await authService.signIn(userId, password);
      if (res?.success && res.user && onLoginSuccess) {
        onLoginSuccess(res.user);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Invalid User ID or Password.');
    } finally {
      setAuthLoading(false);
    }
  };

  const ownerDisplay = primaryAdminUser || currentUser;

  return (
    <div className={styles.pageShell} data-theme={theme}>
      <div className={styles.bgCanvas}>
        <img
          src={tankerHeroImg}
          alt="Petroleum tanker fleet depot"
          className={styles.bgImage}
        />
        <div className={styles.bgAtmosphere} />
      </div>

      <header className={styles.topBar}>
        <div className={styles.brandCluster}>
          <MlvSlantLogo />
          <span className={styles.brandDivider} />
          <span className={styles.brandSubtitle}>Petroleum &amp; Tanker Operations Suite</span>
        </div>

        <div className={styles.topActions}>
          <button
            type="button"
            className={styles.themeBtn}
            onClick={onToggleTheme}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          <button
            type="button"
            className={styles.portalPill}
            onClick={currentUser ? onEnterOwnDashboard : undefined}
          >
            <Layers size={15} className={styles.portalPillIcon} />
            <span>Management Portal</span>
          </button>
        </div>
      </header>

      <main className={styles.mainStage}>
        <div className={styles.heroGrid}>
          <section className={styles.leftHero}>
            <div className={styles.eyebrowRow}>
              <span className={styles.eyebrowBar} />
              <span className={styles.eyebrowText}>Enterprise Operations Platform</span>
            </div>

            <h1 className={styles.heroTitle}>
              Fleet, Freight &amp; Financial{' '}
              <span className={styles.heroAccent}>Command Center</span>
            </h1>

            <p className={styles.heroDesc}>
              A unified management portal to operate fleet, freight, fuel, compliance and financial
              workflows — seamlessly and securely.
            </p>

            <div className={styles.featureRow}>
              {FEATURE_PILLS.map((item) => {
                const IconComp = item.icon;
                return (
                  <div
                    key={item.title}
                    className={`${styles.featureCard} ${
                      item.featured ? styles.featureCardAccent : ''
                    }`}
                  >
                    <div className={styles.featureCardTop}>
                      <div className={styles.featureIconBox}>
                        <IconComp size={17} />
                      </div>
                    </div>
                    <div className={styles.featureCardBottom}>
                      <span className={styles.featureCardTitle}>{item.title}</span>
                      <ChevronRight size={14} className={styles.featureChevron} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className={styles.rightColumn}>
            <div className={styles.authCard}>
              <div className={styles.cornerAccent} aria-hidden="true" />

              <div className={styles.cardBrandHeader}>
                <MlvSlantLogo />
                <span className={styles.cardPortalLabel}>Management Portal</span>
              </div>

              {!currentUser ? (
                <>
                  <div className={styles.cardTitleWrap}>
                    <h2 className={styles.cardTitle}>Sign In</h2>
                    <p className={styles.cardSubtitle}>Access your OMLV operations suite</p>
                  </div>

                  <form className={styles.authForm} onSubmit={handleSubmitLogin}>
                    {errorMsg && (
                      <div className={styles.errorBanner}>
                        <AlertCircle size={15} />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="mlv-user-id">
                        User ID
                      </label>
                      <div className={styles.inputShell}>
                        <User size={16} className={styles.inputIcon} />
                        <input
                          id="mlv-user-id"
                          type="text"
                          className={styles.textInput}
                          placeholder="Enter User ID"
                          value={userId}
                          onChange={(e) => setUserId(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel} htmlFor="mlv-password">
                        Password
                      </label>
                      <div className={styles.inputShell}>
                        <Lock size={16} className={styles.inputIcon} />
                        <input
                          id="mlv-password"
                          type={showPassword ? 'text' : 'password'}
                          className={styles.textInput}
                          placeholder="Enter Password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          className={styles.eyeToggle}
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <button type="submit" className={styles.primaryBtn} disabled={authLoading}>
                      <LogIn size={16} />
                      <span>{authLoading ? 'Signing in...' : 'Sign in to System'}</span>
                    </button>
                  </form>

                  <div className={styles.securityFooter}>
                    <div className={styles.securityIcon}>
                      <ShieldCheck size={16} />
                    </div>
                    <div className={styles.securityText}>
                      <div className={styles.securityTitle}>Secure Enterprise Access</div>
                      <div className={styles.securityDesc}>
                        Role-based, encrypted and audit-ready.
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className={styles.sessionProfile}>
                    <div className={styles.sessionAvatar}>
                      <ShieldCheck size={20} />
                    </div>
                    <div className={styles.sessionMeta}>
                      <h2 className={styles.sessionName}>
                        {ownerDisplay?.name || ownerDisplay?.userId}
                      </h2>
                      <span className={styles.roleChip}>{ownerDisplay?.role}</span>
                    </div>
                  </div>

                  <div className={styles.sessionActions}>
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      onClick={onEnterOwnDashboard}
                    >
                      <LayoutDashboard size={16} />
                      <span>Go to Dashboard</span>
                    </button>
                    <button type="button" className={styles.logoutBtn} onClick={onLogout}>
                      <LogOut size={15} />
                      <span>Log Out</span>
                    </button>
                  </div>

                  {isSuperAdminOrigin && portalUsers.length > 0 && (
                    <div className={styles.switcherBox}>
                      <div className={styles.switcherHeader}>
                        <span className={styles.switcherTitle}>
                          <Users size={13} />
                          <span>Switch User Dashboard</span>
                        </span>
                        <span className={styles.switcherCount}>{portalUsers.length}</span>
                      </div>

                      <div className={styles.userList}>
                        {portalUsers.map((u) => {
                          const initials = String(u.name || u.userId || 'U')
                            .trim()
                            .charAt(0)
                            .toUpperCase();
                          const isActiveTarget = currentUser.id === u.id;

                          return (
                            <button
                              key={u.id}
                              type="button"
                              className={`${styles.userCard} ${
                                isActiveTarget ? styles.userCardActive : ''
                              }`}
                              onClick={() => onSwitchUserDashboard(u)}
                            >
                              <div className={styles.userCardLeft}>
                                <div className={styles.userAvatar}>{initials}</div>
                                <div className={styles.userMeta}>
                                  <span className={styles.userName}>{u.name || u.userId}</span>
                                  <span className={styles.userRoleTag}>{u.role || 'Staff'}</span>
                                </div>
                              </div>
                              <ArrowRight size={15} className={styles.userArrow} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      </main>

      <footer className={styles.landingFooter}>
        <span>&copy; {new Date().getFullYear()} OMM MAA LOGIVENTURES PVT. LTD. (OMLV)</span>
        {onNavigateLegal && (
          <div className={styles.landingFooterLinks}>
            <a
              href="/privacy-policy"
              className={styles.landingFooterLink}
              onClick={(e) => {
                e.preventDefault();
                onNavigateLegal('privacy');
              }}
            >
              Privacy Policy
            </a>
            <span>&bull;</span>
            <a
              href="/terms-of-service"
              className={styles.landingFooterLink}
              onClick={(e) => {
                e.preventDefault();
                onNavigateLegal('terms');
              }}
            >
              Terms of Service
            </a>
          </div>
        )}
      </footer>
    </div>
  );
};
