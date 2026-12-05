import { Link } from 'react-router-dom';
import { Newspaper, ArrowRight, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Footer() {
  const { user } = useAuth();

  return (
    <footer className="bg-slate-900 dark:bg-black text-slate-300 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
                <Newspaper className="w-4 h-4 text-white" />
              </div>
              <span className="text-lg font-bold text-white">JobNews.lk</span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm mb-4">
              Your trusted source for official job vacancy announcements. Browse government, private sector, and overseas job notices from verified employers.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 mb-4">
              <a
                href="https://whatsapp.com/channel/0029Vb8F3lw42DcjuB8vvQ1y"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm"
              >
                <MessageCircle className="w-4 h-4 fill-white" /> WhatsApp Channel 💚
              </a>
              <a
                href="https://facebook.com/profile.php?id=61593547437825"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
                Facebook Page 💙
              </a>
              <a
                href="https://www.linkedin.com/company/143933279"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-xl transition-all shadow-sm"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
                </svg>
                LinkedIn Page 💼
              </a>
            </div>
          </div>
          <div>
            <h3 className="text-white font-semibold text-sm mb-4 uppercase tracking-wider">Quick Links</h3>
            <div className="flex flex-col gap-2.5">
              <Link to="/" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1">Home</Link>
              <Link to="/jobs" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1">Latest Jobs</Link>
              <Link to="/government-jobs" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1">Government Jobs</Link>
              <Link to="/private-jobs" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1">Private Sector Jobs</Link>
              <Link to="/overseas-jobs" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1">Overseas Jobs</Link>
              <Link to="/career-guides" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1">Career Guides</Link>
              <Link to="/create-cv" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1">Smart CV Builder</Link>
              <Link to="/about" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1">About Us</Link>
              <Link to="/contact" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1">Contact Support</Link>
            </div>
          </div>
          <div>
            <h3 className="text-white font-semibold text-sm mb-4 uppercase tracking-wider">Legal & Policies</h3>
            <div className="flex flex-col gap-2.5">
              <Link to="/privacy-policy" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1">Privacy Policy</Link>
              <Link to="/terms" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1">Terms & Disclaimer</Link>
              {user && (
                <Link to="/admin/login" className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1 mt-2 pt-2 border-t border-slate-800">Admin Dashboard</Link>
              )}
            </div>
          </div>
        </div>
        <div className="border-t border-slate-800 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <p>© {new Date().getFullYear()} JobNews.lk. All rights reserved. Independent job vacancy announcements portal.</p>
          <div className="flex items-center gap-6 text-xs">
            <Link to="/privacy-policy" className="hover:text-slate-400 transition-colors">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-slate-400 transition-colors">Terms of Service</Link>
            <Link to="/contact" className="hover:text-slate-400 transition-colors">Contact Us</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
