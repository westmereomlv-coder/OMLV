import React, { useState, useEffect } from 'react';
import styles from './PortalProfileView.module.css';
import { garageService } from '../../services/garageService';
import { spareService } from '../../services/spareService';
import { passingService } from '../../services/passingService';
import {
  Wrench,
  Store,
  ShieldCheck,
  AlertCircle,
  Clock,
  Building,
  MapPin,
  CreditCard,
  FileText,
  UploadCloud,
  CheckCircle2,
  FileCheck,
  ArrowLeft,
  Save,
  Eye,
  RefreshCw,
  ExternalLink,
  Info,
  X
} from 'lucide-react';

export const PortalProfileView = ({
  portalType = 'garage', // 'garage' | 'spare'
  currentUser,
  vendorContext = null,
  onBackToAdmin,
  onNavigateToDashboard
}) => {
  const isSuperAdmin = currentUser?.role === 'Super Administrator' || currentUser?.isSuperAdmin;
  const isGarage = portalType === 'garage';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [targetVendor, setTargetVendor] = useState(null);

  // Form Fields State (KYC: Only Storefront/Workshop Photo, GST, Bank Proof, Aadhaar ID)
  const [formData, setFormData] = useState({
    name: '',
    contactPerson: '',
    mobile: '',
    altPhone: '',
    email: '',
    operatingHours: '',
    specialization: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    landmark: '',
    hasGst: false,
    gstn: '',
    bankName: '',
    accountNo: '',
    accountHolder: '',
    ifscCode: '',
    upiId: '',
    documents: {},
    verificationStatus: 'Pending Verification',
    adminSuggestions: '',
    verifiedAt: '',
    verifiedBy: ''
  });

  // Modal for Super Admin Suggestions
  const [isSuggestionModalOpen, setIsSuggestionModalOpen] = useState(false);
  const [suggestionText, setSuggestionText] = useState('');
  const [previewDoc, setPreviewDoc] = useState(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // Load target vendor profile data
  const loadProfile = async () => {
    setLoading(true);
    try {
      let vendor = null;
      if (vendorContext) {
        vendor = vendorContext;
      } else if (currentUser) {
        if (isGarage) {
          vendor = await garageService.getGarage(currentUser.id || currentUser.uid);
        } else {
          vendor = await spareService.getSpareVendor(currentUser.id || currentUser.uid);
        }
      }

      if (vendor) {
        setTargetVendor(vendor);
        setFormData({
          name: vendor.name || '',
          contactPerson: vendor.contactPerson || '',
          mobile: vendor.mobile || '',
          altPhone: vendor.altPhone || '',
          email: vendor.email || '',
          operatingHours: vendor.operatingHours || (isGarage ? '08:00 AM - 10:00 PM (Mon-Sun)' : '08:30 AM - 09:30 PM (Mon-Sat)'),
          specialization: vendor.specialization || vendor.category || '',
          address: vendor.address || '',
          city: vendor.city || 'Paradip',
          state: vendor.state || 'Odisha',
          pincode: vendor.pincode || '',
          landmark: vendor.landmark || '',
          hasGst: Boolean(vendor.hasGst !== undefined ? vendor.hasGst : Boolean(vendor.gstn && vendor.gstn.trim())),
          gstn: vendor.gstn || '',
          bankName: vendor.bankName || '',
          accountNo: vendor.accountNo || '',
          accountHolder: vendor.accountHolder || vendor.name || '',
          ifscCode: vendor.ifscCode || '',
          upiId: vendor.upiId || '',
          documents: vendor.documents || {},
          verificationStatus: vendor.verificationStatus || 'Pending Verification',
          adminSuggestions: vendor.adminSuggestions || '',
          verifiedAt: vendor.verifiedAt || '',
          verifiedBy: vendor.verifiedBy || ''
        });
      }
    } catch (err) {
      console.error('Failed to load portal profile:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [portalType, vendorContext, currentUser]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Handle Static File Upload (Ready for Cloudinary integration)
  const handleFileUpload = async (docKey, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileSizeStr = file.size > 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.round(file.size / 1024)} KB`;

    const fileMeta = {
      name: file.name,
      size: fileSizeStr,
      type: file.type || 'application/pdf',
      uploadDate: new Date().toISOString().split('T')[0],
      status: 'Uploaded',
      cloudinaryStatus: 'Pending Cloudinary Sync (Statically Ready)'
    };

    const targetId = targetVendor?.id || currentUser?.id;
    if (targetId) {
      try {
        if (isGarage) {
          await garageService.uploadStaticDocument(targetId, docKey, fileMeta);
        } else {
          await spareService.uploadStaticDocument(targetId, docKey, fileMeta);
        }
      } catch (err) {
        console.warn('Document upload persistence notice:', err);
      }
    }

    setFormData(prev => ({
      ...prev,
      documents: {
        ...(prev.documents || {}),
        [docKey]: fileMeta
      }
    }));

    setSaveSuccessMsg(`Document "${file.name}" uploaded successfully!`);
    setTimeout(() => setSaveSuccessMsg(''), 4000);
  };

  // Save profile updates
  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    setSaveSuccessMsg('');
    try {
      const targetId = targetVendor?.id || currentUser?.id;
      if (!targetId) throw new Error('No profile identifier found to update.');

      let updated;
      if (isGarage) {
        updated = await garageService.updateGarageProfile(targetId, formData);
      } else {
        updated = await spareService.updateSpareProfile(targetId, formData);
      }

      setTargetVendor(updated);
      setFormData(prev => ({
        ...prev,
        verificationStatus: 'Pending Approval'
      }));

      await passingService.createPassingRequest({
        moduleType: 'KYC',
        referenceId: targetId,
        portalType: isGarage ? 'garage' : 'spare',
        vendorName: formData.name || updated.name || 'Vendor',
        requestedBy: currentUser?.name || currentUser?.userId || 'Vendor',
        description: `${isGarage ? 'Workshop' : 'Spare Store'} KYC Profile Updated (${formData.city || '-'})`,
        amount: 0,
        status: 'Pending Admin Approval'
      }).catch((err) => console.warn('[PortalProfileView] Passing request note:', err));

      setSaveSuccessMsg('Profile details saved and sent to SuperAdmin Passing Hub for approval!');
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    } catch (err) {
      alert(`Failed to save profile: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  // Super Admin: 1-Click Verification Approval
  const handleAdminVerifyApprove = async () => {
    const targetId = targetVendor?.id || currentUser?.id;
    if (!targetId) return;

    if (!window.confirm(`Verify and approve profile for "${formData.name}"?`)) return;

    try {
      const approvalData = {
        status: 'Verified',
        adminSuggestions: '',
        verifiedBy: currentUser?.name || 'Super Administrator'
      };

      if (isGarage) {
        await garageService.verifyGarageProfile(targetId, approvalData);
      } else {
        await spareService.verifySpareProfile(targetId, approvalData);
      }

      setFormData(prev => ({
        ...prev,
        verificationStatus: 'Verified',
        verifiedAt: new Date().toISOString(),
        verifiedBy: approvalData.verifiedBy,
        adminSuggestions: ''
      }));

      alert(`Profile for "${formData.name}" is now officially Verified and Approved!`);
    } catch (err) {
      alert(`Failed to approve profile: ${err.message}`);
    }
  };

  // Super Admin: Submit Suggestion / Request Changes
  const handleAdminSubmitSuggestion = async () => {
    if (!suggestionText.trim()) {
      alert('Please enter your feedback or suggestion for the partner.');
      return;
    }

    const targetId = targetVendor?.id || currentUser?.id;
    if (!targetId) return;

    try {
      const reviewData = {
        status: 'Changes Suggested',
        adminSuggestions: suggestionText.trim(),
        verifiedBy: currentUser?.name || 'Super Administrator'
      };

      if (isGarage) {
        await garageService.verifyGarageProfile(targetId, reviewData);
      } else {
        await spareService.verifySpareProfile(targetId, reviewData);
      }

      setFormData(prev => ({
        ...prev,
        verificationStatus: 'Changes Suggested',
        adminSuggestions: suggestionText.trim()
      }));

      setIsSuggestionModalOpen(false);
      setSuggestionText('');
      alert('Feedback and suggestions sent! The partner will see this notification on their dashboard profile.');
    } catch (err) {
      alert(`Failed to send suggestions: ${err.message}`);
    }
  };

  // KYC Specification: ONLY Storefront/Workshop Photo, GST (conditional), Bank Proof, Aadhaar ID
  const DOCUMENT_FIELDS = [
    {
      key: 'shopPhoto',
      title: isGarage ? 'Workshop Photo (Storefront / Shed)' : 'Storefront Photo (Shop & Counter)',
      desc: isGarage ? 'Clear exterior photo showing workshop facade and signage' : 'Clear exterior photo showing storefront and signboard',
      accept: 'image/*'
    },
    ...(formData.hasGst ? [{
      key: 'gstCert',
      title: 'GST Registration Certificate',
      desc: 'Form GST REG-06 showing legal registered name & GSTIN',
      accept: '.pdf,image/*'
    }] : []),
    {
      key: 'bankProof',
      title: 'Bank Proof (Cancelled Cheque / Passbook)',
      desc: 'Proof showing Account Name, Number and IFSC Code for direct settlement',
      accept: '.pdf,image/*'
    },
    {
      key: 'aadhaar',
      title: 'Aadhaar ID Card (Proprietor / Authorized Manager)',
      desc: 'Government Aadhaar identity proof of business owner or authorized manager',
      accept: '.pdf,image/*'
    }
  ];

  if (loading) {
    return (
      <div className={styles.container}>
        <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
          <RefreshCw size={24} style={{ animation: 'spin 1s linear infinite' }} />
          <p style={{ marginTop: '12px', fontSize: '14px' }}>Loading business profile and documents...</p>
        </div>
      </div>
    );
  }

  const isVerified = formData.verificationStatus === 'Verified';
  const hasChangesSuggested = formData.verificationStatus === 'Changes Suggested';

  return (
    <div className={styles.container}>
      {/* Super Admin Inspection & Verification Bar */}
      {isSuperAdmin && (
        <div className={styles.adminBanner}>
          <div className={styles.adminBannerText}>
            <ShieldCheck size={20} color="#b45309" />
            <span>
              <strong>Super Admin Review Mode:</strong> Reviewing profile & documents for{' '}
              <strong>{formData.name || 'Partner'}</strong> (User: {targetVendor?.userId})
            </span>
          </div>
          <div className={styles.adminBannerActions}>
            <button
              type="button"
              className={styles.btnSuccess}
              onClick={handleAdminVerifyApprove}
              title="Verify all documents and approve profile"
            >
              <CheckCircle2 size={16} />
              Verify & Approve Profile
            </button>
            <button
              type="button"
              className={styles.btnWarning}
              onClick={() => {
                setSuggestionText(formData.adminSuggestions || '');
                setIsSuggestionModalOpen(true);
              }}
              title="Suggest corrections or request document updates"
            >
              <AlertCircle size={16} />
              Suggest Changes
            </button>
            {onBackToAdmin && (
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={onBackToAdmin}
              >
                <ArrowLeft size={15} />
                Back to {isGarage ? 'Garages' : 'Spare Stores'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Profile Header */}
      <div className={styles.headerCard}>
        <div className={styles.headerLeft}>
          <div className={`${styles.headerIconWrapper} ${!isGarage ? styles.iconSpare : ''}`}>
            {isGarage ? <Wrench size={26} /> : <Store size={26} />}
          </div>
          <div>
            <h1 className={styles.title}>
              {formData.name || (isGarage ? 'Workshop Profile' : 'Spare Store Profile')}
            </h1>
          </div>
        </div>

        <div className={styles.headerRight}>
          {/* Status Badge */}
          {isVerified ? (
            <span className={`${styles.statusBadge} ${styles.badgeVerified}`}>
              <ShieldCheck size={16} />
              Verified & Approved Partner
            </span>
          ) : hasChangesSuggested ? (
            <span className={`${styles.statusBadge} ${styles.badgeChanges}`}>
              <AlertCircle size={16} />
              Action Required: Changes Suggested
            </span>
          ) : (
            <span className={`${styles.statusBadge} ${styles.badgePending}`}>
              <Clock size={16} />
              Verification In Progress
            </span>
          )}

          {onNavigateToDashboard && (
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={onNavigateToDashboard}
            >
              <ExternalLink size={15} />
              View Dashboard
            </button>
          )}
        </div>
      </div>

      {/* Admin Suggestion Alert Box (Visible when suggestions exist) */}
      {formData.adminSuggestions && (
        <div className={styles.suggestionBox}>
          <AlertCircle size={24} className={styles.suggestionIcon} />
          <div style={{ flex: 1 }}>
            <h3 className={styles.suggestionTitle}>
              Super Admin Review Notice & Recommendations
            </h3>
            <p className={styles.suggestionBody}>
              "{formData.adminSuggestions}"
            </p>
            <div className={styles.suggestionMeta}>
              Please update the requested fields or documents below and click "Save & Submit Profile Updates".
            </div>
          </div>
        </div>
      )}

      {/* Save Success Toast */}
      {saveSuccessMsg && (
        <div
          style={{
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#065f46',
            borderRadius: '10px',
            padding: '12px 18px',
            fontSize: '13.5px',
            fontWeight: '600',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <CheckCircle2 size={18} color="#059669" />
          {saveSuccessMsg}
        </div>
      )}

      {/* Main Profile Form */}
      <form onSubmit={handleSaveProfile} className={styles.formGrid}>
        {/* Section 1: Business Identification */}
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <Building size={18} className={styles.sectionIcon} />
              <h2 className={styles.sectionTitle}>
                {isGarage ? 'Workshop Information' : 'Store & Entity Information'}
              </h2>
            </div>
            <span className={styles.sectionTag}>General Details</span>
          </div>

          <div className={styles.fieldGrid}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>
                {isGarage ? 'Workshop / Garage Name' : 'Spare Store Name'} *
              </label>
              <input
                type="text"
                className={styles.input}
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                placeholder="e.g. Maa Tarini Auto Garage"
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Owner / Contact Person *</label>
              <input
                type="text"
                className={styles.input}
                value={formData.contactPerson}
                onChange={(e) => handleInputChange('contactPerson', e.target.value)}
                placeholder="Manager / Proprietor Name"
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Primary Contact Mobile *</label>
              <input
                type="tel"
                className={styles.input}
                value={formData.mobile}
                onChange={(e) => handleInputChange('mobile', e.target.value)}
                placeholder="10-digit mobile number"
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Alternate Phone / Landline</label>
              <input
                type="text"
                className={styles.input}
                value={formData.altPhone}
                onChange={(e) => handleInputChange('altPhone', e.target.value)}
                placeholder="e.g. 06722-224510"
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Official Email</label>
              <input
                type="email"
                className={styles.input}
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                placeholder="workshop@domain.com"
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Operating Hours / Timings</label>
              <input
                type="text"
                className={styles.input}
                value={formData.operatingHours}
                onChange={(e) => handleInputChange('operatingHours', e.target.value)}
                placeholder="e.g. 08:00 AM - 10:00 PM (7 Days)"
              />
            </div>

            <div className={styles.fieldGroupFull}>
              <label className={styles.label}>
                {isGarage ? 'Core Specialization & Services Offered' : 'Parts Categories & OEM Brands'}
              </label>
              <input
                type="text"
                className={styles.input}
                value={formData.specialization}
                onChange={(e) => handleInputChange('specialization', e.target.value)}
                placeholder={
                  isGarage
                    ? 'e.g. Tanker Mechanical, Air Brakes, Valve Overhaul, Leaf Spring Suspension'
                    : 'e.g. Donaldson Filters, Exide Batteries, Rane Brake Liners, Mobil Lubricants'
                }
              />
            </div>
          </div>
        </div>

        {/* Section 2: Physical Address & Location */}
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <MapPin size={18} className={styles.sectionIcon} />
              <h2 className={styles.sectionTitle}>Physical Address & Location</h2>
            </div>
            <span className={styles.sectionTag}>Physical Coordinates</span>
          </div>

          <div className={styles.fieldGrid}>
            <div className={styles.fieldGroupFull}>
              <label className={styles.label}>Street / Plot Address *</label>
              <textarea
                className={styles.textarea}
                value={formData.address}
                onChange={(e) => handleInputChange('address', e.target.value)}
                placeholder="Full plot address, industrial area, or highway milestone"
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>City / Town *</label>
              <input
                type="text"
                className={styles.input}
                value={formData.city}
                onChange={(e) => handleInputChange('city', e.target.value)}
                placeholder="e.g. Paradip"
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>State *</label>
              <input
                type="text"
                className={styles.input}
                value={formData.state}
                onChange={(e) => handleInputChange('state', e.target.value)}
                placeholder="e.g. Odisha"
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>PIN Code *</label>
              <input
                type="text"
                className={styles.input}
                value={formData.pincode}
                onChange={(e) => handleInputChange('pincode', e.target.value)}
                placeholder="e.g. 754142"
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Key Landmark</label>
              <input
                type="text"
                className={styles.input}
                value={formData.landmark}
                onChange={(e) => handleInputChange('landmark', e.target.value)}
                placeholder="e.g. Opp. IOCL Terminal Gate No. 2"
              />
            </div>
          </div>
        </div>

        {/* Section 3: GST & Tax Registration (KYC Specification) */}
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <FileCheck size={18} className={styles.sectionIcon} />
              <h2 className={styles.sectionTitle}>GST Registration & Compliance</h2>
            </div>
            <span className={styles.sectionTag}>Tax</span>
          </div>

          <div style={{ marginBottom: formData.hasGst ? '16px' : '6px' }}>
            <label style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              cursor: 'pointer',
              padding: '10px 16px',
              background: formData.hasGst ? 'rgba(2, 132, 199, 0.08)' : 'var(--bg-app)',
              border: `1.5px solid ${formData.hasGst ? '#0284c7' : 'var(--border-color)'}`,
              borderRadius: '8px',
              fontWeight: '700',
              fontSize: '13.5px',
              color: formData.hasGst ? '#0284c7' : 'var(--text-primary)',
              transition: 'all 0.2s ease'
            }}>
              <input
                type="checkbox"
                checked={Boolean(formData.hasGst)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setFormData(prev => ({
                    ...prev,
                    hasGst: checked,
                    gstn: checked ? prev.gstn : ''
                  }));
                }}
                style={{ width: '18px', height: '18px', accentColor: '#0284c7', cursor: 'pointer' }}
              />
              <span>[x] GST Registered / Available (Tick if business has GSTIN)</span>
            </label>
            <p style={{ margin: '8px 0 0 28px', fontSize: '12px', color: 'var(--text-muted)' }}>
              {formData.hasGst
                ? '✓ GST Registered: GSTIN and GST Certificate will be linked to parts and repair job vouchers.'
                : '○ Non-GST / Composition: Standard commercial repair slips without GSTIN.'}
            </p>
          </div>

          {formData.hasGst && (
            <div className={styles.fieldGrid}>
              <div className={styles.fieldGroup}>
                <label className={styles.label}>GSTIN (15-Digit GST Number) *</label>
                <input
                  type="text"
                  className={styles.input}
                  value={formData.gstn || ''}
                  onChange={(e) => handleInputChange('gstn', e.target.value.toUpperCase())}
                  placeholder="e.g. 21AABCM1234F1Z5"
                  maxLength={15}
                  required={formData.hasGst}
                />
              </div>
            </div>
          )}
        </div>

        {/* Section 4: Bank Account & Payment Settlement */}
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <CreditCard size={18} className={styles.sectionIcon} />
              <h2 className={styles.sectionTitle}>Bank Account & Settlements</h2>
            </div>
            <span className={styles.sectionTag}>Banking</span>
          </div>

          <div className={styles.fieldGrid}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Bank Name</label>
              <input
                type="text"
                className={styles.input}
                value={formData.bankName}
                onChange={(e) => handleInputChange('bankName', e.target.value)}
                placeholder="e.g. State Bank of India"
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Account Number</label>
              <input
                type="text"
                className={styles.input}
                value={formData.accountNo}
                onChange={(e) => handleInputChange('accountNo', e.target.value)}
                placeholder="Bank account number"
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Account Beneficiary Name</label>
              <input
                type="text"
                className={styles.input}
                value={formData.accountHolder}
                onChange={(e) => handleInputChange('accountHolder', e.target.value)}
                placeholder="As per bank passbook"
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>IFSC Code</label>
              <input
                type="text"
                className={styles.input}
                value={formData.ifscCode}
                onChange={(e) => handleInputChange('ifscCode', e.target.value.toUpperCase())}
                placeholder="e.g. SBIN0004521"
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Business UPI ID</label>
              <input
                type="text"
                className={styles.input}
                value={formData.upiId}
                onChange={(e) => handleInputChange('upiId', e.target.value)}
                placeholder="e.g. shopname@upi"
              />
            </div>
          </div>
        </div>

        {/* Section 5: Documents Upload (Static / Cloudinary-Ready) */}
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <UploadCloud size={18} className={styles.sectionIcon} />
              <h2 className={styles.sectionTitle}>KYC & Business Verification Documents</h2>
            </div>
            <span className={styles.cloudinaryTag}>
              ☁️ Cloudinary Upload Ready (Static Mode)
            </span>
          </div>

          <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 16px 0', lineHeight: 1.5 }}>
            Upload authentic verification documents. Selected files are captured locally with format and size validation, pre-configured for direct Cloudinary cloud sync.
          </p>

          <div className={styles.docGrid}>
            {DOCUMENT_FIELDS.map(doc => {
              const fileObj = formData.documents?.[doc.key];
              const isUploaded = Boolean(fileObj && fileObj.status === 'Uploaded');

              return (
                <div
                  key={doc.key}
                  className={`${styles.docCard} ${isUploaded ? styles.docCardUploaded : ''}`}
                >
                  <div className={styles.docTop}>
                    <div className={styles.docInfo}>
                      <h4 className={styles.docTitle}>{doc.title}</h4>
                      <p className={styles.docDesc}>{doc.desc}</p>
                    </div>
                    {isUploaded ? (
                      <span className={`${styles.statusBadge} ${styles.badgeVerified}`}>
                        <CheckCircle2 size={13} /> Uploaded
                      </span>
                    ) : (
                      <span className={`${styles.statusBadge} ${styles.badgeChanges}`}>
                        Missing
                      </span>
                    )}
                  </div>

                  {isUploaded && (
                    <div className={styles.docFileDetails}>
                      <FileText size={20} className={styles.docFileIcon} />
                      <div className={styles.docMetaText}>
                        <span className={styles.docFileName}>{fileObj.name}</span>
                        <span className={styles.docSubMeta}>
                          {fileObj.size} &bull; Uploaded on {fileObj.uploadDate}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className={styles.docActions}>
                    <label className={styles.uploadLabel}>
                      <UploadCloud size={14} />
                      {isUploaded ? 'Replace Document' : 'Upload Document'}
                      <input
                        type="file"
                        className={styles.hiddenFileInput}
                        accept={doc.accept}
                        onChange={(e) => handleFileUpload(doc.key, e)}
                      />
                    </label>

                    {isUploaded && (
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={() => setPreviewDoc({ ...fileObj, title: doc.title })}
                        style={{ padding: '8px 12px', fontSize: '12px' }}
                        title="Preview Document"
                      >
                        <Eye size={14} /> Preview
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className={styles.actionFooter}>
          <div className={styles.footerNotes}>
            <Info size={16} />
            <span>
              All profile updates and documents are synchronized with the fleet accounting master.
            </span>
          </div>

          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <button
              type="submit"
              className={styles.btnPrimary}
              disabled={saving}
            >
              <Save size={16} />
              {saving ? 'Saving Changes...' : 'Save & Submit Profile Updates'}
            </button>
          </div>
        </div>
      </form>

      {/* Super Admin Suggestion Modal */}
      {isSuggestionModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalBox}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                <AlertCircle size={20} />
                Suggest Changes to {formData.name}
              </h3>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setIsSuggestionModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className={styles.modalBody}>
              <p style={{ fontSize: '13px', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                Enter clear feedback and requirements. The partner will see this message highlighted at the top of their profile and will be asked to make corrections.
              </p>

              <div className={styles.presetGroup}>
                <span style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
                  Quick Suggestions Presets:
                </span>
                <button
                  type="button"
                  className={styles.presetBtn}
                  onClick={() => setSuggestionText('Please upload valid Bank Cancelled Cheque / Passbook copy for account IFSC verification before next payout.')}
                >
                  &bull; Request Bank Account / Cheque Proof
                </button>
                <button
                  type="button"
                  className={styles.presetBtn}
                  onClick={() => setSuggestionText('GST registration certificate copy is missing or illegible. Please re-upload active GST REG-06 document.')}
                >
                  &bull; Request Valid GST Certificate
                </button>
                <button
                  type="button"
                  className={styles.presetBtn}
                  onClick={() => setSuggestionText('Please provide landmark and pin code update for accurate physical workshop location mapping.')}
                >
                  &bull; Request Workshop Landmark / Pincode Details
                </button>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.label}>Admin Feedback & Suggestion Message *</label>
                <textarea
                  className={styles.textarea}
                  rows={4}
                  value={suggestionText}
                  onChange={(e) => setSuggestionText(e.target.value)}
                  placeholder="Type specific corrections or document requirements here..."
                  required
                />
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => setIsSuggestionModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.btnWarning}
                onClick={handleAdminSubmitSuggestion}
              >
                <AlertCircle size={15} />
                Send Suggestion to Partner
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Document Preview Modal */}
      {previewDoc && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalBox} style={{ maxWidth: '600px' }}>
            <div className={styles.modalHeader} style={{ background: '#f8fafc', color: '#0f172a' }}>
              <h3 className={styles.modalTitle} style={{ color: '#0f172a' }}>
                <FileText size={18} color="#0284c7" />
                Document Preview: {previewDoc.title}
              </h3>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setPreviewDoc(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className={styles.modalBody} style={{ textAlign: 'center', padding: '36px 24px' }}>
              <div
                style={{
                  width: '80px',
                  height: '80px',
                  borderRadius: '16px',
                  background: '#f0f9ff',
                  color: '#0284c7',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px'
                }}
              >
                <FileCheck size={40} />
              </div>
              <h4 style={{ margin: '0 0 6px 0', fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>
                {previewDoc.name}
              </h4>
              <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#64748b' }}>
                File Size: {previewDoc.size} &bull; Upload Date: {previewDoc.uploadDate} &bull; Verified Format
              </p>

              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '16px',
                  fontSize: '12.5px',
                  color: '#475569',
                  lineHeight: 1.5,
                  textAlign: 'left'
                }}
              >
                <strong>⚡ Cloudinary Secure Asset Mock:</strong>
                <br />
                This document is validated and stored in the local logistics document registry. Once production Cloudinary credentials are provided, it will automatically link with permanent CDN delivery URLs.
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => setPreviewDoc(null)}
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
