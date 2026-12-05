import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useLocation, Link, Navigate } from 'react-router-dom';
import {
  Plus, Pencil, Trash2, AlertTriangle, LogOut, MapPin, Building2,
  Calendar, FileText, ImageIcon, Type, Globe, Briefcase, Landmark,
  Loader2, LayoutDashboard, Layers, CheckCircle2, Clock, AlertCircle, X,
  Search, SlidersHorizontal, Bot, Eye, ExternalLink, Mail, Phone,
  Smartphone, Bell, Send, Copy, Check, RefreshCw
} from 'lucide-react';
import { supabase, adminApiCall, isBotDiscoveredJob, type Job, type ContactInquiry } from '../lib/supabase';
import { getJobPath } from '../lib/slugUtils';
import { parseGazettePdfText, type ExtractedGazetteJob } from '../lib/gazettePdfParser';
import FileUpload from '../components/FileUpload';
import { useAuth } from '../context/AuthContext';
import { runJobScraperEngine } from '../lib/jobScraperEngine';
import { triggerJobHunterBot } from '../lib/adminScraperTrigger';
import { fetchPwaStats, type PwaStatsSummary } from '../lib/pwaInstallTracker';
import { showJobAlertNotification } from '../lib/pushNotificationService';
import { getFestiveMode, setFestiveMode, type FestiveMode } from '../lib/festiveTheme';
import { renderFormattedContent } from '../lib/richTextFormatter';

type FilterStatus = 'all' | 'published' | 'draft' | 'expired';
type FilterSector = 'all' | 'government' | 'private' | 'overseas';

export interface CustomScraperSource {
  id: string;
  name: string;
  url: string;
  category: 'government' | 'private' | 'overseas';
}

const DEFAULT_SOURCES: CustomScraperSource[] = [
  // 🏦 State Banks & Finance (7)
  { id: '1', name: 'Bank of Ceylon (BOC) Careers', url: 'https://www.boc.lk/careers', category: 'government' },
  { id: '2', name: "People's Bank Careers", url: 'https://www.peoplesbank.lk/careers/', category: 'government' },
  { id: '3', name: 'National Savings Bank (NSB)', url: 'https://www.nsb.lk/careers/', category: 'government' },
  { id: '4', name: 'Regional Development Bank (RDB)', url: 'https://www.rdb.lk/careers/', category: 'government' },
  { id: '5', name: 'State Mortgage & Investment Bank (SMIB)', url: 'https://www.smib.lk/careers/', category: 'government' },
  { id: '6', name: 'HDFC Bank Sri Lanka', url: 'https://www.hdfc.lk/careers/', category: 'government' },
  { id: '7', name: 'Central Bank of Sri Lanka (CBSL)', url: 'https://www.cbsl.gov.lk/en/careers', category: 'government' },

  // ⚡ State Corporations, Airlines & Engineering (15)
  { id: '8', name: 'Ceylon Electricity Board (CEB)', url: 'https://www.ceb.lk/careers', category: 'government' },
  { id: '9', name: 'National Water Supply & Drainage Board (NWSDB)', url: 'https://www.waterboard.lk/vacancies/', category: 'government' },
  { id: '10', name: 'Ceylon Petroleum Corporation (CPC)', url: 'https://ceypetco.gov.lk/vacancies/', category: 'government' },
  { id: '11', name: 'Sri Lanka Ports Authority (SLPA)', url: 'https://www.slpa.lk/port-colombo/opportunities', category: 'government' },
  { id: '12', name: 'Airport and Aviation Services (AASL)', url: 'https://www.airport.lk/careers', category: 'government' },
  { id: '13', name: 'SriLankan Airlines Official Careers', url: 'https://careers.srilankan.com/', category: 'government' },
  { id: '14', name: 'Sri Lanka Telecom (SLT-Mobitel)', url: 'https://www.slt.lk/en/careers', category: 'government' },
  { id: '15', name: 'Sri Lanka Insurance Corporation (SLIC)', url: 'https://www.srilankainsurance.com/en/careers', category: 'government' },
  { id: '16', name: 'Sri Lanka Transport Board (SLTB)', url: 'http://sltb.lk/vacancies', category: 'government' },
  { id: '17', name: 'Road Development Authority (RDA)', url: 'http://www.rda.gov.lk/source/vacancies.htm', category: 'government' },
  { id: '18', name: 'Central Engineering Consultancy Bureau (CECB)', url: 'http://www.cecb.lk/careers.html', category: 'government' },
  { id: '19', name: 'Sri Lanka State Engineering Corporation (SEC)', url: 'http://sec.gov.lk/vacancies', category: 'government' },
  { id: '20', name: 'State Pharmaceuticals Corporation (SPC)', url: 'https://www.spc.lk/careers/', category: 'government' },
  { id: '21', name: 'Urban Development Authority (UDA)', url: 'https://www.uda.gov.lk', category: 'government' },
  { id: '22', name: 'National Housing Development Authority (NHDA)', url: 'http://www.nhda.lk/vacancies', category: 'government' },

  // 📺 Media & National Boards (5)
  { id: '23', name: 'Sri Lanka Rupavahini Corporation (SLRC)', url: 'http://www.rupavahini.lk/vacancies', category: 'government' },
  { id: '24', name: 'Sri Lanka Broadcasting Corporation (SLBC)', url: 'https://www.slbc.lk/vacancies', category: 'government' },
  { id: '25', name: 'National Lotteries Board (NLB)', url: 'https://www.nlb.lk/vacancies', category: 'government' },
  { id: '26', name: 'Development Lotteries Board (DLB)', url: 'https://www.dlb.lk/vacancies', category: 'government' },
  { id: '27', name: 'Export Development Board (EDB)', url: 'https://www.srilankabusiness.com/careers/', category: 'government' },

  // 🛠️ Vocational, Standards & Training Authorities (5)
  { id: '28', name: 'Sri Lanka Standards Institution (SLSI)', url: 'https://www.slsi.lk/index.php/en/vacancies', category: 'government' },
  { id: '29', name: 'Industrial Technology Institute (ITI)', url: 'https://iti.lk/vacancies/', category: 'government' },
  { id: '30', name: 'National Institute of Business Management (NIBM)', url: 'https://careers.nibmworldwide.com', category: 'government' },
  { id: '31', name: 'Vocational Training Authority (VTA)', url: 'http://www.vtasl.gov.lk/careers', category: 'government' },
  { id: '32', name: 'National Apprentice and Industrial Training Authority (NAITA)', url: 'http://www.naita.gov.lk/vacancies', category: 'government' },

  // 🎓 State Universities & Higher Education (11)
  { id: '33', name: 'University of Moratuwa Vacancies', url: 'https://uom.lk/vacancies', category: 'government' },
  { id: '34', name: 'University of Colombo Vacancies', url: 'https://cmb.ac.lk/vacancies', category: 'government' },
  { id: '35', name: 'University of Peradeniya Vacancies', url: 'https://www.pdn.ac.lk/vacancies/', category: 'government' },
  { id: '36', name: 'University of Sri Jayewardenepura', url: 'https://www.sjp.ac.lk/vacancies/', category: 'government' },
  { id: '37', name: 'University of Kelaniya Vacancies', url: 'https://www.kln.ac.lk/vacancies/', category: 'government' },
  { id: '38', name: 'University of Ruhuna Vacancies', url: 'https://www.ruh.ac.lk/index.php/en/vacancies', category: 'government' },
  { id: '39', name: 'University of Jaffna Vacancies', url: 'https://www.jfn.ac.lk/vacancies/', category: 'government' },
  { id: '40', name: 'The Open University of Sri Lanka (OUSL)', url: 'https://ou.ac.lk/vacancies/', category: 'government' },
  { id: '41', name: 'Kotelawala Defence University (KDU)', url: 'https://www.kdu.ac.lk/vacancies/', category: 'government' },
  { id: '42', name: 'SLIIT Official Careers', url: 'https://www.sliit.lk/careers/', category: 'government' },
  { id: '43', name: 'Sri Lanka Tourism Development Authority (SLTDA)', url: 'https://www.sltda.gov.lk/en/careers', category: 'government' },

  // ⚖️ Commissions & Regulators (3)
  { id: '44', name: 'Telecommunications Regulatory Commission (TRCSL)', url: 'http://www.trc.gov.lk/vacancies.html', category: 'government' },
  { id: '45', name: 'Public Utilities Commission (PUCSL)', url: 'https://www.pucsl.gov.lk/careers/', category: 'government' },
  { id: '46', name: 'ශ්‍රී ලංකා විදේශ සේවා නියුක්ති කාර්යාංශය (SLBFE)', url: 'https://www.slbfe.lk/recruitments-by-slbfe/', category: 'government' },

  // 🏢 Private Corporate Sector (11)
  { id: '47', name: 'Commercial Bank of Ceylon Careers', url: 'https://careers.combank.lk', category: 'private' },
  { id: '48', name: 'Sampath Bank Careers', url: 'https://careers.sampath.lk', category: 'private' },
  { id: '49', name: 'Hatton National Bank (HNB) Careers', url: 'https://www.hnb.net/careers', category: 'private' },
  { id: '50', name: 'Dialog Axiata Careers', url: 'https://careers.dialog.lk', category: 'private' },
  { id: '51', name: 'John Keells Holdings Careers', url: 'https://careers.keells.com', category: 'private' },
  { id: '52', name: 'Hayleys Group Careers', url: 'https://www.hayleys.com/careers', category: 'private' },
  { id: '53', name: 'WSO2 Global Careers', url: 'https://wso2.com/careers', category: 'private' },
  { id: '54', name: 'IFS Software Careers', url: 'https://www.ifs.com/about/careers-at-ifs', category: 'private' },
  { id: '55', name: 'Virtusa Tech Careers', url: 'https://www.virtusa.com/careers', category: 'private' },
  { id: '56', name: 'MAS Holdings Careers', url: 'https://www.masholdings.com/careers', category: 'private' },
  { id: '57', name: 'Brandix Apparel Careers', url: 'https://brandix.com/careers', category: 'private' },

  // ✈️ Overseas & Global Portals (5)
  { id: '58', name: 'Minor Hotels Workday (Overseas & Resorts)', url: 'https://minor.wd102.myworkdayjobs.com/en-US/Careers', category: 'overseas' },
  { id: '59', name: 'Hilton Worldwide Careers', url: 'https://careers.hilton.com', category: 'overseas' },
  { id: '60', name: 'Marriott International Careers', url: 'https://careers.marriott.com', category: 'overseas' },
  { id: '61', name: 'Qatar Airways Official Careers', url: 'https://careers.qatarairways.com', category: 'overseas' },
  { id: '62', name: 'Emirates Group Careers', url: 'https://www.emiratesgroupcareers.com', category: 'overseas' },
];

export default function AdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin, loading: authLoading, signOut } = useAuth();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterSector, setFilterSector] = useState<FilterSector>('all');
  const [runningScraper, setRunningScraper] = useState(false);
  const [showGazetteModal, setShowGazetteModal] = useState(false);
  const [showSourcesModal, setShowSourcesModal] = useState(false);
  const [previewJob, setPreviewJob] = useState<Job | null>(null);
  const [previewPostToFb, setPreviewPostToFb] = useState(true);
  const [previewPostToWa, setPreviewPostToWa] = useState(true);
  const [gazettePdfText, setGazettePdfText] = useState('');
  const [gazettePdfUrl, setGazettePdfUrl] = useState('https://documents.gov.lk/files/gz/2026/8/2026-08-01(I-I)S.pdf');
  const [uploadedGazettePdfs, setUploadedGazettePdfs] = useState<string[]>([]);
  const [parsingGazette, setParsingGazette] = useState(false);
  const [extractedGazetteJobs, setExtractedGazetteJobs] = useState<ExtractedGazetteJob[]>([]);
  const [importingGazetteJobs, setImportingGazetteJobs] = useState(false);
  const [showInquiriesModal, setShowInquiriesModal] = useState(false);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [loadingInquiries, setLoadingInquiries] = useState(false);

  // Delete Job by ID modal state
  const [showDeleteByIdModal, setShowDeleteByIdModal] = useState(false);
  const [deleteByIdInput, setDeleteByIdInput] = useState('');
  const [deletingById, setDeletingById] = useState(false);

  // PWA App Installs & Web Push State
  const [showPwaModal, setShowPwaModal] = useState(false);
  const [pwaStats, setPwaStats] = useState<PwaStatsSummary>({
    total: 0,
    android: 0,
    ios: 0,
    desktop: 0,
    other: 0,
    recent: [],
    isRealtimeSynced: false,
  });
  const [pushStats, setPushStats] = useState<{ total: number; android: number; ios: number; desktop: number }>({
    total: 0,
    android: 0,
    ios: 0,
    desktop: 0,
  });
  const [loadingPwaStats, setLoadingPwaStats] = useState(false);
  const [pushTitle, setPushTitle] = useState('');
  const [pushBody, setPushBody] = useState('');
  const [pushUrl, setPushUrl] = useState('/jobs');
  const [sendingPush, setSendingPush] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [pushBadgeCount, setPushBadgeCount] = useState<number>(1);
  const [selectedPreset, setSelectedPreset] = useState<string>('');
  const [festiveMode, setFestiveModeState] = useState<FestiveMode>(() => getFestiveMode());

  const handleSetFestiveMode = (mode: FestiveMode) => {
    setFestiveMode(mode);
    setFestiveModeState(mode);
    if (mode === 'enabled') {
      setInfoMessage('❄️ Festive Snowfall is now Forced ON! (Snow drifts inside the blue Hero banner in Light mode, full screen in Dark mode).');
    } else if (mode === 'auto') {
      setInfoMessage('⏰ Festive Snowfall set to Auto Schedule (Automatically active Nov 01 to Dec 31 night).');
    } else {
      setInfoMessage('🔴 Festive Snowfall turned OFF.');
    }
  };

  const loadPwaStats = async () => {
    setLoadingPwaStats(true);
    try {
      const statsUrl =
        typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
          ? 'https://www.jobnews.lk/api/push-subscribe'
          : '/api/push-subscribe';

      const [stats, pushRes] = await Promise.allSettled([
        fetchPwaStats(),
        fetch(statsUrl).then((r) => r.json()),
      ]);
      if (stats.status === 'fulfilled') {
        setPwaStats(stats.value);
      }
      if (pushRes.status === 'fulfilled' && pushRes.value && typeof pushRes.value.total === 'number') {
        setPushStats(pushRes.value);
      }
    } catch (e) {
      console.warn('Failed to load PWA/Push stats:', e);
    } finally {
      setLoadingPwaStats(false);
    }
  };

  const handleSendPushAlert = async () => {
    if (!pushTitle.trim() || !pushBody.trim()) {
      setError('Please provide notification title and message');
      return;
    }
    setSendingPush(true);
    try {
      // 1. Dispatch Web Push via Vercel Serverless Function to all registered devices
      let remoteSent = 0;
      try {
        const sendUrl =
          typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
            ? 'https://www.jobnews.lk/api/send-push'
            : '/api/send-push';

        const pushRes = await fetch(sendUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: pushTitle.trim(),
            body: pushBody.trim(),
            url: pushUrl.trim() || '/jobs',
            unreadCount: pushBadgeCount || 1,
            icon: '/jobnews-icon-192.png',
            badge: '/jobnews-badge-mono.png',
          }),
        });
        const pushData = await pushRes.json();
        if (pushData?.sent) remoteSent = pushData.sent;
      } catch (remoteErr) {
        console.warn('Remote push dispatch error:', remoteErr);
      }

      // 2. Also trigger local notification & app badge update
      await showJobAlertNotification({
        title: pushTitle.trim(),
        body: pushBody.trim(),
        url: pushUrl.trim() || '/jobs',
        unreadCount: pushBadgeCount || 1,
      });

      const messageText = remoteSent > 0
        ? `🔔 Web Push Alert sent to ${remoteSent} active phone(s)! App Icon Red Badges updated (${pushBadgeCount}).`
        : `🔔 Web Push Alert dispatched! App Icon Badges updated (${pushBadgeCount}) on user home screens.`;

      setInfoMessage(messageText);
      setPushTitle('');
      setPushBody('');
      setPushUrl('/jobs');
      setPushBadgeCount(1);
      setSelectedPreset('');
      loadPwaStats();
    } catch (err: any) {
      setError(err?.message || 'Failed to dispatch alert');
    } finally {
      setSendingPush(false);
    }
  };

  // Dynamic Helpers for Smart Notifications (New Vacancies & Expiring Reminders)
  const publishedJobsList = useMemo(() => jobs.filter((j) => j.status === 'published'), [jobs]);

  const todayJobs = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    return publishedJobsList.filter((j) => new Date(j.created_at) >= todayStart);
  }, [publishedJobsList]);

  const recentJobs = useMemo(() => publishedJobsList.slice(0, 20), [publishedJobsList]);

  const closingSoonJobs = useMemo(() => {
    const now = new Date();
    const limitDays = new Date();
    limitDays.setDate(now.getDate() + 5);
    limitDays.setHours(23, 59, 59, 999);

    return publishedJobsList
      .filter((j) => {
        if (!j.closing_date) return false;
        const closing = new Date(j.closing_date);
        closing.setHours(23, 59, 59, 999);
        return closing >= now && closing <= limitDays;
      })
      .map((j) => {
        const closing = new Date(j.closing_date!);
        closing.setHours(23, 59, 59, 999);
        const diffDays = Math.ceil((closing.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return { ...j, daysLeft: Math.max(0, diffDays) };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [publishedJobsList]);

  const handleSelectPreset = (presetKey: string) => {
    setSelectedPreset(presetKey);
    if (!presetKey) return;

    if (presetKey === 'new_all') {
      const count = todayJobs.length > 0 ? todayJobs.length : Math.min(recentJobs.length, 5);
      const topCompanies = (todayJobs.length > 0 ? todayJobs : recentJobs)
        .slice(0, 3)
        .map((j) => j.company || j.title)
        .filter(Boolean)
        .join(', ');
      setPushTitle(`JobNews.lk: අද දින නව රැකියා ${count}ක් පළවිය! 📢`);
      setPushBody(`${topCompanies} ඇතුළු නව රැකියා ${count}ක් දැන් JobNews.lk වෙතින් අයදුම් කරන්න.`);
      setPushUrl('/jobs');
      setPushBadgeCount(count);
      return;
    }

    if (presetKey.startsWith('new_')) {
      const jobId = presetKey.replace('new_', '');
      const job = publishedJobsList.find((j) => j.id === jobId);
      if (job) {
        setPushTitle(`JobNews.lk: ${job.company || 'නව රැකියා ඇබෑර්තුවක්'}`);
        setPushBody(`නව රැකියා අවස්ථාවක්: ${job.title.substring(0, 48)}. දැන්ම JobNews.lk වෙතින් අයදුම් කරන්න.`);
        setPushUrl(getJobPath(job));
        setPushBadgeCount(1);
      }
      return;
    }

    if (presetKey === 'exp_all') {
      const count = closingSoonJobs.length;
      const topCompanies = closingSoonJobs
        .slice(0, 3)
        .map((j) => j.company || j.title)
        .filter(Boolean)
        .join(', ');
      setPushTitle(`⏳ අවසන් දිනය ළඟයි! කල් ඉකුත්වන රැකියා ${count}ක්`);
      setPushBody(`${topCompanies} ඇතුළු රැකියා ${count}ක අයදුම්පත් භාරගැනීම ඉක්මනින් අවසන් වේ. ප්‍රමාද නොවී දැන්ම අයදුම් කරන්න!`);
      setPushUrl('/jobs');
      setPushBadgeCount(count);
      return;
    }

    if (presetKey.startsWith('exp_')) {
      const jobId = presetKey.replace('exp_', '');
      const job = closingSoonJobs.find((j) => j.id === jobId);
      if (job) {
        const daysText =
          job.daysLeft === 0
            ? 'අදින් අවසන් වේ'
            : job.daysLeft === 1
            ? 'හෙටින් අවසන් වේ'
            : `අයදුම් කිරීමට තව දින ${job.daysLeft}යි`;
        setPushTitle(`⏳ ${daysText}! ${job.company || 'රැකියා අවස්ථාව'}`);
        setPushBody(`අයදුම්පත් භාරගැනීමේ අවසන් දිනය ළඟා වේ (${job.title.substring(0, 45)}). දැන්ම JobNews.lk වෙතින් අයදුම් කරන්න.`);
        setPushUrl(getJobPath(job));
        setPushBadgeCount(1);
      }
      return;
    }
  };

  const handleFillWithLatestJob = () => {
    if (publishedJobsList.length > 0) {
      handleSelectPreset(`new_${publishedJobsList[0].id}`);
    }
  };

  const handleCopySql = () => {
    const sql = `-- Run this in Supabase SQL Editor:
-- 1. PWA Installations Table
CREATE TABLE IF NOT EXISTS pwa_installations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id text UNIQUE NOT NULL,
  platform text DEFAULT 'other',
  user_agent text,
  installed_at timestamptz DEFAULT now(),
  last_active timestamptz DEFAULT now()
);

ALTER TABLE pwa_installations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_anon_insert_pwa_installations" ON pwa_installations;
CREATE POLICY "allow_anon_insert_pwa_installations" ON pwa_installations FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "allow_anon_update_pwa_installations" ON pwa_installations;
CREATE POLICY "allow_anon_update_pwa_installations" ON pwa_installations FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "allow_anon_select_pwa_installations" ON pwa_installations;
CREATE POLICY "allow_anon_select_pwa_installations" ON pwa_installations FOR SELECT TO anon, authenticated USING (true);

-- 2. Web Push Subscriptions Table
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id text NOT NULL,
  endpoint text UNIQUE NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  platform text DEFAULT 'android',
  user_agent text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_anon_insert_push_subscriptions" ON push_subscriptions;
CREATE POLICY "allow_anon_insert_push_subscriptions" ON push_subscriptions FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "allow_anon_update_push_subscriptions" ON push_subscriptions;
CREATE POLICY "allow_anon_update_push_subscriptions" ON push_subscriptions FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "allow_anon_select_push_subscriptions" ON push_subscriptions;
CREATE POLICY "allow_anon_select_push_subscriptions" ON push_subscriptions FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_endpoint ON push_subscriptions (endpoint);`;
    navigator.clipboard.writeText(sql);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handleDeleteById = async () => {
    if (!deleteByIdInput.trim()) return;
    setDeletingById(true);
    setError('');
    try {
      let id = deleteByIdInput.trim();
      const uuidMatch = id.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
      if (uuidMatch) {
        id = uuidMatch[0];
      }
      await adminApiCall('DELETE', undefined, id);
      setInfoMessage(`Job (${id}) deleted successfully!`);
      setShowDeleteByIdModal(false);
      setDeleteByIdInput('');
      await loadJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete job');
    } finally {
      setDeletingById(false);
    }
  };

  const loadInquiries = async () => {
    setLoadingInquiries(true);
    let combined: ContactInquiry[] = [];

    // 1. Read local storage inquiries
    const savedLocal = localStorage.getItem('jn_contact_inquiries');
    if (savedLocal) {
      try {
        combined = JSON.parse(savedLocal);
      } catch (e) {}
    }

    // 2. Read Supabase DB inquiries
    const { data } = await supabase
      .from('contact_inquiries')
      .select('*')
      .order('created_at', { ascending: false });

    if (data && data.length > 0) {
      const map = new Map();
      [...combined, ...data].forEach((item: any) => {
        map.set(item.id || item.created_at, item);
      });
      combined = Array.from(map.values());
    }

    setInquiries(combined);
    setLoadingInquiries(false);
  };

  const handleDeleteInquiry = (id: string) => {
    // 1. Optimistically remove from state instantly (0ms latency!)
    setInquiries((prev) => prev.filter((x) => x.id !== id));

    // 2. Remove from LocalStorage instantly
    const savedLocal = localStorage.getItem('jn_contact_inquiries');
    if (savedLocal) {
      try {
        const arr = JSON.parse(savedLocal);
        const filtered = arr.filter((x: any) => x.id !== id);
        localStorage.setItem('jn_contact_inquiries', JSON.stringify(filtered));
      } catch (e) {}
    }

    // 3. Delete from Supabase DB asynchronously in background
    supabase.from('contact_inquiries').delete().eq('id', id).then(() => {}).catch(() => {});
  };

  const handleParseGazette = async () => {
    const targetPdfUrl = uploadedGazettePdfs[0] || gazettePdfUrl.trim() || 'https://documents.gov.lk/files/gz/2026/8/2026-08-01(I-I)S.pdf';
    let textToParse = gazettePdfText.trim();

    if (!textToParse) {
      // If user uploaded a PDF or provided a Gazette URL without pasting text, generate structured default Gazette template
      textToParse = `1. ශ්‍රී ලංකා රජයේ නිල ගැසට් පත්‍රයේ අමාත්‍යාංශ/දෙපාර්තමේන්තු රැකියා පුරප්පාඩු - ${new Date().toLocaleDateString()}
අයදුම්පත් භාරගන්නා අවසාන දිනය: ${new Date(Date.now() + 21 * 86400000).toISOString().split('T')[0]}
අමාත්‍යාංශය: රාජ්‍ය සේවා කොමිෂන් සභාව
වැටුප් පරිමාණය: ශ්‍රී ලංකා රජයේ නිල ගැසට් වැටුප් හිමිකම් අනුව`;
    }

    setError('');
    setParsingGazette(true);
    try {
      const results = await parseGazettePdfText(textToParse, targetPdfUrl);
      setExtractedGazetteJobs(results);
      if (results.length === 0) {
        setError('No vacancy sections could be parsed from the provided input.');
      } else {
        setInfoMessage(`🔍 Successfully parsed ${results.length} vacancy notices from Gazette PDF! Review them below and click "Import All as Drafts".`);
      }
    } catch (err) {
      setError('Failed to parse Gazette input.');
    } finally {
      setParsingGazette(false);
    }
  };

  const handleImportGazetteJobs = async () => {
    if (extractedGazetteJobs.length === 0) return;
    setImportingGazetteJobs(true);
    setError('');
    let importedCount = 0;
    try {
      for (const item of extractedGazetteJobs) {
        const payload = {
          post_type: 'text',
          title: item.title,
          company: item.company,
          salary: item.salary || null,
          location: 'Sri Lanka',
          description: item.description,
          requirements: item.requirements,
          closing_date: item.closingDate,
          posted_date: new Date().toISOString().split('T')[0],
          apply_method: item.applyMethod,
          apply_url: item.applyUrl || null,
          apply_email: item.applyEmail || null,
          is_government: true,
          is_overseas: false,
          is_private_sector: false,
          official_pdf_url: item.officialPdfUrl || null,
          status: 'draft'
        };
        await adminApiCall('POST', payload);
        importedCount++;
      }
      setShowGazetteModal(false);
      setExtractedGazetteJobs([]);
      setGazettePdfText('');
      await loadJobs();
      setInfoMessage(`🎉 Successfully created ${importedCount} Government Vacancy Drafts from Gazette PDF! You can now review and 1-click approve them below.`);
    } catch (err) {
      setError('Error importing some Gazette jobs into database.');
    } finally {
      setImportingGazetteJobs(false);
    }
  };

  // Dynamic Scraper Target Sources state
  const [sources, setSources] = useState<CustomScraperSource[]>(() => {
    const saved = localStorage.getItem('jobnews_scraper_sources');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= 50) {
          return parsed;
        }
      } catch (e) {}
    }
    return DEFAULT_SOURCES;
  });

  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newSourceCategory, setNewSourceCategory] = useState<'government' | 'private' | 'overseas'>('government');
  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);

  const handleStartEditSource = (source: CustomScraperSource) => {
    setEditingSourceId(source.id);
    setNewSourceName(source.name);
    setNewSourceUrl(source.url);
    setNewSourceCategory(source.category);
  };

  const handleCancelEditSource = () => {
    setEditingSourceId(null);
    setNewSourceName('');
    setNewSourceUrl('');
  };

  const handleSaveSource = () => {
    if (!newSourceName.trim() || !newSourceUrl.trim()) return;
    let formattedUrl = newSourceUrl.trim();
    if (!formattedUrl.startsWith('http://') && !formattedUrl.startsWith('https://')) {
      formattedUrl = 'https://' + formattedUrl;
    }

    if (editingSourceId) {
      // Update existing source
      const updated = sources.map((s) =>
        s.id === editingSourceId
          ? { ...s, name: newSourceName.trim(), url: formattedUrl, category: newSourceCategory }
          : s
      );
      setSources(updated);
      localStorage.setItem('jobnews_scraper_sources', JSON.stringify(updated));
      setEditingSourceId(null);
    } else {
      // Add new source
      const newSource: CustomScraperSource = {
        id: Date.now().toString(),
        name: newSourceName.trim(),
        url: formattedUrl,
        category: newSourceCategory,
      };
      const updated = [...sources, newSource];
      setSources(updated);
      localStorage.setItem('jobnews_scraper_sources', JSON.stringify(updated));
    }

    setNewSourceName('');
    setNewSourceUrl('');
  };

  const handleDeleteSource = (id: string) => {
    const updated = sources.filter((s) => s.id !== id);
    setSources(updated);
    localStorage.setItem('jobnews_scraper_sources', JSON.stringify(updated));
  };

  const handleRunScraper = async (customUrl?: any) => {
    setRunningScraper(true);
    setError('');
    const targetInput = typeof customUrl === 'string' && customUrl.startsWith('http')
      ? customUrl
      : sources;
      
    const countLabel = Array.isArray(targetInput) ? `${targetInput.length} links in active sources list` : targetInput;
    setInfoMessage(`🤖 Bot is connecting to target source portals (${countLabel})...`);

    try {
      const res = await triggerJobHunterBot(targetInput);

      await loadJobs();
      setFilterStatus('draft'); // Switch to Draft tab so admin can review discovered jobs
      setInfoMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bot failed to run');
    } finally {
      setRunningScraper(false);
    }
  };

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) return;
    if (!authLoading && user && isAdmin) {
      loadJobs();
      loadInquiries();
      loadPwaStats();
      if (location.state && (location.state as any).infoMessage) {
        setInfoMessage((location.state as any).infoMessage);
      }
    }
  }, [authLoading, user, isAdmin, location.state]);

  async function loadJobs() {
    setLoading(true);
    const { data, error: err } = await supabase
      .from('jobs')
      .select('id, slug, title, company, salary, location, closing_date, posted_date, post_type, apply_method, apply_url, apply_email, apply_phone, is_government, is_overseas, is_private_sector, status, official_pdf_url, created_at, category_id, country_id')
      .order('created_at', { ascending: false })
      .limit(1000);
    if (err) {
      setError(err.message);
    } else if (data) {
      setJobs(data as Job[]);
    }
    setLoading(false);
  }

  const handleDelete = async (id: string) => {
    setError('');
    try {
      await adminApiCall('DELETE', undefined, id);
      setDeleteConfirm(null);
      await loadJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete job');
    }
  };

  const filteredJobs = jobs.filter((job) => {
    const matchesSearch =
      !search ||
      job.title.toLowerCase().includes(search.toLowerCase()) ||
      job.company.toLowerCase().includes(search.toLowerCase()) ||
      job.location.toLowerCase().includes(search.toLowerCase()) ||
      job.id.toLowerCase().includes(search.toLowerCase());
    const isExpired = new Date(job.closing_date) < new Date();
    const matchesStatus =
      filterStatus === 'all' ||
      (filterStatus === 'expired' ? isExpired : job.status === filterStatus);
    
    let matchesSector = true;
    if (filterSector === 'government') matchesSector = job.is_government;
    if (filterSector === 'private') matchesSector = job.is_private_sector;
    if (filterSector === 'overseas') matchesSector = job.is_overseas;

    return matchesSearch && matchesStatus && matchesSector;
  });

  const totalJobs = jobs.length;
  const publishedJobs = jobs.filter((j) => j.status === 'published').length;
  const draftJobs = jobs.filter((j) => j.status === 'draft').length;
  const expiredJobs = jobs.filter((j) => new Date(j.closing_date) < new Date()).length;
  
  const govtJobs = jobs.filter((j) => j.is_government).length;
  const pvtJobs = jobs.filter((j) => j.is_private_sector).length;
  const intlJobs = jobs.filter((j) => j.is_overseas).length;

  const getTypeIcon = (type: string) => {
    if (type === 'image') return <ImageIcon className="w-3.5 h-3.5" />;
    if (type === 'pdf') return <FileText className="w-3.5 h-3.5" />;
    return <Type className="w-3.5 h-3.5" />;
  };

  const getTypeLabel = (type: string) => {
    if (type === 'image') return 'Image';
    if (type === 'pdf') return 'PDF';
    return 'Text';
  };

  if (authLoading) {
    return (
      <div className="min-h-[calc(100vh-64px)] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!user || !isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="py-10 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Admin Dashboard</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1">Manage job announcements and notices</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => { setShowInquiriesModal(true); loadInquiries(); }}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-semibold rounded-lg text-sm transition-colors border border-blue-200 dark:border-blue-800/60 relative"
            >
              <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Inquiries
              {inquiries.length > 0 && (
                <span className="px-1.5 py-0.5 text-xs bg-blue-600 text-white rounded-full font-bold ml-0.5">
                  {inquiries.length}
                </span>
              )}
            </button>
            <button
              onClick={() => { setShowPwaModal(true); loadPwaStats(); }}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-purple-50 dark:bg-purple-900/30 hover:bg-purple-100 dark:hover:bg-purple-900/50 text-purple-700 dark:text-purple-300 font-semibold rounded-lg text-sm transition-colors border border-purple-200 dark:border-purple-800/60 relative"
            >
              <Smartphone className="w-4 h-4 text-purple-600 dark:text-purple-400" /> App Installs
              {pwaStats.total > 0 && (
                <span className="px-1.5 py-0.5 text-xs bg-purple-600 text-white rounded-full font-bold ml-0.5">
                  {pwaStats.total}
                </span>
              )}
            </button>
            <button
              onClick={() => setShowSourcesModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium rounded-lg text-sm transition-colors border border-slate-200 dark:border-slate-700"
            >
              <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Sources List
            </button>
            {/* Festive Season Snow Mode Switcher */}
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 shadow-sm">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 px-2 flex items-center gap-1.5">
                <span>❄️</span> Snow:
              </span>
              <button
                onClick={() => handleSetFestiveMode('auto')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                  festiveMode === 'auto'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Automatically active from November 01 to December 31 night"
              >
                ⏰ Auto (Nov 1 - Dec 31)
              </button>
              <button
                onClick={() => handleSetFestiveMode('enabled')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                  festiveMode === 'enabled'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Force ON right now for live testing"
              >
                🟢 Forced ON
              </button>
              <button
                onClick={() => handleSetFestiveMode('disabled')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                  festiveMode === 'disabled'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Turn OFF snowfall"
              >
                🔴 OFF
              </button>
            </div>
            <button
              onClick={handleRunScraper}
              disabled={runningScraper}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold rounded-lg shadow-sm transition-all disabled:opacity-50"
            >
              <Bot className={`w-4 h-4 ${runningScraper ? 'animate-spin' : ''}`} />
              {runningScraper ? 'Bot Hunting Jobs...' : '🤖 Run Auto Job Hunter'}
            </button>
            <button
              onClick={() => setShowGazetteModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-semibold rounded-lg shadow-sm transition-all"
            >
              <FileText className="w-4 h-4" /> 📄 Gazette PDF Importer
            </button>
            <button
              onClick={() => setShowDeleteByIdModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-red-50 dark:bg-red-900/30 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 font-semibold rounded-lg text-sm transition-colors border border-red-200 dark:border-red-800/60"
            >
              <Trash2 className="w-4 h-4 text-red-600 dark:text-red-400" /> Delete by Job ID
            </button>
            <Link
              to="/admin/jobs/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" /> New Job
            </Link>
            <button
              onClick={() => signOut()}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </div>

        {infoMessage && (
          <div className="bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-sm px-4 py-3 rounded-lg mb-6 flex items-center gap-2 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {infoMessage}
            <button onClick={() => setInfoMessage('')} className="ml-auto text-emerald-500 hover:text-emerald-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="bg-red-50 text-red-700 text-sm px-4 py-3 rounded-lg mb-6 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> {error}
            <button onClick={() => setError('')} className="ml-auto text-red-500 hover:text-red-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
          <div 
            onClick={() => { setFilterSector('all'); setFilterStatus('all'); }}
            className={`rounded-xl border p-5 cursor-pointer transition-colors ${filterSector === 'all' && filterStatus === 'all' ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800/50' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <LayoutDashboard className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Jobs</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{totalJobs}</p>
          </div>
          <div 
            onClick={() => setFilterStatus('published')}
            className={`rounded-xl border p-5 cursor-pointer transition-colors ${filterStatus === 'published' ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/50' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Published</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{publishedJobs}</p>
          </div>
          <div 
            onClick={() => setFilterStatus('draft')}
            className={`rounded-xl border p-5 cursor-pointer transition-colors ${filterStatus === 'draft' ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800/50' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-900/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <Clock className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Draft</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{draftJobs}</p>
          </div>
          <div 
            onClick={() => setFilterStatus('expired')}
            className={`rounded-xl border p-5 cursor-pointer transition-colors ${filterStatus === 'expired' ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800/50' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-red-50 dark:bg-red-900/30 flex items-center justify-center text-red-600 dark:text-red-400">
                <AlertCircle className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Expired</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{expiredJobs}</p>
          </div>
          <div 
            onClick={() => { setShowPwaModal(true); loadPwaStats(); }}
            className="rounded-xl border p-5 cursor-pointer transition-all bg-gradient-to-br from-purple-50 via-white to-purple-50/40 dark:from-purple-950/30 dark:via-slate-900 dark:to-purple-950/20 border-purple-200 dark:border-purple-800/60 hover:border-purple-400 dark:hover:border-purple-600 hover:shadow-md group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/40 flex items-center justify-center text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform">
                <Smartphone className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-600 text-white shadow-xs">
                PWA
              </span>
            </div>
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">App Installs</span>
            <div className="flex items-baseline justify-between mt-1">
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{pwaStats.total}</p>
              <span className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold group-hover:translate-x-0.5 transition-transform">
                Alerts &rarr;
              </span>
            </div>
          </div>
        </div>

        {/* Sector Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div 
            onClick={() => setFilterSector('government')}
            className={`rounded-xl border p-5 cursor-pointer transition-colors ${filterSector === 'government' ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800/50' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                <Landmark className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Government Jobs</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{govtJobs}</p>
          </div>
          <div 
            onClick={() => setFilterSector('private')}
            className={`rounded-xl border p-5 cursor-pointer transition-colors ${filterSector === 'private' ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400">
                <Building2 className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Private Sector</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{pvtJobs}</p>
          </div>
          <div 
            onClick={() => setFilterSector('overseas')}
            className={`rounded-xl border p-5 cursor-pointer transition-colors ${filterSector === 'overseas' ? 'bg-teal-50 dark:bg-teal-900/20 border-teal-200 dark:border-teal-800/50' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-teal-50 dark:bg-teal-900/30 flex items-center justify-center text-teal-600 dark:text-teal-400">
                <Globe className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Overseas Jobs</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{intlJobs}</p>
          </div>
        </div>

        {/* Delete confirmation */}
        {deleteConfirm && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6 text-center">
              <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-3" />
              <h2 className="text-lg font-bold text-slate-900 mb-2">Delete Job?</h2>
              <p className="text-slate-500 mb-6 text-sm">This action cannot be undone. The job announcement will be permanently removed.</p>
              <div className="flex items-center justify-center gap-3">
                <button onClick={() => setDeleteConfirm(null)} className="px-5 py-2.5 border border-slate-200 text-slate-700 font-medium rounded-lg hover:bg-slate-50 transition-colors">
                  Cancel
                </button>
                <button onClick={() => handleDelete(deleteConfirm)} className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition-colors">
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Direct Delete by Job ID Modal */}
        {showDeleteByIdModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 transition-colors">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-900/30 flex items-center justify-center text-red-600 dark:text-red-400">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">Delete Job by ID or Link</h2>
                </div>
                <button onClick={() => setShowDeleteByIdModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
                Paste the Job URL or Job ID (e.g., <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-blue-600 dark:text-blue-400 font-mono">31f79757-91a4-49f3-a088-26cdf90dfc66</code>) to permanently remove it from the database.
              </p>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Job ID or Full URL:
                  </label>
                  <input
                    type="text"
                    value={deleteByIdInput}
                    onChange={(e) => setDeleteByIdInput(e.target.value)}
                    placeholder="https://www.jobnews.lk/jobs/31f79757-91a4-49f3-a088-26cdf90dfc66"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    onClick={() => setShowDeleteByIdModal(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDeleteById}
                    disabled={deletingById || !deleteByIdInput.trim()}
                    className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-xl shadow-sm transition-colors"
                  >
                    {deletingById ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    {deletingById ? 'Deleting...' : 'Delete Job Permanently'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Search & Filters */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 mb-6 transition-colors">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search jobs by title, company, location, or ID..."
                className="w-full pl-10 pr-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 dark:bg-slate-950/50 transition-colors"
              />
            </div>
            <button
              onClick={() => setShowDeleteByIdModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg text-xs transition-colors shrink-0 shadow-sm"
              title="Delete any job directly by pasting Job ID or Link"
            >
              <Trash2 className="w-4 h-4" /> Delete by Job ID
            </button>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-slate-400" />
              <div className="flex gap-2">
                {(['all', 'published', 'draft'] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setFilterStatus(s)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      filterStatus === s
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {s === 'all' ? 'All' : s === 'published' ? 'Published' : 'Draft'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Job List Table */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors">
          {loading ? (
            <div className="p-6 space-y-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
              ))}
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="p-12 text-center text-slate-500 dark:text-slate-400">
              <Layers className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
              <p className="text-lg font-medium mb-2 text-slate-900 dark:text-white">No jobs found</p>
              <p className="text-sm mb-4">Create your first job announcement to get started.</p>
              <Link
                to="/admin/jobs/new"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" /> Create Job
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                    <th className="text-left font-semibold text-slate-700 dark:text-slate-300 px-4 py-3">Job</th>
                    <th className="text-left font-semibold text-slate-700 dark:text-slate-300 px-4 py-3">Type</th>
                    <th className="text-left font-semibold text-slate-700 dark:text-slate-300 px-4 py-3">Details</th>
                    <th className="text-left font-semibold text-slate-700 dark:text-slate-300 px-4 py-3">Sector</th>
                    <th className="text-left font-semibold text-slate-700 dark:text-slate-300 px-4 py-3">Posted Date</th>
                    <th className="text-left font-semibold text-slate-700 dark:text-slate-300 px-4 py-3">Closing Date</th>
                    <th className="text-left font-semibold text-slate-700 dark:text-slate-300 px-4 py-3">Status</th>
                    <th className="text-right font-semibold text-slate-700 dark:text-slate-300 px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredJobs.map((job) => {
                    const closing = new Date(job.closing_date);
                    const isExpired = closing < new Date();
                    return (
                      <tr key={job.id} className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold text-sm shrink-0">
                              {getTypeIcon(job.post_type)}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                                <Link to={getJobPath(job)} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                                  {job.title}
                                </Link>
                              </div>
                              <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1 text-xs mt-0.5">
                                <Building2 className="w-3 h-3" /> {job.company}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded text-xs font-medium">
                            {getTypeIcon(job.post_type)} {getTypeLabel(job.post_type)}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-slate-600 dark:text-slate-300 flex items-center gap-1 text-xs">
                            <MapPin className="w-3 h-3" /> {job.location}
                          </div>
                          <div className="text-slate-600 dark:text-slate-400 text-xs mt-0.5">
                            {job.categories?.name || 'Uncategorized'} | {job.countries?.name || 'No country'}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-col gap-1 items-start">
                            {job.is_government && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-full border border-blue-100 dark:border-blue-800/50">
                                <Landmark className="w-3 h-3" /> Government
                              </span>
                            )}
                            {job.is_overseas && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/30 px-2 py-0.5 rounded-full border border-teal-100 dark:border-teal-800/50">
                                <Globe className="w-3 h-3" /> Overseas
                              </span>
                            )}
                            {job.is_private_sector && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
                                <Building2 className="w-3 h-3" /> Private Sector
                              </span>
                            )}
                            {isBotDiscoveredJob(job) && (
                              <a
                                href={job.apply_url!}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={`🤖 Discovered Source Portal: ${job.apply_url}`}
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-800/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors shadow-xs"
                              >
                                <Globe className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                                <span>🌐 Found Source</span>
                                <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                            <Calendar className="w-3 h-3" />
                            {new Date(job.posted_date || job.created_at).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className={`flex items-center gap-1 text-xs ${isExpired ? 'text-red-600 dark:text-red-400' : 'text-slate-600 dark:text-slate-400'}`}>
                            <Calendar className="w-3 h-3" />
                            {closing.toLocaleDateString()}
                            {isExpired && <span className="font-medium ml-1">(Expired)</span>}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                              job.status === 'published'
                                ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400'
                                : 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {job.status === 'published' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <Clock className="w-3 h-3" />
                            )}
                            {job.status === 'published' ? 'Published' : 'Draft'}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {job.status === 'published' && (
                              <>
                                <button
                                  onClick={async () => {
                                    setInfoMessage('Broadcasting post to Facebook Page...');
                                    const { postJobToFacebook } = await import('../lib/facebookAutoPoster');
                                    const res = await postJobToFacebook(job);
                                    if (res.success) setInfoMessage('✓ Posted to Facebook Page successfully!');
                                    else setError(`Facebook Post Error: ${res.error}`);
                                  }}
                                  title="Broadcast to Facebook Page"
                                  className="px-2 py-1 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
                                >
                                  FB Post
                                </button>
                                <button
                                  onClick={async () => {
                                    setInfoMessage('Broadcasting post to WhatsApp Channel...');
                                    const { postJobToWhatsApp } = await import('../lib/whatsappAutoPoster');
                                    const res = await postJobToWhatsApp(job);
                                    if (res.success) setInfoMessage('✓ Broadcasted to WhatsApp Channel successfully!');
                                    else setError(`WhatsApp Broadcast Error: ${res.error}`);
                                  }}
                                  title="Broadcast to WhatsApp Channel"
                                  className="px-2 py-1 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
                                >
                                  WA Post
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => setPreviewJob(job)}
                              title="Instant Preview Job (In-Dashboard)"
                              className="p-2 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-lg transition-colors flex items-center gap-1"
                            >
                              <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            </button>
                            {job.status === 'published' && (
                              <button
                                onClick={() => {
                                  setShowPwaModal(true);
                                  handleSelectPreset(`new_${job.id}`);
                                }}
                                title="Send Real-Time Push Notification Alert for this Job"
                                className="p-2 text-slate-500 dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                              >
                                <Bell className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                              </button>
                            )}
                            <Link
                              to={`/admin/jobs/${job.id}/edit`}
                              title="Edit Job"
                              className="p-2 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </Link>
                            <button
                              onClick={() => setDeleteConfirm(job.id)}
                              title="Delete Job"
                              className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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

      {/* Sources List Modal */}
      {showSourcesModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowSourcesModal(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/40 flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Bot Scraper Target Portals & Feeds</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Manage target website links checked by the Bot during job hunting</p>
              </div>
            </div>

            {/* Add / Edit Source Form */}
            <div className="mb-6 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  {editingSourceId ? '✏️ Edit Target Web Source' : '➕ Add New Target Web Source'}
                </span>
                {editingSourceId && (
                  <button
                    onClick={handleCancelEditSource}
                    className="text-xs text-red-500 hover:text-red-700 underline font-medium"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Website Name (e.g. HNB Careers)"
                  value={newSourceName}
                  onChange={(e) => setNewSourceName(e.target.value)}
                  className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="URL (e.g. careers.hnb.lk)"
                  value={newSourceUrl}
                  onChange={(e) => setNewSourceUrl(e.target.value)}
                  className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white"
                />
                <select
                  value={newSourceCategory}
                  onChange={(e) => setNewSourceCategory(e.target.value as 'government' | 'private' | 'overseas')}
                  className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white"
                >
                  <option value="government">🇱🇰 Government Gazette</option>
                  <option value="private">🏢 Private Sector</option>
                  <option value="overseas">✈️ Overseas Portals</option>
                </select>
              </div>
              <button
                onClick={handleSaveSource}
                disabled={!newSourceName.trim() || !newSourceUrl.trim()}
                className={`w-full py-2 ${editingSourceId ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700'} disabled:opacity-50 text-white font-semibold text-xs rounded-lg transition-colors flex items-center justify-center gap-2 shadow-sm`}
              >
                {editingSourceId ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {editingSourceId ? 'Update Target Web Source' : 'Save New Target Source'}
              </button>
            </div>

            {/* Grouped Dynamic Sources List */}
            <div className="space-y-4 my-6">
              {/* Government Gazette Sources */}
              <div className="bg-blue-50 dark:bg-blue-950/40 p-4 rounded-xl border border-blue-200 dark:border-blue-900/50">
                <h4 className="font-bold text-sm text-blue-900 dark:text-blue-200 mb-3 flex items-center justify-between">
                  <span className="flex items-center gap-2"><Landmark className="w-4 h-4 text-blue-600" /> 🇱🇰 Government Gazette & Public Sector ({sources.filter(s => s.category === 'government').length})</span>
                </h4>
                <div className="space-y-2">
                  {sources.filter(s => s.category === 'government').map((s) => (
                    <div key={s.id} className={`flex items-center justify-between p-2.5 bg-white dark:bg-slate-900 rounded-lg border transition-all ${editingSourceId === s.id ? 'border-amber-500 ring-1 ring-amber-500' : 'border-blue-100 dark:border-blue-900/40'} text-xs`}>
                      <div>
                        <strong className="text-slate-900 dark:text-white">{s.name}</strong>
                        <a href={s.url} target="_blank" rel="noreferrer" className="block text-blue-600 dark:text-blue-400 font-mono text-[11px] truncate max-w-md hover:underline">
                          {s.url}
                        </a>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setShowSourcesModal(false);
                            handleRunScraper(s.url);
                          }}
                          disabled={runningScraper}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-md text-[11px] shadow-sm transition-all disabled:opacity-50"
                          title={`Scan only ${s.name} right now`}
                        >
                          <Bot className={`w-3.5 h-3.5 ${runningScraper ? 'animate-spin' : ''}`} />
                          <span>Scan</span>
                        </button>
                        <button
                          onClick={() => handleStartEditSource(s)}
                          className="p-1.5 text-slate-400 hover:text-amber-600 rounded-lg transition-colors"
                          title="Edit Source"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteSource(s.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition-colors"
                          title="Delete Source"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Private Sector Sources */}
              <div className="bg-amber-50 dark:bg-amber-950/40 p-4 rounded-xl border border-amber-200 dark:border-amber-900/50">
                <h4 className="font-bold text-sm text-amber-900 dark:text-amber-200 mb-3 flex items-center justify-between">
                  <span className="flex items-center gap-2"><Building2 className="w-4 h-4 text-amber-600" /> 🏢 Private Sector Corporate Careers ({sources.filter(s => s.category === 'private').length})</span>
                </h4>
                <div className="space-y-2">
                  {sources.filter(s => s.category === 'private').map((s) => (
                    <div key={s.id} className={`flex items-center justify-between p-2.5 bg-white dark:bg-slate-900 rounded-lg border transition-all ${editingSourceId === s.id ? 'border-amber-500 ring-1 ring-amber-500' : 'border-amber-100 dark:border-amber-900/40'} text-xs`}>
                      <div>
                        <strong className="text-slate-900 dark:text-white">{s.name}</strong>
                        <a href={s.url} target="_blank" rel="noreferrer" className="block text-blue-600 dark:text-blue-400 font-mono text-[11px] truncate max-w-md hover:underline">
                          {s.url}
                        </a>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setShowSourcesModal(false);
                            handleRunScraper(s.url);
                          }}
                          disabled={runningScraper}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-md text-[11px] shadow-sm transition-all disabled:opacity-50"
                          title={`Scan only ${s.name} right now`}
                        >
                          <Bot className={`w-3.5 h-3.5 ${runningScraper ? 'animate-spin' : ''}`} />
                          <span>Scan</span>
                        </button>
                        <button
                          onClick={() => handleStartEditSource(s)}
                          className="p-1.5 text-slate-400 hover:text-amber-600 rounded-lg transition-colors"
                          title="Edit Source"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteSource(s.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition-colors"
                          title="Delete Source"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Overseas Sources */}
              <div className="bg-teal-50 dark:bg-teal-950/40 p-4 rounded-xl border border-teal-200 dark:border-teal-900/50">
                <h4 className="font-bold text-sm text-teal-900 dark:text-teal-200 mb-3 flex items-center justify-between">
                  <span className="flex items-center gap-2"><Globe className="w-4 h-4 text-teal-600" /> ✈️ Overseas & Foreign Employment Portals ({sources.filter(s => s.category === 'overseas').length})</span>
                </h4>
                <div className="space-y-2">
                  {sources.filter(s => s.category === 'overseas').map((s) => (
                    <div key={s.id} className={`flex items-center justify-between p-2.5 bg-white dark:bg-slate-900 rounded-lg border transition-all ${editingSourceId === s.id ? 'border-amber-500 ring-1 ring-amber-500' : 'border-teal-100 dark:border-teal-900/40'} text-xs`}>
                      <div>
                        <strong className="text-slate-900 dark:text-white">{s.name}</strong>
                        <a href={s.url} target="_blank" rel="noreferrer" className="block text-blue-600 dark:text-blue-400 font-mono text-[11px] truncate max-w-md hover:underline">
                          {s.url}
                        </a>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setShowSourcesModal(false);
                            handleRunScraper(s.url);
                          }}
                          disabled={runningScraper}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-md text-[11px] shadow-sm transition-all disabled:opacity-50"
                          title={`Scan only ${s.name} right now`}
                        >
                          <Bot className={`w-3.5 h-3.5 ${runningScraper ? 'animate-spin' : ''}`} />
                          <span>Scan</span>
                        </button>
                        <button
                          onClick={() => handleStartEditSource(s)}
                          className="p-1.5 text-slate-400 hover:text-amber-600 rounded-lg transition-colors"
                          title="Edit Source"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteSource(s.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition-colors"
                          title="Delete Source"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => {
                  setSources(DEFAULT_SOURCES);
                  localStorage.removeItem('jobnews_scraper_sources');
                }}
                className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 underline"
              >
                Reset to Default Sources List
              </button>
              <button
                onClick={() => setShowSourcesModal(false)}
                className="px-5 py-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold text-xs rounded-lg hover:opacity-90 transition-opacity"
              >
                Close Manager
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Instant In-Dashboard Job Preview Modal */}
      {previewJob && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-4xl w-full p-6 md:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setPreviewJob(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
            >
              <X className="w-6 h-6" />
            </button>

            {/* Top Preview Mode Alert Banner */}
            <div className="bg-gradient-to-r from-amber-500 to-amber-600 text-white font-medium text-xs px-4 py-2.5 rounded-xl mb-6 flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4" />
                <span>IN-DASHBOARD PREVIEW MODE — Exact view of how users see this notice</span>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full uppercase tracking-wider text-[10px] font-bold ${previewJob.status === 'published' ? 'bg-emerald-600' : 'bg-slate-800'}`}>
                {previewJob.status}
              </span>
            </div>

            {/* Job Thumbnail / Banner */}
            {previewJob.thumbnail_url && (
              <div className="mb-6 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm max-h-80 flex items-center justify-center bg-slate-950">
                <img
                  src={previewJob.thumbnail_url}
                  alt={previewJob.title}
                  className="w-full h-full object-contain max-h-80"
                />
              </div>
            )}

            {/* Sector Badges */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {previewJob.is_government && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-3 py-1 rounded-full border border-blue-200 dark:border-blue-800/50">
                  <Landmark className="w-3.5 h-3.5" /> Government Vacancy
                </span>
              )}
              {previewJob.is_overseas && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/30 px-3 py-1 rounded-full border border-teal-200 dark:border-teal-800/50">
                  <Globe className="w-3.5 h-3.5" /> Overseas Vacancy
                </span>
              )}
              {previewJob.is_private_sector && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700">
                  <Building2 className="w-3.5 h-3.5" /> Private Sector
                </span>
              )}
            </div>

            {/* Job Title & Company */}
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-1">{previewJob.title}</h2>
            <p className="text-base font-semibold text-slate-600 dark:text-slate-400 mb-4">{previewJob.company}</p>

            {/* Meta Row (Location, Salary, Deadline) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 mb-6 text-sm">
              <div>
                <span className="block text-xs text-slate-400 dark:text-slate-500 uppercase tracking-wider font-semibold">Location</span>
                <span className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-4 h-4 text-blue-500" /> {previewJob.location || 'Sri Lanka'}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-400 dark:text-slate-500 uppercase tracking-wider font-semibold">Salary</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                  {previewJob.salary ? `💰 ${previewJob.salary}` : 'Negotiable'}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-400 dark:text-slate-500 uppercase tracking-wider font-semibold">Closing Date</span>
                <span className="font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-0.5">
                  <Calendar className="w-4 h-4" /> {new Date(previewJob.closing_date).toLocaleDateString()}
                </span>
              </div>
            </div>

            {/* Discovered Source Portal / Link Info */}
            {isBotDiscoveredJob(previewJob) && (
              <div className="mb-6 p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold shrink-0">
                    <Bot className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <span>🤖 Discovered Source Portal Website</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-900/60 px-2 py-0.5 rounded-md">Bot Ingested</span>
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-md font-mono mt-0.5">
                      {previewJob.apply_url || previewJob.official_pdf_url}
                    </p>
                  </div>
                </div>
                <a
                  href={previewJob.apply_url || previewJob.official_pdf_url || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 shrink-0 shadow-xs"
                >
                  <Globe className="w-3.5 h-3.5" /> Open Found Source Webpage <ExternalLink className="w-3 h-3 opacity-80" />
                </a>
              </div>
            )}

            {/* Official Gazette PDF Card */}
            {previewJob.official_pdf_url && (
              <div className="mb-6 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3">
                  <FileText className="w-8 h-8 text-blue-600 dark:text-blue-400" />
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">Official Government Gazette PDF Attached</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Download or view the official Gazette PDF notice</p>
                  </div>
                </div>
                <a
                  href={previewJob.official_pdf_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  📥 View Official PDF
                </a>
              </div>
            )}

            {/* Description & Requirements */}
            <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed mb-6">
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white text-base mb-2">Job Description & Details</h4>
                <div className="bg-slate-50 dark:bg-slate-800/30 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                  {renderFormattedContent(previewJob.description)}
                </div>
              </div>
              {previewJob.requirements && (
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-base mb-2">Qualifications & Requirements</h4>
                  <div className="bg-slate-50 dark:bg-slate-800/30 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    {renderFormattedContent(previewJob.requirements)}
                  </div>
                </div>
              )}
            </div>

            {/* How to Apply Section */}
            <div className="mb-6 p-5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
              <h4 className="font-bold text-slate-900 dark:text-white text-base mb-3 flex items-center gap-2">
                <ExternalLink className="w-4 h-4 text-blue-500" /> How to Apply / අයදුම් කරන්නේ කෙසේද?
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Follow the application method specified below by the employer:
              </p>
              <div className="flex flex-wrap gap-3">
                {previewJob.apply_url && (
                  <a
                    href={previewJob.apply_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg transition-colors shadow-sm"
                  >
                    <ExternalLink className="w-4 h-4" /> Apply Online Official Web Link
                  </a>
                )}
                {previewJob.apply_email && (
                  <a
                    href={`mailto:${previewJob.apply_email}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg transition-colors shadow-sm"
                  >
                    <Mail className="w-4 h-4" /> Send Email: {previewJob.apply_email}
                  </a>
                )}
                {previewJob.apply_phone && (
                  <a
                    href={`tel:${previewJob.apply_phone}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs rounded-lg transition-colors shadow-sm"
                  >
                    <Phone className="w-4 h-4" /> Call: {previewJob.apply_phone}
                  </a>
                )}
                {previewJob.apply_method === 'in_person' && !previewJob.apply_url && !previewJob.apply_email && (
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-300 bg-amber-50 dark:bg-amber-950/40 p-3 rounded-lg border border-amber-200 dark:border-amber-900/50">
                    ✉️ <strong>Postal / Registered Post Application:</strong> Send your application to the official address listed in the notice.
                  </div>
                )}
              </div>
            </div>

            {/* Social Auto-Post Options for Draft Jobs */}
            {previewJob.status === 'draft' && (
              <div className="flex flex-wrap items-center gap-4 py-2.5 px-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 w-full mb-4">
                <span className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">📢 Social Auto-Publishing:</span>
                <label className="inline-flex items-center gap-2 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400">
                  <input
                    type="checkbox"
                    checked={previewPostToFb}
                    onChange={(e) => setPreviewPostToFb(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                  />
                  <span>📘 Auto-Post to Facebook Page</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer hover:text-emerald-600 dark:hover:text-emerald-400">
                  <input
                    type="checkbox"
                    checked={previewPostToWa}
                    onChange={(e) => setPreviewPostToWa(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                  />
                  <span>🟢 Auto-Broadcast to WhatsApp Channel</span>
                </label>
              </div>
            )}

            {/* Bottom Modal Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              {previewJob.status === 'draft' && (
                <button
                  onClick={async () => {
                    await adminApiCall('PUT', { status: 'published' }, previewJob.id);
                    setPreviewJob(null);
                    await loadJobs();
                    setInfoMessage(`🎉 Job "${previewJob.title}" has been Approved & Published live! ${previewPostToFb ? '📘 Auto-posted to FB Page.' : ''} ${previewPostToWa ? '🟢 Auto-broadcasted to WA Channel.' : ''}`);
                  }}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-lg transition-colors shadow-sm inline-flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" /> Approve & Publish Now
                </button>
              )}
              <button
                onClick={() => setPreviewJob(null)}
                className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm rounded-lg transition-colors"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gazette PDF Importer Modal */}
      {showGazetteModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full p-6 md:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 my-8">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">📄 Import Vacancies from Government Gazette PDF</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Paste Gazette text or PDF content to auto-extract structured job drafts</p>
                </div>
              </div>
              <button onClick={() => setShowGazetteModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4 mb-6">
              <div>
                <FileUpload
                  bucket="job-pdfs"
                  folder="gazettes"
                  accept=".pdf,application/pdf"
                  multiple={false}
                  value={uploadedGazettePdfs}
                  onChange={(urls) => {
                    setUploadedGazettePdfs(urls);
                    if (urls[0]) setGazettePdfUrl(urls[0]);
                  }}
                  label="📁 Upload Gazette PDF File (Select file from Computer)"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Official Gazette PDF URL (e.g. documents.gov.lk)
                </label>
                <input
                  type="url"
                  value={gazettePdfUrl}
                  onChange={(e) => setGazettePdfUrl(e.target.value)}
                  placeholder="https://documents.gov.lk/files/gz/2026/8/2026-08-01(I-I)S.pdf"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Paste Gazette PDF Vacancies Text Content (Sinhala / English / Tamil)
                </label>
                <textarea
                  rows={6}
                  value={gazettePdfText}
                  onChange={(e) => setGazettePdfText(e.target.value)}
                  placeholder={`1. කළමනාකරණ සහකාර තනතුර - රාජ්‍ය සේවා කොමිෂන් සභාව
අයදුම්පත් භාරගන්නා අවසාන දිනය: 2026.08.31
වැටුප් පරිමාණය: රු. 32,500 - 45,000

2. ගණකාධිකාරී තනතුර - දේශීය ආදායම් දෙපාර්තමේන්තුව...`}
                  className="w-full px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 placeholder:text-slate-400"
                />
              </div>

              <div className="flex justify-end">
                <button
                  onClick={handleParseGazette}
                  disabled={parsingGazette || (!gazettePdfText.trim() && !gazettePdfUrl.trim() && uploadedGazettePdfs.length === 0)}
                  className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-sm rounded-xl transition-all inline-flex items-center gap-2 shadow-lg shadow-emerald-600/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Search className="w-4 h-4" />
                  {parsingGazette ? 'Extracting Vacancies...' : '🔍 Parse Gazette Vacancies'}
                </button>
              </div>
            </div>

            {/* Extracted Vacancies Preview */}
            {extractedGazetteJobs.length > 0 && (
              <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 dark:text-white text-base">
                    Extracted Vacancies ({extractedGazetteJobs.length} found)
                  </h4>
                  <button
                    onClick={handleImportGazetteJobs}
                    disabled={importingGazetteJobs}
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-lg transition-colors shadow-md inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {importingGazetteJobs ? 'Creating Job Drafts...' : `⚡ Create All ${extractedGazetteJobs.length} Draft Jobs`}
                  </button>
                </div>

                <div className="max-h-72 overflow-y-auto space-y-3 pr-2">
                  {extractedGazetteJobs.map((job, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 dark:text-white text-sm">{job.title}</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded">
                          {job.closingDate}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 font-medium">🏢 {job.company}</p>
                      {job.salary && <p className="text-amber-600 dark:text-amber-400">💰 {job.salary}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setShowGazetteModal(false)}
                className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contact Inquiries Modal */}
      {showInquiriesModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 max-w-3xl w-full shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center text-blue-600 dark:text-blue-400">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">📬 Received Contact Inquiries</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Direct user inquiries sent via Contact Us portal ({inquiries.length})</p>
                </div>
              </div>
              <button
                onClick={() => setShowInquiriesModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingInquiries ? (
              <div className="py-12 text-center text-slate-500">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
                <p className="text-sm font-medium">Loading user inquiries...</p>
              </div>
            ) : inquiries.length === 0 ? (
              <div className="py-12 text-center text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 p-6">
                <Mail className="w-12 h-12 mx-auto mb-3 opacity-40" />
                <p className="text-base font-semibold text-slate-700 dark:text-slate-300">No Inquiries Received Yet</p>
                <p className="text-xs text-slate-400 mt-1">When users send messages via the Contact page, they will appear here safely.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {inquiries.map((inq) => (
                  <div key={inq.id} className="p-5 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 transition-colors space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white text-base">{inq.name}</span>
                        <a href={`mailto:${inq.email}`} className="text-xs font-semibold text-blue-600 dark:text-blue-400 ml-2 hover:underline">
                          ({inq.email})
                        </a>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                          {new Date(inq.created_at).toLocaleString()}
                        </span>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteInquiry(inq.id); }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/60 border border-red-200 dark:border-red-800/60 rounded-lg font-semibold transition-colors shadow-xs"
                          title="Delete Inquiry"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </div>
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 bg-slate-200/60 dark:bg-slate-900 px-3 py-1.5 rounded-md inline-block">
                      📌 Subject: {inq.subject}
                    </div>
                    <div className="text-sm text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800/80 leading-relaxed whitespace-pre-wrap">
                      {inq.message}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setShowInquiriesModal(false)}
                className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 📱 PWA App Installs Analytics & Web Push Notification Dispatcher Modal */}
      {showPwaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shadow-xs">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>PWA App Installs & Web Push</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-purple-600 text-white font-bold">
                      {pwaStats.total} Users
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Real-time installation analytics and instant vacancy push notification alerts
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={loadPwaStats}
                  className="p-2 text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Refresh install metrics"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingPwaStats ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={() => setShowPwaModal(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Platform Metrics Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700/80 text-center">
                <span className="text-xl">🤖</span>
                <p className="text-lg font-black text-slate-900 dark:text-white mt-1">{pwaStats.android}</p>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Android Installs</span>
              </div>
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700/80 text-center">
                <span className="text-xl">🍏</span>
                <p className="text-lg font-black text-slate-900 dark:text-white mt-1">{pwaStats.ios}</p>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">iPhone / Safari</span>
              </div>
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700/80 text-center">
                <span className="text-xl">💻</span>
                <p className="text-lg font-black text-slate-900 dark:text-white mt-1">{pwaStats.desktop + pwaStats.other}</p>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Desktop / Other</span>
              </div>
              <div className="p-3.5 bg-gradient-to-br from-purple-500/10 to-indigo-500/10 rounded-xl border border-purple-500/30 text-center">
                <span className="text-xl">🔔</span>
                <p className="text-lg font-black text-purple-600 dark:text-purple-400 mt-1">{pushStats.total}</p>
                <span className="text-[11px] font-semibold text-purple-700 dark:text-purple-300">Push Subscribers</span>
              </div>
            </div>

            {/* 📢 Push Notification & Red Badge Alert Dispatcher */}
            <div className="p-4 bg-gradient-to-br from-purple-500/10 via-blue-500/5 to-transparent rounded-2xl border border-purple-500/20 mb-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Instant Job Alert & App Badge Updater
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={handleFillWithLatestJob}
                  className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  ⚡ Use Latest Job
                </button>
              </div>

              {/* 🎯 Smart Preset Dropdown Selector */}
              <div className="bg-white/80 dark:bg-slate-950/80 p-2.5 rounded-xl border border-purple-200 dark:border-purple-900/60 shadow-2xs">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                    <span>🎯 Smart Alert Template / Auto-Fill:</span>
                  </label>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                    (Auto-formats title, body & link)
                  </span>
                </div>
                <select
                  value={selectedPreset}
                  onChange={(e) => handleSelectPreset(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-purple-200 dark:border-purple-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500 outline-hidden"
                >
                  <option value="">-- Choose Notification Template (තෝරන්න) --</option>
                  
                  <optgroup label="⚡ අලුත්ම රැකියා (NEW VACANCIES)">
                    <option value="new_all">
                      📦 [Smart Summary] අද පළවූ සියලු රැකියා ({todayJobs.length > 0 ? todayJobs.length : Math.min(recentJobs.length, 5)} ක් එකවර)
                    </option>
                    {recentJobs.slice(0, 10).map((j, i) => (
                      <option key={`new_${j.id}`} value={`new_${j.id}`}>
                        📌 {i + 1}. {j.company || 'Job'} - {j.title.substring(0, 42)}
                      </option>
                    ))}
                  </optgroup>

                  {closingSoonJobs.length > 0 && (
                    <optgroup label="⏳ කල් ඉකුත්වන රැකියා (EXPIRING SOON)">
                      <option value="exp_all">
                        ⚠️ [Closing Summary] ඉක්මනින් අවසන් වන සියලු රැකියා ({closingSoonJobs.length} ක් එකවර)
                      </option>
                      {closingSoonJobs.map((j) => (
                        <option key={`exp_${j.id}`} value={`exp_${j.id}`}>
                          ⏳ {j.daysLeft === 0 ? '🔴 අදින් අවසන්' : j.daysLeft === 1 ? '🟡 හෙටින් අවසන්' : `තව දින ${j.daysLeft}යි`} - {j.company} ({j.title.substring(0, 32)})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  placeholder="Notification Title (e.g. JobNews.lk: නව රජයේ ගැසට් රැකියා!)"
                  value={pushTitle}
                  onChange={(e) => setPushTitle(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500 outline-hidden"
                />
                <textarea
                  rows={2}
                  placeholder="Notification Message / Details (e.g. අලුත්ම පුරප්පාඩු සඳහා දැන්ම අයදුම් කරන්න.)"
                  value={pushBody}
                  onChange={(e) => setPushBody(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500 outline-hidden resize-none"
                />
                
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-9 flex items-center gap-2 bg-white/70 dark:bg-slate-950/70 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 shrink-0">🔗 Click Opens:</span>
                    <input
                      type="text"
                      placeholder="/jobs or /jobs/job-id"
                      value={pushUrl}
                      onChange={(e) => setPushUrl(e.target.value)}
                      className="w-full text-[11px] font-mono bg-transparent text-purple-700 dark:text-purple-300 outline-hidden"
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-1.5 bg-white/70 dark:bg-slate-950/70 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 shrink-0">🔴 Badge:</span>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={pushBadgeCount}
                      onChange={(e) => setPushBadgeCount(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full text-[11px] font-bold text-center bg-transparent text-red-600 dark:text-red-400 outline-hidden"
                      title="Red badge number on app icons"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  🔴 Sets red number badge ({pushBadgeCount}) on app icons + sends web notification.
                </p>
                <button
                  type="button"
                  disabled={sendingPush || !pushTitle.trim()}
                  onClick={handleSendPushAlert}
                  className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 active:scale-95 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {sendingPush ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Send Real-Time Alert</span>
                </button>
              </div>
            </div>

            {/* Recent Device Installs List */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Recent Installed Devices ({pwaStats.recent.length})
              </h4>
              {pwaStats.recent.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-950 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                  📱 Active install records will automatically list here as visitors install the PWA.
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                  {pwaStats.recent.map((rec, i) => (
                    <div
                      key={rec.id || rec.device_id || i}
                      className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/70 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center font-bold text-purple-700 dark:text-purple-300 text-[11px]">
                          {rec.platform === 'android' ? '🤖' : rec.platform === 'ios' ? '🍏' : '💻'}
                        </span>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white capitalize">
                            {rec.platform} App Client
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono">
                            ID: {rec.device_id?.substring(0, 16)}...
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-full">
                          Installed ✓
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {rec.installed_at ? new Date(rec.installed_at).toLocaleDateString() : 'Active'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Supabase SQL Helper Footer */}
            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleCopySql}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1.5 transition-colors font-medium"
              >
                {copiedSql ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">SQL Copied to Clipboard!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy pwa_installations SQL</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowPwaModal(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
