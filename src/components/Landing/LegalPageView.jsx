import React from 'react';
import { ArrowLeft, FileText, Moon, ShieldCheck, Sun } from 'lucide-react';
import styles from './LegalPageView.module.css';

export const LegalPageView = ({ type = 'privacy', theme, onToggleTheme, onBackHome, onNavigateLegal }) => {
  const isPrivacy = type === 'privacy';

  return (
    <div className={styles.legalShell} data-theme={theme}>
      <header className={styles.topBar}>
        <div className={styles.brandCluster} onClick={onBackHome} style={{ cursor: 'pointer' }}>
          <svg width="24" height="18" viewBox="0 0 24 18" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M5.5 17H1L7.5 1H12L5.5 17Z" fill="#2563EB" />
            <path d="M14.5 17H10L16.5 1H21L14.5 17Z" fill="#1D4ED8" />
          </svg>
          <span className={styles.brandWordmark}>OMLV</span>
        </div>

        <div className={styles.topActions}>
          <button type="button" className={styles.backBtn} onClick={onBackHome}>
            <ArrowLeft size={15} />
            <span>Back to Home</span>
          </button>
          <button
            type="button"
            className={styles.themeBtn}
            onClick={onToggleTheme}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </header>

      <main className={styles.contentWrap}>
        <article className={styles.docCard}>
          <div className={styles.docHeader}>
            <div className={styles.docIcon}>
              {isPrivacy ? <ShieldCheck size={22} /> : <FileText size={22} />}
            </div>
            <div>
              <span className={styles.docBadge}>OMM MAA LOGIVENTURES PVT. LTD. (OMLV)</span>
              <h1 className={styles.docTitle}>{isPrivacy ? 'Privacy Policy' : 'Terms of Service'}</h1>
              <p className={styles.docUpdated}>Effective Date: December 2026 &bull; Website: https://omlv.in</p>
            </div>
          </div>

          {isPrivacy ? (
            <div className={styles.docBody}>
              <section>
                <h2>1. Overview</h2>
                <p>
                  OMM MAA LOGIVENTURES PVT. LTD. (&ldquo;OMLV&rdquo;, &ldquo;we&rdquo;, &ldquo;our&rdquo;) operates the
                  OMLV Fleet, Freight &amp; Financial Operations Management Platform at <strong>https://omlv.in</strong>.
                  This Privacy Policy explains how we collect, use, store, and protect information when authorized users,
                  drivers, vendors, and clients interact with our platform and our official WhatsApp Business API notifications.
                </p>
              </section>

              <section>
                <h2>2. Information We Collect</h2>
                <ul>
                  <li><strong>Account &amp; Identity Data:</strong> Name, User ID, role, mobile number, and email address for authorized staff, drivers, vendors, and administrators.</li>
                  <li><strong>Fleet &amp; Operational Data:</strong> Tanker Truck (TT) numbers, trip dispatch logs, loading/unloading details, RTKM, fuel/HSD records, tyre/battery lifecycle, and maintenance logs.</li>
                  <li><strong>WhatsApp Business Communication Data:</strong> Phone numbers and message delivery statuses used solely to send operational alerts, trip updates, approval notifications, and maintenance reminders via the Meta WhatsApp Cloud API.</li>
                </ul>
              </section>

              <section>
                <h2>3. How We Use Information</h2>
                <ul>
                  <li>To operate fleet dispatch, freight billing, fuel reconciliation, and ledger approvals.</li>
                  <li>To send automated transactional WhatsApp notifications (e.g., TT loading alerts, passing approvals, EMI/payment reminders) to registered staff and partners.</li>
                  <li>To maintain audit trails, security, and regulatory compliance.</li>
                </ul>
                <p>We do <strong>not</strong> sell, rent, or trade personal data or phone numbers to third parties for marketing.</p>
              </section>

              <section>
                <h2>4. Data Security &amp; Retention</h2>
                <p>
                  All data is transmitted over HTTPS/TLS and stored securely in Google Cloud Firestore with role-based access
                  controls. Operational records are retained only as long as required for business operations and statutory accounting compliance.
                </p>
              </section>

              <section>
                <h2>5. User Rights, Opt-Out &amp; Data Deletion</h2>
                <p>
                  Recipients of WhatsApp notifications may opt out at any time by replying <strong>STOP</strong> or contacting
                  our administrator. To request access, correction, or deletion of your personal data, contact us at:
                </p>
                <p><strong>Email:</strong> admin@omlv.in &bull; <strong>Portal:</strong> https://omlv.in</p>
              </section>
            </div>
          ) : (
            <div className={styles.docBody}>
              <section>
                <h2>1. Acceptance of Terms</h2>
                <p>
                  By accessing or using the OMLV Fleet, Freight &amp; Financial Operations Management System
                  (<strong>https://omlv.in</strong>), operated by OMM MAA LOGIVENTURES PVT. LTD., you agree to be bound
                  by these Terms of Service.
                </p>
              </section>

              <section>
                <h2>2. Authorized Enterprise Use</h2>
                <p>
                  Access to this portal is restricted to authorized employees, fleet managers, vendors, and business partners
                  of OMLV. You are responsible for safeguarding your User ID and password and for all activities performed
                  under your account.
                </p>
              </section>

              <section>
                <h2>3. WhatsApp Business Notifications</h2>
                <p>
                  By registering your mobile number with OMLV operations, you consent to receive transactional and operational
                  alerts (such as dispatch updates, maintenance requests, and approval status) via WhatsApp Business API.
                </p>
              </section>

              <section>
                <h2>4. Prohibited Conduct</h2>
                <ul>
                  <li>Unauthorized access, scraping, or tampering with fleet, freight, or financial records.</li>
                  <li>Sharing login credentials or attempting to bypass role-based access controls.</li>
                </ul>
              </section>

              <section>
                <h2>5. Governing Law &amp; Contact</h2>
                <p>
                  These Terms are governed by the laws of India. For support or legal inquiries, contact{' '}
                  <strong>admin@omlv.in</strong>.
                </p>
              </section>
            </div>
          )}
        </article>
      </main>

      <footer className={styles.footer}>
        <span>&copy; {new Date().getFullYear()} OMM MAA LOGIVENTURES PVT. LTD. (OMLV)</span>
        <div className={styles.footerLinks}>
          <button type="button" className={styles.footerLink} onClick={() => onNavigateLegal('privacy')}>
            Privacy Policy
          </button>
          <span>&bull;</span>
          <button type="button" className={styles.footerLink} onClick={() => onNavigateLegal('terms')}>
            Terms of Service
          </button>
        </div>
      </footer>
    </div>
  );
};
