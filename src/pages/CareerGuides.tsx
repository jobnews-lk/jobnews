import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Landmark, FileCheck, Globe, Award, ShieldCheck, Briefcase, ChevronDown, ChevronUp, ArrowRight, CheckCircle2 } from 'lucide-react';

interface GuideArticle {
  id: string;
  category: string;
  readTime: string;
  title: string;
  sinhalaSubtitle: string;
  summary: string;
  icon: 'landmark' | 'file' | 'globe' | 'award' | 'shield' | 'briefcase';
  sections: {
    heading: string;
    points: string[];
  }[];
  tip: string;
}

const CAREER_GUIDES: GuideArticle[] = [
  {
    id: 'government-gazette-guide',
    category: 'Government Sector',
    readTime: '5 min read',
    title: 'Complete Guide to Applying for Sri Lanka Government Gazette Vacancies',
    sinhalaSubtitle: 'ශ්‍රී ලංකා රජයේ ගැසට් රැකියා සඳහා නිවැරදිව අයදුම් කරන ආකාරය',
    summary:
      'Government recruitment in Sri Lanka follows strict official procedures published in the Friday Government Gazette. A minor mistake on an envelope or missing certification can result in rejection. Follow this step-by-step checklist to make sure your application is accepted.',
    icon: 'landmark',
    sections: [
      {
        heading: '1. Verify the Official Gazette & Closing Date',
        points: [
          'Always check the exact Gazette publication date, section number, and closing date listed on the official notice PDF.',
          'Check age limits carefully as of the closing date (typically 18 to 30 or 45 years depending on the ministry or statutory board).',
          'Confirm whether applications are accepted online (e.g., Department of Examinations portal) or via Registered Post.'
        ]
      },
      {
        heading: '2. Preparing Specimen Applications & Envelopes',
        points: [
          'When a specimen form is provided, prepare your application neatly on standard A4 paper (21 x 29.7 cm) following the exact numbered fields.',
          'Write the exact name of the post on the top left-hand corner of the envelope (e.g., "Application for the Post of Management Service Officer - 2026").',
          'If applying through the public service while currently employed in a government institution, ensure your application is forwarded through the Head of Department before the deadline.'
        ]
      },
      {
        heading: '3. Document Certification & Postal Receipts',
        points: [
          'Attach clear photocopies of your NIC, Birth Certificate, O/L & A/L results, and degree/diploma certificates certified by a Justice of the Peace (JP) or authorized officer only if requested.',
          'Send postal applications strictly via Registered Post (ලියාපදිංචි තැපෑල) and keep the postal tracking receipt safely until interviews are concluded.'
        ]
      }
    ],
    tip: 'Never send original educational certificates or original National Identity Cards by post unless explicitly instructed by an official department.'
  },
  {
    id: 'ats-cv-writing-guide',
    category: 'CV & Resume Tips',
    readTime: '4 min read',
    title: 'How to Write an ATS-Friendly CV in 2026 (Local & Overseas Format)',
    sinhalaSubtitle: 'දේශීය හා විදේශීය රැකියා සඳහා පිළිගත් වෘත්තීය CV එකක් සකසන ආකාරය',
    summary:
      'Leading corporations in Sri Lanka and international hospitality/engineering employers increasingly use Applicant Tracking Systems (ATS) to filter resumes before a recruiter reads them. Formatting your CV cleanly dramatically boosts your interview callbacks.',
    icon: 'file',
    sections: [
      {
        heading: '1. Keep Layout Clean and Machine-Readable',
        points: [
          'Use clear section headings such as Professional Summary, Work Experience, Education, Technical Skills, and Certifications.',
          'Avoid overly complex multi-column tables or embedded graphics for critical text, as automated screening software can skip text trapped inside images.',
          'Export your finished CV as a crisp, searchable PDF using our free Smart CV Builder tool.'
        ]
      },
      {
        heading: '2. Quantify Achievements Rather Than Just Listing Duties',
        points: [
          'Instead of writing "Responsible for hotel maintenance", write "Performed preventive HVAC, electrical, and plumbing maintenance across 120+ guest rooms with 99% uptime".',
          'Include specific technical systems, software tools, licenses (e.g., NVQ Level 4, City & Guilds, HACCP), and measurable outcomes.'
        ]
      },
      {
        heading: '3. Sri Lanka vs. International CV Differences',
        points: [
          'For Sri Lankan private sector roles, including two non-related referees with valid contact numbers is standard practice.',
          'For Gulf, European, Australian, or New Zealand applications, keep the CV concise (1–2 pages), match keywords directly from the job description, and tailor your career summary to the specific role.'
        ]
      }
    ],
    tip: 'Name your PDF file professionally before emailing or uploading—for example: Kusal_Sandaruwan_Maintenance_Officer_CV.pdf instead of document1.pdf.'
  },
  {
    id: 'overseas-job-verification',
    category: 'Overseas Employment',
    readTime: '5 min read',
    title: 'Verifying Overseas Job Offers Safely & Avoiding Recruitment Scams',
    sinhalaSubtitle: 'විදේශ රැකියා අවස්ථා නිවැරදිව තහවුරු කරගෙන වංචාවලින් ආරක්ෂා වන ආකාරය',
    summary:
      'International opportunities in the UAE, Qatar, Saudi Arabia, Maldives, Europe, Australia, and Japan offer strong career growth. Knowing how to distinguish legitimate direct-employer portals from unauthorized middlemen protects your money and career.',
    icon: 'shield',
    sections: [
      {
        heading: '1. Always Apply Through Official Employer Portals When Listed',
        points: [
          'Global hospitality chains (such as Minor Hotels, Anantara, IHG, Marriott, and Hilton) accept applications directly through their official Workday or corporate career portals at zero cost.',
          'Verify the domain name of the application link (for example, official company career pages vs. suspicious personal email addresses asking for upfront fees).'
        ]
      },
      {
        heading: '2. Sri Lanka Bureau of Foreign Employment (SLBFE) Verification',
        points: [
          'If an overseas job in Sri Lanka is processed through a recruitment agency, always verify the agency license number and the official Job Order approval on the SLBFE website (slbfe.lk) or via the 1989 hotline.',
          'Never transfer money to personal bank accounts for visa processing, medical clearance, or ticket booking without an official SLBFE-registered receipt and signed employment contract.'
        ]
      },
      {
        heading: '3. Prepare Key Verification Documents Early',
        points: [
          'Keep digital PDF copies (under 1 MB each) of your valid Passport, NIC, Birth Certificate, and NVQ/trade certificates ready.',
          'Apply for your Sri Lanka Police Clearance Certificate early through eservices.police.lk when targeting UAE, Qatar, or European hospitality and technical roles.'
        ]
      }
    ],
    tip: 'Reputable international employers never ask candidates to pay interview booking fees or deposit money via unofficial messaging apps.'
  },
  {
    id: 'hospitality-technical-interviews',
    category: 'Interview Preparation',
    readTime: '4 min read',
    title: 'Preparing for International Hotel & Engineering Interviews',
    sinhalaSubtitle: 'විදේශීය හෝටල් සහ ඉංජිනේරු අංශයේ සම්මුඛ පරීක්ෂණ සඳහා සූදානම් වීම',
    summary:
      'Hospitality groups hire heavily from Sri Lanka for Front Office, F&B Service, Culinary, Housekeeping, and Engineering roles. Employers evaluate technical skill alongside guest-first attitude and safety awareness.',
    icon: 'globe',
    sections: [
      {
        heading: '1. Prepare Practical Examples Using the STAR Method',
        points: [
          'Situation, Task, Action, Result: prepare 2–3 real stories showing how you resolved an urgent guest room issue, handled equipment breakdowns during peak occupancy, or collaborated across departments.',
          'Review Preventative Planned Maintenance (PPM), HVAC/FCU troubleshooting, electrical safety (Lockout/Tagout), or food hygiene standards (HACCP) depending on your specialty.'
        ]
      },
      {
        heading: '2. Online Video Interview Etiquette',
        points: [
          'Test your internet connection, microphone, and camera lighting at least 30 minutes before a Microsoft Teams or Zoom interview.',
          'Wear formal business attire, choose a quiet neutral background, and keep a copy of your CV and trade certificates beside you for quick reference.'
        ]
      }
    ],
    tip: 'Research the specific hotel property (room count, brand values, location) before your interview—hiring managers immediately notice candidates who took time to learn about the brand.'
  },
  {
    id: 'document-checklist-guide',
    category: 'Document Readiness',
    readTime: '4 min read',
    title: 'Essential Document Checklist: Police Clearance, Certificates & Attestation',
    sinhalaSubtitle: 'රැකියා සහ වීසා සඳහා අවශ්‍ය ලේඛන හා පොලිස් වාර්තා සකසා ගැනීමේ උපදෙස්',
    summary:
      'Many qualified applicants miss tight job or visa deadlines simply because their supporting documents are mismatched, unattested, or exceed portal file size limits.',
    icon: 'award',
    sections: [
      {
        heading: '1. Name Consistency Across NIC, Birth Certificate & Passport',
        points: [
          'Ensure initials and surnames match across your Passport, National Identity Card, and Birth Certificate.',
          'If your NIC lists initials in Sinhala while your Passport spells out your full surname in English, an affidavit certified by a Justice of the Peace or Commissioner for Oaths may be required for official clearances like Police Reports.'
        ]
      },
      {
        heading: '2. Digital Scan Quality & File Size Limits',
        points: [
          'Government portals such as eservices.police.lk typically require each PDF upload (Passport bio page, countries page, NIC front/back, Birth Certificate) to be under 1 MB.',
          'Scan flat in good lighting at 200–300 DPI so stamps, registration numbers, and photos remain crisp without bloated file sizes.'
        ]
      }
    ],
    tip: 'Maintain a dedicated cloud folder (such as Google Drive) containing clearly named, under-1 MB PDF scans of every document so you can apply within minutes when a top vacancy opens.'
  },
  {
    id: 'career-sector-comparison',
    category: 'Career Planning',
    readTime: '4 min read',
    title: 'Government vs. Private vs. Overseas Careers: Choosing Your Path in Sri Lanka',
    sinhalaSubtitle: 'රජයේ, පුද්ගලික හෝ විදේශ රැකියා අතරින් ඔබට ගැළපෙනම මාර්ගය තෝරාගැනීම',
    summary:
      'Every career track offers distinct advantages in job stability, salary progression, skill development, and work-life balance. Evaluating your 3-year goals helps you target the right vacancies consistently.',
    icon: 'briefcase',
    sections: [
      {
        heading: '1. Public Sector & Government Appointments',
        points: [
          'Ideal for candidates prioritizing long-term job security, structured increment scales, study leave opportunities, and public service impact.',
          'Success requires tracking Gazette closing dates carefully and preparing early for competitive aptitude, general knowledge, and English/Sinhala/Tamil papers.'
        ]
      },
      {
        heading: '2. Private Sector & Multinational Corporations',
        points: [
          'Offers faster salary progression based on performance, EPF/ETF benefits, medical insurance, and modern technical exposure in IT, banking, apparel, and hospitality.',
          'Continuously upgrading certifications and tailoring your CV to each job description gives you an immediate competitive edge.'
        ]
      }
    ],
    tip: 'Enable saved jobs on JobNews.lk to shortlist vacancies across all three sectors and compare closing dates and qualifications side by side.'
  }
];

function GuideIcon({ type }: { type: GuideArticle['icon'] }) {
  switch (type) {
    case 'landmark':
      return <Landmark className="w-6 h-6 text-amber-600 dark:text-amber-400" />;
    case 'file':
      return <FileCheck className="w-6 h-6 text-blue-600 dark:text-blue-400" />;
    case 'shield':
      return <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />;
    case 'globe':
      return <Globe className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />;
    case 'award':
      return <Award className="w-6 h-6 text-purple-600 dark:text-purple-400" />;
    case 'briefcase':
      return <Briefcase className="w-6 h-6 text-teal-600 dark:text-teal-400" />;
  }
}

export default function CareerGuides() {
  const [expandedId, setExpandedId] = useState<string | null>(CAREER_GUIDES[0].id);

  useEffect(() => {
    document.title = 'Career Guides, Gazette & CV Tips - JobNews.lk';
  }, []);

  return (
    <div className="py-10 sm:py-14 px-4 bg-slate-50 dark:bg-slate-950 min-h-screen transition-colors">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/40 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
            <BookOpen className="w-8 h-8 text-blue-600 dark:text-blue-400" />
          </div>
          <span className="inline-block px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-xs font-bold uppercase tracking-wider border border-blue-200 dark:border-blue-800 mb-3">
            JobNews.lk Career Academy
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white mb-3 tracking-tight">
            Career Guides, Application Tips & Resources
          </h1>
          <p className="text-slate-600 dark:text-slate-300 text-base max-w-2xl mx-auto leading-relaxed">
            Practical, step-by-step guidance for Sri Lankan job seekers applying to Government Gazette vacancies, private sector roles, and verified overseas employment.
          </p>
        </div>

        {/* Articles List */}
        <div className="space-y-6">
          {CAREER_GUIDES.map((guide) => {
            const isOpen = expandedId === guide.id;
            return (
              <article
                key={guide.id}
                id={guide.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden transition-all"
              >
                <div className="p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                        <GuideIcon type={guide.icon} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                          <span>{guide.category}</span>
                          <span className="text-slate-300 dark:text-slate-600">•</span>
                          <span className="text-slate-500 dark:text-slate-400 font-medium normal-case">{guide.readTime}</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                          {guide.sinhalaSubtitle}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : guide.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
                    >
                      <span>{isOpen ? 'Show Summary' : 'Read Full Guide'}</span>
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>

                  <h2
                    onClick={() => setExpandedId(isOpen ? null : guide.id)}
                    className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-2.5 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                  >
                    {guide.title}
                  </h2>

                  <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed">
                    {guide.summary}
                  </p>

                  {isOpen && (
                    <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-6">
                      {guide.sections.map((sec, idx) => (
                        <div key={idx}>
                          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mb-3">
                            {sec.heading}
                          </h3>
                          <ul className="space-y-2.5">
                            {sec.points.map((pt, pIdx) => (
                              <li key={pIdx} className="flex items-start gap-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                                <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-1" />
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}

                      <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/50 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        <strong className="text-blue-900 dark:text-blue-300">Pro Tip: </strong>
                        {guide.tip}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Bottom CTA */}
        <div className="mt-10 bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl p-8 text-center text-white shadow-md">
          <h2 className="text-2xl font-bold mb-2">Ready to Apply for Your Next Role?</h2>
          <p className="text-blue-100 text-sm max-w-lg mx-auto mb-6">
            Build an ATS-friendly resume with our free CV Builder or explore today's latest Government, Private, and Overseas job notices.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/jobs"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white text-blue-700 hover:bg-blue-50 font-bold rounded-xl shadow-sm transition-colors text-sm"
            >
              <span>Browse Latest Jobs</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/create-cv"
              className="inline-flex items-center gap-2 px-6 py-3 bg-blue-700/70 hover:bg-blue-700 text-white font-semibold rounded-xl border border-blue-400/30 transition-colors text-sm"
            >
              <span>Open Free CV Builder</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
