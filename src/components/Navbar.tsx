import { Link, useLocation } from 'react-router-dom';
import { Briefcase, Menu, X, Newspaper, Shield, LogOut, Sun, Moon, Search, MessageCircle, Heart, FileText, Sparkles, Smartphone } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSavedJobs } from '../hooks/useSavedJobs';
import { useUnreadJobsBadge } from '../lib/appBadgeService';
export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { user, isAdmin, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { count: savedCount } = useSavedJobs();
  const { unreadCount } = useUnreadJobsBadge();

  useEffect(() => {
    const checkStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;
    setIsStandalone(checkStandalone);
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location]);

  const navLinkClass = (path: string) => {
    const isActive = location.pathname === path;
    return `text-sm font-medium whitespace-nowrap transition-colors ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400'}`;
  };

  return (
    <nav className={`bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors duration-200 ${scrolled ? 'shadow-sm' : ''}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2 sm:gap-3 transition-opacity hover:opacity-90 flex-shrink-0 mr-2">
            <div className="relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-blue-600 to-blue-800 shadow-lg shadow-blue-500/20 flex-shrink-0">
              <Briefcase className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-white" strokeWidth={2.2} />
              <div className="absolute -bottom-1 -right-1 sm:-bottom-1.5 sm:-right-1.5 w-4.5 h-4.5 sm:w-5 sm:h-5 bg-amber-500 rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center shadow-sm">
                <Search className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white" strokeWidth={3} />
              </div>
            </div>
            <div className="flex flex-col justify-center">
              <span className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-none whitespace-nowrap">
                JobNews<span className="text-blue-600 dark:text-blue-400">.lk</span>
              </span>
              <span className="text-[7.5px] sm:text-[8.5px] text-slate-500 dark:text-slate-400 font-bold tracking-[0.16em] sm:tracking-[0.2em] uppercase mt-0.5 sm:mt-1 leading-none whitespace-nowrap">
                Your Career, Our Mission
              </span>
            </div>
          </Link>
          <div className="hidden md:flex items-center gap-2.5 lg:gap-4.5">
            <Link to="/" className={navLinkClass('/')}>Home</Link>
            <Link to="/jobs" className={`${navLinkClass('/jobs')} inline-flex items-center gap-1.5`}>
              Latest Jobs
              {unreadCount > 0 && (
                <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-extrabold bg-red-600 text-white rounded-full min-w-[18px] h-4 shadow-sm animate-pulse">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
            <Link to="/government-jobs" className={navLinkClass('/government-jobs')}>Government</Link>
            <Link to="/private-jobs" className={navLinkClass('/private-jobs')}>Private Sector</Link>
            <Link to="/overseas-jobs" className={navLinkClass('/overseas-jobs')}>Overseas</Link>
            <Link to="/saved-jobs" className={`${navLinkClass('/saved-jobs')} inline-flex items-center gap-1.5 whitespace-nowrap`}>
              Saved Jobs
              {savedCount > 0 && (
                <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-extrabold bg-red-500 text-white rounded-full min-w-[18px] h-4 shadow-sm animate-pulse">
                  {savedCount}
                </span>
              )}
            </Link>

            <Link 
              to="/create-cv" 
              className="px-3.5 py-1.5 bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 hover:from-indigo-500 hover:to-blue-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/50 border border-indigo-400/30 transition-all duration-200 hover:scale-[1.03] active:scale-[0.97] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300 animate-pulse" />
              <span>Create CV</span>
            </Link>
            
            <a
              href="https://whatsapp.com/channel/0029Vb8F3lw42DcjuB8vvQ1y"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl flex items-center gap-1.5 text-xs font-bold shadow-sm transition-all hover:scale-105 active:scale-95"
              title="WhatsApp Channel"
            >
              <MessageCircle className="w-4 h-4 fill-white" /> WhatsApp
            </a>

            <a
              href="https://facebook.com/profile.php?id=61593547437825"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl flex items-center gap-1.5 text-xs font-bold shadow-sm transition-all hover:scale-105 active:scale-95"
              title="Official Facebook Page"
            >
              <svg className="w-4 h-4 fill-current text-white" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
              </svg>
              Facebook
            </a>

            {user && (
              <Link
                to="/admin"
                className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${location.pathname.startsWith('/admin') ? 'text-blue-600 dark:text-blue-400' : 'text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400'}`}
              >
                <Shield className="w-3.5 h-3.5" /> Dashboard
              </Link>
            )}
            {user && !isAdmin && (
              <button
                onClick={() => signOut()}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-red-600 dark:text-slate-300 dark:hover:text-red-400 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" /> Logout
              </button>
            )}
            
            <button 
              onClick={toggleTheme}
              className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
              aria-label="Toggle dark mode"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
          
          <div className="md:hidden flex items-center gap-2 sm:gap-2.5 flex-shrink-0 ml-auto">
            <Link
              to="/create-cv"
              className="w-9 h-9 bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 hover:from-indigo-500 hover:to-blue-500 text-white rounded-xl shadow-md shadow-indigo-600/30 border border-indigo-400/30 inline-flex items-center justify-center transition-all active:scale-95 flex-shrink-0"
              title="Create Free Professional CV"
              aria-label="Create CV"
            >
              <FileText className="w-4.5 h-4.5 text-amber-300 stroke-[2.2]" />
            </Link>
            <button 
              onClick={toggleTheme}
              className="w-9 h-9 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors flex-shrink-0"
              aria-label="Toggle dark mode"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button 
              className="w-9 h-9 inline-flex items-center justify-center text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors flex-shrink-0" 
              onClick={() => setOpen(!open)}
              aria-label="Toggle navigation menu"
            >
              {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
        {open && (
          <div className="md:hidden pb-4 flex flex-col gap-3 border-t border-slate-100 pt-3">
            <Link to="/" className={navLinkClass('/')}>Home</Link>
            <Link to="/jobs" className={`${navLinkClass('/jobs')} inline-flex items-center justify-between`}>
              <span>Latest Jobs</span>
              {unreadCount > 0 && (
                <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-bold bg-red-600 text-white rounded-full">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
            <Link to="/government-jobs" className={navLinkClass('/government-jobs')}>Government Jobs</Link>
            <Link to="/private-jobs" className={navLinkClass('/private-jobs')}>Private Sector</Link>
            <Link to="/overseas-jobs" className={navLinkClass('/overseas-jobs')}>Overseas Jobs</Link>
            <Link to="/career-guides" className={navLinkClass('/career-guides')}>Career Guides</Link>
            <Link 
              to="/create-cv" 
              className="px-4 py-2.5 bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 text-white font-black text-xs rounded-xl shadow-lg shadow-indigo-600/30 border border-indigo-400/30 flex items-center justify-center gap-2 tracking-wide"
            >
              <Sparkles className="w-4 h-4 text-amber-300 fill-amber-300 animate-pulse" /> 
              <span>Create Free Professional CV</span>
            </Link>
            <Link to="/saved-jobs" className={`${navLinkClass('/saved-jobs')} inline-flex items-center justify-between`}>
              <span>Saved Jobs</span>
              {savedCount > 0 && (
                <span className="px-2 py-0.5 text-xs font-bold bg-red-500 text-white rounded-full">
                  {savedCount}
                </span>
              )}
            </Link>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <a
                href="https://whatsapp.com/channel/0029Vb8F3lw42DcjuB8vvQ1y"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold shadow-sm"
              >
                <MessageCircle className="w-4 h-4 fill-white" /> WhatsApp
              </a>
              <a
                href="https://facebook.com/profile.php?id=61593547437825"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold shadow-sm"
              >
                <svg className="w-4 h-4 fill-current text-white" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
                Facebook
              </a>
            </div>

            {!isStandalone && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  window.dispatchEvent(new CustomEvent('open-pwa-install'));
                }}
                className="flex items-center justify-center gap-2 py-2 px-3 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 rounded-xl text-xs font-semibold transition-all border border-blue-200/60 dark:border-blue-800/60 text-left active:scale-[0.99]"
              >
                <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                <span>Add to Home Screen (මුල් තිරයට එක්කරන්න)</span>
              </button>
            )}

            <Link to="/about" className={navLinkClass('/about')}>About</Link>
            <Link to="/contact" className={navLinkClass('/contact')}>Contact</Link>
            {user && (
              <Link to="/admin" className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${location.pathname.startsWith('/admin') ? 'text-blue-600' : 'text-slate-600 hover:text-blue-600'}`}>
                <Shield className="w-3.5 h-3.5" /> Dashboard
              </Link>
            )}
            {user && (
              <button onClick={() => signOut()} className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 hover:text-red-700 text-left">
                <LogOut className="w-3.5 h-3.5" /> Logout
              </button>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
