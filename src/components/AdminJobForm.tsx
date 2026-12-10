import { useState, useEffect, useRef } from 'react';
import { Type, ImageIcon, FileText, CheckCircle2, Clock, AlertCircle, Plus, X, Trash2, Bold, Italic, List, ListOrdered, Heading, Link as LinkIcon, Underline, Palette, Sparkles } from 'lucide-react';
import FileUpload from './FileUpload';
import { supabase, getLocalDateString, parseRegisteredPostData, formatRegisteredPostApplyUrl, getDirectApplyUrl, type Country, type Category, type Job } from '../lib/supabase';
import { generateJobSlug, slugify, sanitizeCustomSlug } from '../lib/slugUtils';
import { STATE_SECTORS, STATE_INSTITUTIONS, CORPORATE_COMPANIES, type StateInstitution } from '../data/institutionsData';
import { formatGeminiText, convertClipboardHtmlToMarkdown, wrapLineWithInlineFormat } from '../lib/richTextFormatter';

interface AdminJobFormProps {
  job?: Job | null;
  countries: Country[];
  categories: Category[];
  onSubmit: (data: Record<string, unknown>) => void;
  onCancel: () => void;
  submitting: boolean;
}

const isExternalWebUrl = (url?: string | null) => 
  !!url && (url.startsWith('http://') || url.startsWith('https://')) && !url.includes('supabase.co/storage/');

export default function AdminJobForm({ job, countries, categories, onSubmit, onCancel, submitting }: AdminJobFormProps) {
  const [postType, setPostType] = useState<'text' | 'image' | 'pdf'>(job?.post_type || 'text');

  const [title, setTitle] = useState(job?.title || '');
  const [company, setCompany] = useState(job?.company || '');
  const [salary, setSalary] = useState(job?.salary || '');
  const [location, setLocation] = useState(job?.location || '');
  const [description, setDescription] = useState(job?.description || '');
  const [requirements, setRequirements] = useState(job?.requirements || '');

  const [customSlug, setCustomSlug] = useState(job?.slug || '');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(Boolean(job?.slug));

  useEffect(() => {
    if (job?.slug) {
      setCustomSlug(job.slug);
      setSlugManuallyEdited(true);
    }
  }, [job?.slug]);

  const handleAutoGenerateSlug = () => {
    const generated = generateJobSlug(title, company);
    setCustomSlug(generated);
    setSlugManuallyEdited(true);
  };

  const handleSlugChange = (val: string) => {
    const sanitized = sanitizeCustomSlug(val);
    setCustomSlug(sanitized);
    setSlugManuallyEdited(true);
  };

  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const requirementsRef = useRef<HTMLTextAreaElement>(null);
  const [showDescColorPicker, setShowDescColorPicker] = useState(false);
  const [showReqColorPicker, setShowReqColorPicker] = useState(false);
  const [formatNotice, setFormatNotice] = useState<'desc' | 'req' | null>(null);

  const triggerFormatNotice = (target: 'desc' | 'req') => {
    setFormatNotice(target);
    setTimeout(() => {
      setFormatNotice((prev) => (prev === target ? null : prev));
    }, 2500);
  };

  const COLOR_OPTIONS: { id: 'red' | 'blue' | 'green' | 'amber' | 'purple' | 'mark'; label: string; dotClass: string }[] = [
    { id: 'red', label: 'Red (රතු)', dotClass: 'bg-rose-500' },
    { id: 'blue', label: 'Blue (නිල්)', dotClass: 'bg-blue-500' },
    { id: 'green', label: 'Green (කොළ)', dotClass: 'bg-emerald-500' },
    { id: 'amber', label: 'Amber (තැඹිලි)', dotClass: 'bg-amber-500' },
    { id: 'purple', label: 'Purple (දම්)', dotClass: 'bg-purple-500' },
    { id: 'mark', label: 'Highlight (කහ)', dotClass: 'bg-amber-300 border border-amber-600' },
  ];

  const applyInlineWrap = (selectedText: string, openTag: string, closeTag: string) => {
    if (!selectedText.includes('\n')) {
      return wrapLineWithInlineFormat(selectedText, openTag, closeTag);
    }
    return selectedText
      .split('\n')
      .map((line) => wrapLineWithInlineFormat(line, openTag, closeTag))
      .join('\n');
  };

  const applyTextFormat = (
    textarea: HTMLTextAreaElement | null,
    text: string,
    setText: (val: string) => void,
    action: 'bold' | 'italic' | 'underline' | 'bullet' | 'number' | 'heading' | 'geminiFormat' | 'color',
    colorParam?: 'red' | 'blue' | 'green' | 'amber' | 'purple' | 'mark',
    fieldKey?: 'desc' | 'req'
  ) => {
    if (!textarea) return;

    if (action === 'geminiFormat') {
      const formatted = formatGeminiText(text);
      setText(formatted);
      if (fieldKey) triggerFormatNotice(fieldKey);
      setTimeout(() => {
        textarea.focus();
      }, 0);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const scrollTop = textarea.scrollTop;
    const selectedText = text.substring(start, end);

    let replacement = '';
    let newStart = start;
    let newEnd = end;

    if (action === 'bullet') {
      if (selectedText) {
        replacement = selectedText
          .split('\n')
          .map((line) => (!line.trim() || line.trim().startsWith('•') ? line : `• ${line.replace(/^•\s*/, '')}`))
          .join('\n');
        newEnd = start + replacement.length;
      } else {
        const lineStart = text.lastIndexOf('\n', start - 1) + 1;
        const lineEnd = text.indexOf('\n', start);
        const actualLineEnd = lineEnd === -1 ? text.length : lineEnd;
        const lineContent = text.substring(lineStart, actualLineEnd);

        if (lineContent.trim().startsWith('•')) {
          const unbulleted = lineContent.replace(/^•\s*/, '');
          const updatedText = text.substring(0, lineStart) + unbulleted + text.substring(actualLineEnd);
          const diff = lineContent.length - unbulleted.length;
          newStart = Math.max(lineStart, start - diff);
          newEnd = newStart;
          setText(updatedText);
          setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(newStart, newEnd);
            textarea.scrollTop = scrollTop;
          }, 0);
          return;
        } else {
          const bulletedLine = `• ${lineContent}`;
          const updatedText = text.substring(0, lineStart) + bulletedLine + text.substring(actualLineEnd);
          newStart = start + 2;
          newEnd = newStart;
          setText(updatedText);
          setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(newStart, newEnd);
            textarea.scrollTop = scrollTop;
          }, 0);
          return;
        }
      }
    } else if (action === 'number') {
      if (selectedText) {
        let count = 1;
        replacement = selectedText
          .split('\n')
          .map((line) => (line.trim() ? `${count++}. ${line.replace(/^\d+\.\s*/, '')}` : line))
          .join('\n');
        newEnd = start + replacement.length;
      } else {
        const lineStart = text.lastIndexOf('\n', start - 1) + 1;
        const lineEnd = text.indexOf('\n', start);
        const actualLineEnd = lineEnd === -1 ? text.length : lineEnd;
        const lineContent = text.substring(lineStart, actualLineEnd);

        if (/^\d+\.\s*/.test(lineContent.trim())) {
          const unnumbered = lineContent.replace(/^\d+\.\s*/, '');
          const updatedText = text.substring(0, lineStart) + unnumbered + text.substring(actualLineEnd);
          const diff = lineContent.length - unnumbered.length;
          newStart = Math.max(lineStart, start - diff);
          newEnd = newStart;
          setText(updatedText);
          setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(newStart, newEnd);
            textarea.scrollTop = scrollTop;
          }, 0);
          return;
        } else {
          const numberedLine = `1. ${lineContent}`;
          const updatedText = text.substring(0, lineStart) + numberedLine + text.substring(actualLineEnd);
          newStart = start + 3;
          newEnd = newStart;
          setText(updatedText);
          setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(newStart, newEnd);
            textarea.scrollTop = scrollTop;
          }, 0);
          return;
        }
      }
    } else if (action === 'bold') {
      if (selectedText) {
        replacement = applyInlineWrap(selectedText, '**', '**');
        newEnd = start + replacement.length;
      } else {
        replacement = '**තද අකුරු**';
        newStart = start + 2;
        newEnd = start + replacement.length - 2;
      }
    } else if (action === 'italic') {
      if (selectedText) {
        replacement = applyInlineWrap(selectedText, '*', '*');
        newEnd = start + replacement.length;
      } else {
        replacement = '*ඇල අකුරු*';
        newStart = start + 1;
        newEnd = start + replacement.length - 1;
      }
    } else if (action === 'underline') {
      if (selectedText) {
        replacement = applyInlineWrap(selectedText, '<u>', '</u>');
        newEnd = start + replacement.length;
      } else {
        replacement = '<u>යටින් ඉරක්</u>';
        newStart = start + 3;
        newEnd = start + replacement.length - 4;
      }
    } else if (action === 'color' && colorParam) {
      const openTag = `<${colorParam}>`;
      const closeTag = `</${colorParam}>`;
      if (selectedText) {
        replacement = applyInlineWrap(selectedText, openTag, closeTag);
        newEnd = start + replacement.length;
      } else {
        const placeholder = colorParam === 'mark' ? 'Highlight කළ අකුරු' : 'පාට කළ අකුරු';
        replacement = `${openTag}${placeholder}${closeTag}`;
        newStart = start + openTag.length;
        newEnd = start + replacement.length - closeTag.length;
      }
    } else if (action === 'heading') {
      if (selectedText) {
        replacement = selectedText.trimStart().startsWith('### ') ? selectedText : `### ${selectedText}`;
        newEnd = start + replacement.length;
      } else {
        const lineStart = text.lastIndexOf('\n', start - 1) + 1;
        const lineEnd = text.indexOf('\n', start);
        const actualLineEnd = lineEnd === -1 ? text.length : lineEnd;
        const lineContent = text.substring(lineStart, actualLineEnd);

        if (lineContent.startsWith('### ')) {
          const unheading = lineContent.substring(4);
          const updatedText = text.substring(0, lineStart) + unheading + text.substring(actualLineEnd);
          newStart = Math.max(lineStart, start - 4);
          newEnd = newStart;
          setText(updatedText);
          setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(newStart, newEnd);
            textarea.scrollTop = scrollTop;
          }, 0);
          return;
        } else {
          const headingLine = `### ${lineContent}`;
          const updatedText = text.substring(0, lineStart) + headingLine + text.substring(actualLineEnd);
          newStart = start + 4;
          newEnd = newStart;
          setText(updatedText);
          setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(newStart, newEnd);
            textarea.scrollTop = scrollTop;
          }, 0);
          return;
        }
      }
    }

    const updatedText = text.substring(0, start) + replacement + text.substring(end);
    setText(updatedText);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(newStart, newEnd);
      textarea.scrollTop = scrollTop;
    }, 0);
  };

  const handleSmartPaste = (
    e: React.ClipboardEvent<HTMLTextAreaElement>,
    text: string,
    setText: (val: string) => void,
    fieldKey: 'desc' | 'req'
  ) => {
    const html = e.clipboardData.getData('text/html');
    const plain = e.clipboardData.getData('text/plain') || e.clipboardData.getData('text');
    if (!plain && !html) return;

    let formatted: string | null = null;

    // 1. Prefer HTML structure when pasted directly from Gemini / web / Docs (preserves <ul>/<ol>/<li>/<h3>)
    if (html && /<(ul|ol|li|h[1-6])\b/i.test(html)) {
      const mdFromHtml = convertClipboardHtmlToMarkdown(html);
      if (mdFromHtml) {
        formatted = formatGeminiText(mdFromHtml);
      }
    }

    // 2. Fallback to plain-text Gemini/Markdown detection (e.g. Gemini "Copy" button)
    if (!formatted && plain && plain.includes('\n')) {
      const hasGeminiMarkers =
        /(^|\n)\s*([*•\-●▪▸►○◦▫o]|▫️|\d+[\.\)])\s+/m.test(plain) ||
        /(^|\n)\s*(job\s+description|key\s+responsibilities|responsibilities|duties|requirements(\s*\/\s*qualifications)?|qualifications|shift\s+details|what\s+we\s+offer|benefits|candidate\s+profile):?/i.test(
          plain
        );

      if (hasGeminiMarkers) {
        formatted = formatGeminiText(plain);
      }
    }

    if (formatted !== null) {
      e.preventDefault();
      const textarea = e.currentTarget;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      const before = text.substring(0, start);
      const after = text.substring(end);
      const updated = before + formatted + after;
      setText(updated);
      triggerFormatNotice(fieldKey);

      setTimeout(() => {
        textarea.focus();
        const newPos = start + formatted!.length;
        textarea.setSelectionRange(newPos, newPos);
      }, 0);
    }
  };
  const [closingDate, setClosingDate] = useState(job?.closing_date || '');
  const [postedDate, setPostedDate] = useState(job?.posted_date || getLocalDateString());
  const initialPostData = parseRegisteredPostData(job?.apply_url);

  const [applyMethod, setApplyMethod] = useState<'online' | 'email' | 'in_person' | 'phone' | 'post' | 'dual'>(() => {
    if ((job?.apply_method as string) === 'dual') return 'dual';
    if ((job?.apply_method === 'post' || job?.apply_method === 'online') && initialPostData.onlineUrl && (initialPostData.address || job?.apply_address)) {
      return 'dual';
    }
    return (job?.apply_method as any) || 'online';
  });
  const [applyUrl, setApplyUrl] = useState(() => {
    if (!job?.apply_url) return '';
    return initialPostData.onlineUrl || getDirectApplyUrl(job.apply_url);
  });
  const [applyEmail, setApplyEmail] = useState(job?.apply_email || '');
  const [applyPhone, setApplyPhone] = useState(job?.apply_phone || '');

  const [applyAddress, setApplyAddress] = useState(job?.apply_address || initialPostData.address);
  const [applyInstructions, setApplyInstructions] = useState(initialPostData.instructions);
  const [postOnlineUrl, setPostOnlineUrl] = useState(initialPostData.onlineUrl || '');

  const [gazetteUrl, setGazetteUrl] = useState(
    isExternalWebUrl(job?.official_pdf_url)
      ? job!.official_pdf_url!
      : (initialPostData.sourceUrl || '')
  );

  const [govNoticeType, setGovNoticeType] = useState<'gazette' | 'institutional'>(() => {
    if (initialPostData.govType) return initialPostData.govType;
    if (job?.official_pdf_url && (job.official_pdf_url.includes('documents.gov.lk') || job.official_pdf_url.includes('/gz/'))) {
      return 'gazette';
    }
    if (job?.is_government && !isExternalWebUrl(job.official_pdf_url) && !initialPostData.sourceUrl) {
      return 'institutional';
    }
    return 'gazette';
  });
  const [isGovernment, setIsGovernment] = useState(job?.is_government || false);
  const [isOverseas, setIsOverseas] = useState(job?.is_overseas || false);
  const [isPrivateSector, setIsPrivateSector] = useState(job?.is_private_sector || false);
  const [categoryId, setCategoryId] = useState(job?.category_id || '');
  const [selectedGovSector, setSelectedGovSector] = useState<string>('all');
  const [countryId, setCountryId] = useState(job?.country_id || '');
  const [postToFacebook, setPostToFacebook] = useState(false);
  const [postToWhatsApp, setPostToWhatsApp] = useState(false);
  const [companySuggestions, setCompanySuggestions] = useState<Array<{ name: string; icon: string; sector: string; isGov: boolean }>>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [countryList, setCountryList] = useState<Country[]>(countries || []);
  const [showAddCountry, setShowAddCountry] = useState(false);
  const [newCountryName, setNewCountryName] = useState('');
  const [addingCountry, setAddingCountry] = useState(false);

  const [categoryList, setCategoryList] = useState<Category[]>(categories || []);
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  const safeCountryList = Array.isArray(countryList) ? countryList : (Array.isArray(countries) ? countries : []);
  const safeCategoryList = Array.isArray(categoryList) ? categoryList : (Array.isArray(categories) ? categories : []);
  const govCategory = safeCategoryList.find(c => c.slug === 'government-public-sector' || c.name.toLowerCase().includes('government'));

  useEffect(() => {
    setCategoryList(categories || []);
  }, [categories]);

  useEffect(() => {
    setCountryList(countries || []);
  }, [countries]);

  useEffect(() => {
    async function fetchLatestCountries() {
      const { data: currentCountries } = await supabase.from('countries').select('*').order('name');
      if (currentCountries) {
        setCountryList(currentCountries);
      }
    }
    fetchLatestCountries();
  }, []);

  useEffect(() => {
    async function checkAndSeedCategories() {
      const { data: currentCats } = await supabase.from('categories').select('*').order('name');
      if (currentCats) {
        setCategoryList(currentCats);
        // If very few categories exist, auto-insert the standard ones including Design & Education
        if (currentCats.length < 5) {
          const defaults = [
            { name: 'Software Engineering', slug: 'software-engineering' },
            { name: 'Marketing', slug: 'marketing' },
            { name: 'Finance', slug: 'finance' },
            { name: 'Healthcare', slug: 'healthcare' },
            { name: 'Design', slug: 'design' },
            { name: 'Sales', slug: 'sales' },
            { name: 'Operations', slug: 'operations' },
            { name: 'Education', slug: 'education' },
            { name: 'Construction', slug: 'construction' },
            { name: 'Media & Communications', slug: 'media-communications' }
          ];
          for (const d of defaults) {
            if (!currentCats.some(c => c.slug === d.slug || c.name.toLowerCase() === d.name.toLowerCase())) {
              await supabase.from('categories').insert(d);
            }
          }
          const { data: updated } = await supabase.from('categories').select('*').order('name');
          if (updated) setCategoryList(updated);
        }
      }
    }
    checkAndSeedCategories();
  }, []);

  const handleCreateCategory = async () => {
    if (!newCatName.trim()) return;
    setAddingCat(true);
    const slug = newCatName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const { data, error } = await supabase.from('categories').insert({ name: newCatName.trim(), slug }).select().single();
    setAddingCat(false);
    if (!error && data) {
      setCategoryList(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
      setCategoryId(data.id);
      setNewCatName('');
      setShowAddCat(false);
    } else {
      alert('Could not add category: ' + (error?.message || 'Unknown error'));
    }
  };

  const handleCreateCountry = async () => {
    if (!newCountryName.trim()) return;
    setAddingCountry(true);
    const slug = newCountryName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const { data, error } = await supabase.from('countries').insert({ name: newCountryName.trim(), slug }).select().single();
    setAddingCountry(false);
    if (!error && data) {
      setCountryList(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
      setCountryId(data.id);
      setNewCountryName('');
      setShowAddCountry(false);
    } else {
      alert('Could not add country: ' + (error?.message || 'Unknown error'));
    }
  };

  const sriLankaId = safeCountryList.find((c) => c && typeof c === 'object' && c.slug === 'sri-lanka')?.id ?? '';
  const [status, setStatus] = useState<'draft' | 'published'>(job?.status || 'draft');

  const [thumbnailUrl, setThumbnailUrl] = useState(job?.thumbnail_url || '');
  const [officialPdfUrl, setOfficialPdfUrl] = useState(job?.official_pdf_url && !isExternalWebUrl(job.official_pdf_url) ? job.official_pdf_url : '');
  const normOfficial = (job?.official_pdf_url || '').trim();
  const initialGalleryPdfs = (job?.job_pdfs || [])
    .filter((p) => p.url && p.url.trim() !== normOfficial)
    .map((p) => ({ url: p.url, filename: p.filename || '' }));

  const [galleryImages, setGalleryImages] = useState<string[]>(job?.job_images?.map((i) => i.url) || []);
  const [galleryPdfs, setGalleryPdfs] = useState<{ url: string; filename: string }[]>(initialGalleryPdfs);

  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (job) {
      setPostType(job.post_type);
      setTitle(job.title);
      setCompany(job.company);
      setSalary(job.salary || '');
      setLocation(job.location);
      setDescription(job.description);
      setRequirements(job.requirements || '');
      setClosingDate(job.closing_date);
      setPostedDate(job.posted_date);
      const postData = parseRegisteredPostData(job.apply_url);
      if ((job.apply_method as string) === 'dual' || ((job.apply_method === 'post' || job.apply_method === 'online') && postData.onlineUrl && (postData.address || job.apply_address))) {
        setApplyMethod('dual');
      } else {
        setApplyMethod(job.apply_method as any);
      }
      setApplyUrl(postData.onlineUrl || (job.apply_url ? getDirectApplyUrl(job.apply_url) : ''));
      setApplyEmail(job.apply_email || '');
      setApplyPhone(job.apply_phone || '');
      setApplyAddress(job.apply_address || postData.address);
      setApplyInstructions(postData.instructions);
      setPostOnlineUrl(postData.onlineUrl || '');

      const gUrl = isExternalWebUrl(job.official_pdf_url)
        ? job.official_pdf_url!
        : (postData.sourceUrl || '');
      setGazetteUrl(gUrl);

      if (postData.govType) {
        setGovNoticeType(postData.govType);
      } else if (job.official_pdf_url && (job.official_pdf_url.includes('documents.gov.lk') || job.official_pdf_url.includes('/gz/'))) {
        setGovNoticeType('gazette');
      } else if (job.is_government && !isExternalWebUrl(job.official_pdf_url) && !postData.sourceUrl) {
        setGovNoticeType('institutional');
      }
      setIsGovernment(job.is_government);
      setIsOverseas(job.is_overseas);
      setIsPrivateSector(job.is_private_sector);
      setCategoryId(job.category_id || '');
      setCountryId(job.country_id || (job.is_overseas ? '' : sriLankaId));
      setStatus(job.status);
      setThumbnailUrl(job.thumbnail_url || '');
      setOfficialPdfUrl(job.official_pdf_url && !isExternalWebUrl(job.official_pdf_url) ? job.official_pdf_url : '');
      setGalleryImages(job.job_images?.map((i) => i.url) || []);

      const curNormOff = (job.official_pdf_url || '').trim();
      const filteredPdfs = (job.job_pdfs || [])
        .filter((p) => p.url && p.url.trim() !== curNormOff)
        .map((p) => ({ url: p.url, filename: p.filename || '' }));
      setGalleryPdfs(filteredPdfs);
    }
  }, [job]);

  const validate = (): boolean => {
    setValidationError('');
    if (!isGovernment && !isOverseas && !isPrivateSector) {
      setValidationError('Please select at least one Job Classification (Government, Overseas, or Private Sector).');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return false;
    }
    if (postType === 'image') {
      if (galleryImages.length === 0) {
        setValidationError('Image notices require at least one uploaded image.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return false;
      }
    } else if (postType === 'pdf') {
      if (!officialPdfUrl) {
        setValidationError('PDF notices require an uploaded PDF file.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return false;
      }
      if (!thumbnailUrl) {
        setValidationError('PDF notices require a thumbnail image.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return false;
      }
    }
    return true;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    
    const finalGalleryPdfs = galleryPdfs.filter((p) => p.url && p.url.trim() !== officialPdfUrl.trim());
    const finalSlug = (customSlug && customSlug.trim())
      ? slugify(customSlug.trim())
      : (job?.slug || generateJobSlug(title, company));

    const data: Record<string, unknown> = {
      post_type: postType,
      title,
      company,
      slug: finalSlug,
      salary: salary || null,
      location: location.trim(),
      description,
      requirements: requirements || null,
      closing_date: closingDate,
      posted_date: postedDate,
      apply_method: applyMethod === 'dual' ? 'post' : applyMethod,
      apply_url: (applyMethod === 'post' || applyMethod === 'dual')
        ? formatRegisteredPostApplyUrl(
            applyInstructions, 
            applyAddress, 
            gazetteUrl, 
            applyMethod === 'dual' ? (postOnlineUrl || applyUrl).trim() : (postOnlineUrl.trim() || undefined), 
            isGovernment ? govNoticeType : undefined
          )
        : (applyMethod === 'online'
            ? (applyUrl.trim()
                ? (isGovernment || gazetteUrl.trim()
                    ? formatRegisteredPostApplyUrl(
                        '', 
                        '', 
                        gazetteUrl, 
                        applyUrl.trim().startsWith('http://') || applyUrl.trim().startsWith('https://') ? applyUrl.trim() : 'https://' + applyUrl.trim(), 
                        isGovernment ? govNoticeType : undefined
                      )
                    : (applyUrl.trim().startsWith('http://') || applyUrl.trim().startsWith('https://') ? applyUrl.trim() : 'https://' + applyUrl.trim()))
                : (isGovernment && (gazetteUrl || govNoticeType)
                    ? formatRegisteredPostApplyUrl('', '', gazetteUrl, '', govNoticeType)
                    : null))
            : (isGovernment && (gazetteUrl || govNoticeType)
                ? formatRegisteredPostApplyUrl('', '', gazetteUrl, '', govNoticeType)
                : null)),
      apply_email: applyMethod === 'email' ? applyEmail || null : null,
      apply_phone: applyMethod === 'phone' ? applyPhone || null : null,
      is_government: isGovernment,
      is_overseas: isOverseas,
      is_private_sector: isPrivateSector,
      category_id: categoryId || null,
      country_id: isOverseas ? (countryId || null) : (sriLankaId || null),
      status,
      thumbnail_url: thumbnailUrl || null,
      official_pdf_url: officialPdfUrl.trim()
        ? officialPdfUrl.trim()
        : (gazetteUrl.trim()
            ? (gazetteUrl.trim().startsWith('http://') || gazetteUrl.trim().startsWith('https://') ? gazetteUrl.trim() : 'https://' + gazetteUrl.trim())
            : null),
      gallery_images: galleryImages,
      gallery_pdfs: finalGalleryPdfs,
      replaceImages: true,
      replacePdfs: true,
      post_to_facebook: status === 'published' ? postToFacebook : false,
      post_to_whatsapp: status === 'published' ? postToWhatsApp : false,
    };
    onSubmit(data);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {validationError && (
        <div className="bg-red-50 text-red-700 text-sm px-4 py-3 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> {validationError}
        </div>
      )}

      {/* Post Type */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">Post Type</label>
        <div className="flex flex-wrap gap-2">
          {(['text', 'image', 'pdf'] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setPostType(type)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border font-medium text-sm transition-all ${
                postType === type
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              {type === 'text' && <Type className="w-4 h-4" />}
              {type === 'image' && <ImageIcon className="w-4 h-4" />}
              {type === 'pdf' && <FileText className="w-4 h-4" />}
              {type === 'text' ? 'Text Notice' : type === 'image' ? 'Image Notice' : 'PDF Notice'}
            </button>
          ))}
        </div>
      </div>

      {/* Status */}
      <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
        <label className="block text-sm font-medium text-slate-700 mb-2">Status</label>
        <div className="flex flex-wrap gap-2 mb-3">
          {(['draft', 'published'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border font-medium text-sm transition-all ${
                status === s
                  ? s === 'published'
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-amber-500 border-amber-500 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              {s === 'published' ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
              {s === 'published' ? 'Published' : 'Draft'}
            </button>
          ))}
        </div>

        {/* Social Media Auto-Poster Toggles */}
        {status === 'published' && (
          <div className="mt-4 pt-3 border-t border-slate-200 space-y-2">
            <span className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Social Media Auto-Publishing</span>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={postToFacebook}
                  onChange={(e) => setPostToFacebook(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                />
                <span>Auto-Post to <strong>Facebook Page</strong></span>
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={postToWhatsApp}
                  onChange={(e) => setPostToWhatsApp(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300"
                />
                <span>Auto-Broadcast to <strong>WhatsApp Channel</strong></span>
              </label>
            </div>
          </div>
        )}

        <p className="text-xs text-slate-500 mt-2">
          {status === 'published'
            ? 'This job will be visible to the public on the website and broadcast to selected social channels.'
            : 'This job will be saved as a draft and only visible in the admin dashboard.'}
        </p>
      </div>

      {/* Job Classification */}
      <div className={`rounded-lg p-4 border transition-colors ${!isGovernment && !isOverseas && !isPrivateSector && validationError ? 'bg-red-50 border-red-300' : 'bg-slate-50 border-slate-200'}`}>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-sm font-semibold text-slate-800">Job Classification *</label>
          <span className="text-xs text-red-600 font-medium">(Must select at least one)</span>
        </div>
        <div className="flex flex-wrap gap-6 mt-1">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isGovernment}
              onChange={(e) => {
                const checked = e.target.checked;
                setIsGovernment(checked);
                if (checked && !isOverseas) setCountryId(sriLankaId);
                if (checked && !categoryId && govCategory) {
                  setCategoryId(govCategory.id);
                }
              }}
              className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
            />
            <span className="text-sm font-medium text-slate-700">Government</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isOverseas}
              onChange={(e) => {
                setIsOverseas(e.target.checked);
                if (!e.target.checked) setCountryId(sriLankaId);
                else setCountryId('');
              }}
              className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
            />
            <span className="text-sm font-medium text-slate-700">Overseas</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isPrivateSector}
              onChange={(e) => {
                setIsPrivateSector(e.target.checked);
                if (e.target.checked && !isOverseas) setCountryId(sriLankaId);
              }}
              className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
            />
            <span className="text-sm font-medium text-slate-700">Private Sector</span>
          </label>
        </div>

        {isGovernment && (
          <div className="mt-3 p-3 bg-amber-50 dark:bg-amber-950/40 rounded-lg border border-amber-200 dark:border-amber-900/50 space-y-3">
            <p className="text-xs text-amber-800 dark:text-amber-300 font-medium flex items-center gap-1.5">
              <span>🛡️</span>
              <span>Government Job ලෙස සලකුණු කර ඇති නිසා, Job Page එකෙහි <strong>"විශේෂ සටහන (Disclaimer)"</strong> Box එක ස්වයංක්‍රීයවම පෙනෙනු ඇත.</span>
            </p>

            {/* Method 2: Notice Source Selection (ගැසට් පත්‍රය ද? නැතහොත් ආයතනික නිවේදනයක් ද?) */}
            <div className="pt-2 border-t border-amber-200/80 dark:border-amber-900/40">
              <label className="block text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider mb-2">
                📜 දැන්වීමේ මූලාශ්‍රය (Notice Source) *
              </label>
              <div className="flex flex-wrap gap-4 p-2.5 bg-white/80 dark:bg-slate-900/80 rounded-lg border border-amber-200 dark:border-amber-800">
                <label className="flex items-center gap-2 text-xs md:text-sm font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    name="govNoticeType"
                    value="gazette"
                    checked={govNoticeType === 'gazette'}
                    onChange={() => setGovNoticeType('gazette')}
                    className="w-4 h-4 text-amber-600 focus:ring-amber-500 border-slate-300"
                  />
                  <span>🏛️ රජයේ නිල ගැසට් පත්‍රය (Official Gazette)</span>
                </label>
                <label className="flex items-center gap-2 text-xs md:text-sm font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    name="govNoticeType"
                    value="institutional"
                    checked={govNoticeType === 'institutional'}
                    onChange={() => setGovNoticeType('institutional')}
                    className="w-4 h-4 text-amber-600 focus:ring-amber-500 border-slate-300"
                  />
                  <span>📑 රජයේ / අර්ධ රාජ්‍ය නිල නිවේදනය (Institutional Notice / Circular / Newspaper)</span>
                </label>
              </div>

              {govNoticeType === 'gazette' ? (
                <div className="mt-3">
                  <label className="block text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider mb-1">
                    🏛️ Official Gazette Web Link (රාජ්‍ය ගැසට් Web Link - optional)
                  </label>
                  <input
                    type="url"
                    value={gazetteUrl}
                    onChange={(e) => setGazetteUrl(e.target.value)}
                    placeholder="e.g. https://documents.gov.lk/files/gz/2026/8/2026-08-01(I-I)S.pdf"
                    className="w-full px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-800 text-slate-900 dark:text-white bg-white dark:bg-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm font-medium"
                  />
                  <p className="text-[11px] text-amber-700 dark:text-amber-300/80 mt-1 italic">
                    ℹ️ මෙහි Link එකක් දැමූ විට, Job Page එකෙහි Disclaimer Box එක තුළ <strong>"🌐 Visit Official Gazette Portal"</strong> Button එක පෙනෙනු ඇත.
                  </p>
                </div>
              ) : (
                <div className="mt-3">
                  <label className="block text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider mb-1">
                    📑 Official Source / Institution Web Link (නිල ආයතනික වෙබ් අඩවිය / මූලාශ්‍ර Link - optional)
                  </label>
                  <input
                    type="url"
                    value={gazetteUrl}
                    onChange={(e) => setGazetteUrl(e.target.value)}
                    placeholder="e.g. ආයතනයේ නිල වෙබ් අඩවිය හෝ නිවේදන ලින්ක් එක (optional)"
                    className="w-full px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-800 text-slate-900 dark:text-white bg-white dark:bg-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm font-medium"
                  />
                  <p className="text-[11px] text-amber-700 dark:text-amber-300/80 mt-1 italic">
                    ℹ️ ගැසට් නොවන නිවේදන සඳහා Job Page එකෙහි <strong>"නිල රැකියා නිවේදනය (Official Job Notice PDF)"</strong> ලෙස පෙන්වනු ඇත.
                  </p>
                </div>
              )}
            </div>

            {/* 🏛️ State Sector (රාජ්‍ය අංශය) Selector & Quick 1-Click Picker */}
            <div className="pt-2.5 border-t border-amber-200/80 dark:border-amber-900/40">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                  🏛️ රාජ්‍ය අංශය (Government State Sector - Quick Select)
                </label>
                <span className="text-[10px] text-amber-700 dark:text-amber-300 font-medium">
                  {selectedGovSector !== 'all' 
                    ? `අංශය: ${STATE_SECTORS.find(s => s.id === selectedGovSector)?.name_si}`
                    : 'ආයතන 150+ ක්ෂණික තේරීම'}
                </span>
              </div>

              {/* Sector Pills */}
              <div className="flex flex-wrap gap-1.5 mb-2">
                {STATE_SECTORS.map((sec) => {
                  const isSelected = selectedGovSector === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setSelectedGovSector(sec.id)}
                      className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-all flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-amber-600 text-white shadow-xs font-bold scale-[1.02]'
                          : 'bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60 hover:bg-amber-100/70'
                      }`}
                    >
                      <span>{sec.icon}</span>
                      <span>{sec.name_si}</span>
                    </button>
                  );
                })}
              </div>

              {/* Quick 1-Click Institution Pills */}
              <div className="bg-white/90 dark:bg-slate-900/90 p-2.5 rounded-lg border border-amber-200/60 dark:border-amber-800/40 mt-1">
                <div className="text-[10px] uppercase font-bold text-amber-800 dark:text-amber-300 mb-1.5 flex items-center justify-between">
                  <span>
                    ⚡ 1-Click Company Fill ({selectedGovSector === 'all' ? 'සියලුම ආයතන (All Institutions)' : STATE_SECTORS.find(s => s.id === selectedGovSector)?.name_si}):
                  </span>
                  <span className="text-[10px] text-slate-500 font-normal">Click to set Company</span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                  {STATE_INSTITUTIONS.filter(i => selectedGovSector === 'all' || i.sector === selectedGovSector).map((inst) => {
                    const englishName = `${inst.name_en} (${inst.short_name})`;
                    const sinhalaName = inst.name_si ? `${inst.name_si} (${inst.short_name})` : '';
                    const isChosen = company === englishName || 
                      (Boolean(sinhalaName) && company === sinhalaName) || 
                      company === inst.name_si || 
                      company === inst.name_en || 
                      (Boolean(company) && (
                        company.includes(inst.short_name) || 
                        (Boolean(inst.name_si) && company.includes(inst.name_si))
                      ));
                    return (
                      <button
                        key={inst.id}
                        type="button"
                        onClick={() => {
                          if (selectedGovSector === 'all' && inst.sector) {
                            setSelectedGovSector(inst.sector);
                          }
                          // Smart fill: if title contains Sinhala characters, prefer Sinhala name
                          const isSinhalaTitle = /[\u0D80-\u0DFF]/.test(title);
                          let targetVal = isSinhalaTitle && inst.name_si ? sinhalaName : englishName;
                          // If clicked again, toggle between Sinhala and English
                          if (company === targetVal && sinhalaName) {
                            targetVal = targetVal === sinhalaName ? englishName : sinhalaName;
                          }
                          setCompany(targetVal);
                          if (!categoryId && govCategory) {
                            setCategoryId(govCategory.id);
                          }
                        }}
                        className={`text-xs px-2 py-1 rounded-md text-left transition-all flex items-center gap-1.5 ${
                          isChosen
                            ? 'bg-amber-600 text-white font-bold shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 hover:bg-amber-50 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                        }`}
                        title={`${inst.name_si} - ${inst.name_en}`}
                      >
                        <span>{inst.icon}</span>
                        <span className="truncate max-w-[200px]">{inst.short_name || inst.name_en}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Job Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Job Title *</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div className="relative">
          <label className="block text-sm font-medium text-slate-700 mb-1">Company/Organization *</label>
          <input 
            type="text" 
            value={company} 
            onChange={(e) => {
              const val = e.target.value;
              setCompany(val);
              if (val.trim().length >= 2) {
                const q = val.toLowerCase().trim();
                const isSinhalaQuery = /[\u0D80-\u0DFF]/.test(q);
                const govMatches = STATE_INSTITUTIONS
                  .filter(i => i.name_si.toLowerCase().includes(q) || i.name_en.toLowerCase().includes(q) || i.short_name.toLowerCase().includes(q) || i.keywords.toLowerCase().includes(q))
                  .slice(0, 5)
                  .map(i => ({ 
                    name: isSinhalaQuery && i.name_si ? `${i.name_si} (${i.short_name})` : `${i.name_en} (${i.short_name})`, 
                    icon: i.icon, 
                    sector: i.sector_name, 
                    isGov: true 
                  }));

                const pvtMatches = CORPORATE_COMPANIES
                  .filter(c => c.name.toLowerCase().includes(q) || c.brand.toLowerCase().includes(q) || c.keywords.toLowerCase().includes(q))
                  .slice(0, 4)
                  .map(c => ({ name: `${c.name} (${c.brand})`, icon: c.icon, sector: c.sector_label, isGov: false }));

                const combined = [...govMatches, ...pvtMatches].slice(0, 6);
                setCompanySuggestions(combined);
                setShowSuggestions(combined.length > 0);
              } else {
                setShowSuggestions(false);
              }
            }}
            onFocus={() => {
              if (companySuggestions.length > 0) setShowSuggestions(true);
            }}
            required 
            placeholder="Type company or ministry name..."
            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500" 
          />

          {/* Smart Auto-Suggest Dropdown */}
          {showSuggestions && companySuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 max-h-56 overflow-y-auto">
              <div className="px-3 py-1 text-[10px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100 flex items-center justify-between">
                <span>Smart Auto-Suggest</span>
                <button 
                  type="button" 
                  onClick={() => setShowSuggestions(false)}
                  className="text-slate-400 hover:text-slate-600 text-xs"
                >
                  ✕
                </button>
              </div>
              {companySuggestions.map((sug, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setCompany(sug.name);
                    if (sug.isGov) {
                      setIsGovernment(true);
                      setIsPrivateSector(false);
                      const matched = STATE_INSTITUTIONS.find(i => `${i.name_en} (${i.short_name})` === sug.name || sug.name.includes(i.short_name));
                      if (matched && matched.sector) {
                        setSelectedGovSector(matched.sector);
                      }
                      if (!categoryId && govCategory) {
                        setCategoryId(govCategory.id);
                      }
                    } else {
                      setIsPrivateSector(true);
                      setIsGovernment(false);
                    }
                    setShowSuggestions(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center justify-between gap-2 border-b border-slate-50 last:border-0 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base">{sug.icon}</span>
                    <span className="font-semibold text-xs text-slate-800 truncate">{sug.name}</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    sug.isGov 
                      ? 'bg-blue-100 text-blue-700' 
                      : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {sug.sector}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 🔗 Custom URL Slug (SEO Link) */}
        <div className="md:col-span-2 bg-blue-50/50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-blue-100 dark:border-slate-700">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs md:text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <LinkIcon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Custom URL Slug (SEO Link)</span>
              <span className="text-[11px] font-normal text-slate-500 hidden sm:inline">(Google & Social Media Link)</span>
            </label>
            <button
              type="button"
              onClick={handleAutoGenerateSlug}
              title="Generate clean English URL slug from title & company"
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1 bg-white dark:bg-slate-800 px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-700/60 hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors shadow-xs"
            >
              ⚡ Auto-Generate
            </button>
          </div>

          <div className="flex items-stretch rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 shadow-xs">
            <span className="inline-flex items-center px-3 text-xs md:text-sm font-mono text-slate-500 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 select-none shrink-0">
              https://www.jobnews.lk/jobs/
            </span>
            <input
              type="text"
              value={customSlug}
              onChange={(e) => handleSlugChange(e.target.value)}
              placeholder="e.g. lecturer-sri-lanka-planetarium"
              className="flex-1 px-3 py-2 text-xs md:text-sm font-mono text-slate-900 dark:text-white bg-transparent focus:outline-none min-w-0"
            />
            {customSlug && (
              <button
                type="button"
                onClick={() => {
                  setCustomSlug('');
                  setSlugManuallyEdited(false);
                }}
                className="px-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
                title="Clear custom slug"
              >
                ✕
              </button>
            )}
          </div>

          <div className="mt-2 flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-1">
            <div className="truncate">
              <span className="text-slate-400">Live URL: </span>
              <span className="font-mono text-blue-600 dark:text-blue-400 font-medium">
                https://www.jobnews.lk/jobs/{customSlug || (title ? generateJobSlug(title, company) : 'your-job-link')}
              </span>
            </div>
            <span className="text-[11px] text-slate-400 shrink-0">English letters, numbers & hyphens</span>
          </div>
        </div>

        {isOverseas ? (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-slate-700">Country *</label>
              <button
                type="button"
                onClick={() => setShowAddCountry(!showAddCountry)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                <Plus className="w-3.5 h-3.5" /> {showAddCountry ? 'Close' : 'Add New Country'}
              </button>
            </div>
            {showAddCountry ? (
              <div className="flex gap-2 mb-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <input
                  type="text"
                  placeholder="Type country name (e.g. Qatar, Japan, South Korea)"
                  value={newCountryName}
                  onChange={(e) => setNewCountryName(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-sm rounded-md border border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreateCountry(); } }}
                />
                <button
                  type="button"
                  onClick={handleCreateCountry}
                  disabled={addingCountry || !newCountryName.trim()}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-md disabled:opacity-50"
                >
                  {addingCountry ? 'Saving...' : 'Save'}
                </button>
              </div>
            ) : null}
            <select value={countryId || ''} onChange={(e) => setCountryId(e.target.value)} required className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none bg-white">
              <option value="">Select country</option>
              {safeCountryList.filter((c) => c && typeof c === 'object' && c.slug !== 'sri-lanka').map((c) => <option key={c.id || Math.random()} value={c.id || ''}>{c.name || 'Unknown'}</option>)}
            </select>
          </div>
        ) : (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Country</label>
            <input
              type="text"
              value="Sri Lanka"
              readOnly
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed"
            />
          </div>
        )}
        <div>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5">
              <label className="block text-sm font-medium text-slate-700">Category</label>
              {isGovernment && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                  🏛️ Gov Mode
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowAddCat(!showAddCat)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              <Plus className="w-3.5 h-3.5" /> {showAddCat ? 'Close' : 'Add New Category'}
            </button>
          </div>
          {showAddCat ? (
            <div className="flex gap-2 mb-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <input
                type="text"
                placeholder="Type new category name (e.g. Design, Education)"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="flex-1 px-3 py-1.5 text-sm rounded-md border border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreateCategory(); } }}
              />
              <button
                type="button"
                onClick={handleCreateCategory}
                disabled={addingCat || !newCatName.trim()}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-md disabled:opacity-50"
              >
                {addingCat ? 'Saving...' : 'Save'}
              </button>
            </div>
          ) : null}
          <select 
            value={categoryId || ''} 
            onChange={(e) => setCategoryId(e.target.value)} 
            className={`w-full px-3 py-2.5 rounded-lg border text-slate-900 focus:outline-none focus:ring-2 appearance-none bg-white ${
              isGovernment 
                ? 'border-amber-300 focus:ring-amber-500 font-medium' 
                : 'border-slate-200 focus:ring-blue-500'
            }`}
          >
            <option value="">Select category</option>
            {isGovernment && govCategory && (
              <option value={govCategory.id} className="font-bold text-amber-800 bg-amber-50">
                🏛️ {govCategory.name} (රජයේ සාමාන්‍ය පත්වීම් / Default)
              </option>
            )}
            {isGovernment && (
              <option disabled value="">────────── වෘත්තීය ක්ෂේත්‍ර (Specialized Fields) ──────────</option>
            )}
            {safeCategoryList
              .filter((c) => c && typeof c === 'object' && (!isGovernment || c.id !== govCategory?.id))
              .map((c) => (
                <option key={c.id || Math.random()} value={c.id || ''}>
                  {c.name || 'Unknown'}
                </option>
              ))}
          </select>
          {isGovernment && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 italic">
              💡 සාමාන්‍ය රජයේ පත්වීම් සඳහා <strong>Government & Public Sector</strong> ද, ඉංජිනේරු/IT/ගිණුම්කරණ සඳහා එම විශේෂිත වෘත්තියද තෝරන්න.
            </p>
          )}
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Location</label>
          <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Colombo, New York" className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Salary (optional)</label>
          <input type="text" value={salary} onChange={(e) => setSalary(e.target.value)} placeholder="e.g. $80,000 - $100,000" className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Posted Date *</label>
          <input type="date" value={postedDate} onChange={(e) => setPostedDate(e.target.value)} required className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Closing Date *</label>
          <input type="date" value={closingDate} onChange={(e) => setClosingDate(e.target.value)} required className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>

      {/* Apply Method */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">Apply Method (අයදුම් කිරීමේ ක්‍රමය) *</label>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          {[
            { id: 'online', label: '🌐 Apply Online (Online පමණි)', desc: 'වෙබ් අඩවිය හෝ portal එකෙන් පමණක් අයදුම් කිරීමට' },
            { id: 'post', label: '📮 Registered Post (තැපෑලෙන් පමණි)', desc: 'සාමාන්‍ය රජයේ ගැසට් සහ තැපැල් අයදුම්පත් සඳහා' },
            { id: 'dual', label: '⚡ Online + Registered Post', desc: 'Online Form පුරවා තැපෑලෙන්ද යැවිය යුතු රැකියා සඳහා' },
            { id: 'email', label: '📧 Apply by Email', desc: 'CV එක Email මගින් යැවීමට' },
            { id: 'phone', label: '📞 Phone Number', desc: 'දුරකථනය මගින් සම්බන්ධ වීමට' },
            { id: 'in_person', label: '🏢 Apply In Person', desc: 'ආයතනයට සෘජුවම පැමිණීමට' },
          ].map((item) => (
            <label
              key={item.id}
              onClick={() => setApplyMethod(item.id as any)}
              className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                applyMethod === item.id
                  ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-500 ring-2 ring-blue-500/20 text-blue-900 dark:text-blue-100'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 text-slate-700 dark:text-slate-300'
              }`}
            >
              <input
                type="radio"
                name="applyMethod"
                value={item.id}
                checked={applyMethod === item.id}
                onChange={() => setApplyMethod(item.id as any)}
                className="mt-0.5 w-4 h-4 text-blue-600 border-slate-300 focus:ring-blue-500"
              />
              <div className="flex-1 min-w-0">
                <span className="text-xs sm:text-sm font-bold block">{item.label}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight block mt-0.5">{item.desc}</span>
              </div>
            </label>
          ))}
        </div>

        {/* 1. Pure Online */}
        {applyMethod === 'online' && (
          <div className="mt-3">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Direct Application URL (අයදුම් කිරීමේ Link එක) *
            </label>
            <input
              type="text"
              value={applyUrl}
              onChange={(e) => setApplyUrl(e.target.value)}
              placeholder="Application URL (e.g. www.doenets.lk or https://...)"
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
            />
          </div>
        )}

        {/* 2. Pure Email */}
        {applyMethod === 'email' && (
          <div className="mt-3">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Application Email Address (විද්‍යුත් තැපෑල) *
            </label>
            <input
              type="email"
              value={applyEmail}
              onChange={(e) => setApplyEmail(e.target.value)}
              placeholder="Application email address (e.g. careers@company.com)"
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
          </div>
        )}

        {/* 3. Pure Phone */}
        {applyMethod === 'phone' && (
          <div className="mt-3">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Contact Phone Number (දුරකථන අංකය) *
            </label>
            <input
              type="tel"
              value={applyPhone}
              onChange={(e) => setApplyPhone(e.target.value)}
              placeholder="Phone number (e.g. 0112345678)"
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
          </div>
        )}

        {/* 4. Dual Apply: Online + Registered Post */}
        {applyMethod === 'dual' && (
          <div className="mt-3 space-y-4 bg-gradient-to-br from-blue-50/90 via-indigo-50/40 to-blue-50/90 dark:from-slate-800/80 dark:to-slate-800/50 p-4 sm:p-5 rounded-xl border-2 border-blue-300 dark:border-blue-800 shadow-xs">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                ⚡
              </span>
              <span className="font-bold text-blue-900 dark:text-blue-300 text-sm">
                ද්විත්ව පියවර අයදුම්පත (Two-Step Application: Online + Registered Post)
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              මෙම රැකියාව සඳහා අයදුම්කරුවන් පළමුව අන්තර්ජාලය (Online Form) හරහා අයදුම් කර, අනතුරුව ලේඛන ලියාපදිංචි තැපෑලෙන්ද යැවිය යුතුය.
            </p>

            {/* Step 1: Online Application Portal / Form URL */}
            <div className="space-y-1 bg-white dark:bg-slate-900 p-3.5 rounded-lg border border-blue-200 dark:border-slate-700">
              <label className="block text-xs font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
                <span>🌐</span>
                <span>Step 1: Online Application Portal / Form URL (මාර්ගගත අයදුම් Link එක) *</span>
              </label>
              <input
                type="url"
                value={postOnlineUrl || applyUrl}
                onChange={(e) => {
                  setPostOnlineUrl(e.target.value);
                  setApplyUrl(e.target.value);
                }}
                placeholder="e.g. https://script.google.com/... හෝ ආයතනික Online Application Form Link එක"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white bg-white dark:bg-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-mono"
              />
              <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                ℹ️ අයදුම්කරුට මෙම Link එක හරහා කෙලින්ම Form එක පිරවිය හැක.
              </p>
            </div>

            {/* Step 2: Postal Address */}
            <div className="space-y-1 bg-white dark:bg-slate-900 p-3.5 rounded-lg border border-blue-200 dark:border-slate-700">
              <label className="block text-xs font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
                <span>📮</span>
                <span>Step 2: Exact Postal Address (ලියාපදිංචි තැපැල් ලිපිනය පමණක්) *</span>
              </label>
              <textarea
                value={applyAddress}
                onChange={(e) => setApplyAddress(e.target.value)}
                rows={3}
                placeholder="e.g. සාමාන්‍යාධිකාරී, සී/ස අධ්‍යාපන සේවා නියුක්තිකයින්ගේ සමුපකාර සමිතිය, අංක 123..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white bg-white dark:bg-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y text-sm font-medium"
              />
              <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                ✅ පරිශීලකයා "Copy Address" ක්ලික් කළ විට Copy වන්නේ මෙහි ඇති ලිපිනය පමණි.
              </p>
            </div>

            {/* Step 3: Instructions / Notes */}
            <div className="space-y-1 bg-white dark:bg-slate-900 p-3.5 rounded-lg border border-blue-200 dark:border-slate-700">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <span>📋</span>
                <span>Step 3: Special Instructions / Notes (විශේෂ උපදෙස්/සටහන් - optional)</span>
              </label>
              <textarea
                value={applyInstructions}
                onChange={(e) => setApplyInstructions(e.target.value)}
                rows={2}
                placeholder="e.g. අන්තර්ජාලය හරහා අයදුම් කර, එහි මුද්‍රිත පිටපත සහ සහතිකපත්වල සහතික කළ පිටපත් ලියාපදිංචි තැපෑලෙන් එවිය යුතුය."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white bg-white dark:bg-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y text-sm"
              />
            </div>
          </div>
        )}

        {/* 5. Pure Registered Post */}
        {applyMethod === 'post' && (
          <div className="mt-3 space-y-4 bg-blue-50/60 dark:bg-slate-800/40 p-4 rounded-xl border border-blue-200 dark:border-slate-800">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider">
                💡 1. Application Instructions / Notes (අයදුම්කිරීමේ විශේෂ උපදෙස්/සටහන් - optional)
              </label>
              <textarea
                value={applyInstructions}
                onChange={(e) => setApplyInstructions(e.target.value)}
                rows={2}
                placeholder="e.g. ලේකම්ගේ සදහන් වන ආකාරයට, ඔබගේ අයදුම්පත ලියාපදිංචි තැපෑලෙන් පමණක් යැවිය යුතුය. අයදුම්පත A4 ප්‍රමාණයේ කඩදාසියක සකස් කර..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white bg-white dark:bg-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y text-sm"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                ℹ️ මෙම උපදෙස් Job Page එකෙහි උඩින් වෙනම ලස්සන Blue Notice Banner එකක පෙනෙනු ඇත (Copy Address එකට එකතු නොවේ).
              </p>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider">
                📮 2. Exact Postal Address Only (තැපැල් ලිපිනය පමණක් - optional)
              </label>
              <textarea
                value={applyAddress}
                onChange={(e) => setApplyAddress(e.target.value)}
                rows={3}
                placeholder="e.g. ලේකම්, විදේශ කටයුතු අමාත්‍යාංශය, ජනරජ ගොඩනැගිල්ල, කොළඹ 01."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white bg-white dark:bg-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y text-sm font-medium"
              />
              <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                ✅ පරිශීලකයා "Copy Address" Button එක ක්ලික් කළ විට Copy වන්නේ මෙහි ඇති ලිපිනය පමණි!
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Description */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label className="block text-sm font-semibold text-slate-900 dark:text-white">Description *</label>
            {formatNotice === 'desc' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 rounded-full animate-pulse">
                ✨ Smart Formatted!
              </span>
            )}
          </div>
          {/* Dedicated Description Formatting Toolbar */}
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              title="Bullet List (ලක්ෂ්‍ය)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(descriptionRef.current, description, setDescription, 'bullet')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            >
              <List className="w-3.5 h-3.5 text-blue-600" />
              <span>• Bullet</span>
            </button>
            <button
              type="button"
              title="Numbered List (අංක)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(descriptionRef.current, description, setDescription, 'number')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            >
              <ListOrdered className="w-3.5 h-3.5 text-blue-600" />
              <span>1. Number</span>
            </button>
            <button
              type="button"
              title="Bold Text (තද අකුරු)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(descriptionRef.current, description, setDescription, 'bold')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            >
              <Bold className="w-3.5 h-3.5 text-blue-600" />
              <span>B</span>
            </button>
            <button
              type="button"
              title="Italic Text (ඇල අකුරු)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(descriptionRef.current, description, setDescription, 'italic')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium italic text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            >
              <Italic className="w-3.5 h-3.5 text-blue-600" />
              <span>I</span>
            </button>
            <button
              type="button"
              title="Underline Text (යටින් ඉරක්)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(descriptionRef.current, description, setDescription, 'underline')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium underline text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            >
              <Underline className="w-3.5 h-3.5 text-blue-600" />
              <span>U</span>
            </button>
            <button
              type="button"
              title="Subheading (මාතෘකාව)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(descriptionRef.current, description, setDescription, 'heading')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            >
              <Heading className="w-3.5 h-3.5 text-blue-600" />
              <span>Heading</span>
            </button>

            {/* Color Palette Popover */}
            <div className="relative">
              <button
                type="button"
                title="Text Color & Highlight (පාට කිරීම)"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setShowDescColorPicker(!showDescColorPicker);
                  setShowReqColorPicker(false);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border transition-colors shadow-2xs ${
                  showDescColorPicker
                    ? 'bg-blue-100 text-blue-700 border-blue-400 dark:bg-blue-900 dark:text-blue-200'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-slate-800'
                }`}
              >
                <Palette className="w-3.5 h-3.5 text-blue-600" />
                <span>Color</span>
              </button>
              {showDescColorPicker && (
                <div className="absolute right-0 top-full mt-1.5 z-30 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 p-2 min-w-[170px] space-y-1">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-0.5">
                    Select Color
                  </div>
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        applyTextFormat(descriptionRef.current, description, setDescription, 'color', c.id);
                        setShowDescColorPicker(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-left rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${c.dotClass}`} />
                      <span className="font-medium">{c.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Smart Gemini Auto Format */}
            <button
              type="button"
              title="Gemini Smart Format (ස්වයංක්‍රීයව Gemini bullets & spaces සැකසීම)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(descriptionRef.current, description, setDescription, 'geminiFormat', undefined, 'desc')}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/60 rounded border border-purple-200 dark:border-purple-800/80 transition-colors shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>✨ Auto Format</span>
            </button>
          </div>
        </div>
        <textarea
          ref={descriptionRef}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onPaste={(e) => handleSmartPaste(e, description, setDescription, 'desc')}
          onFocus={() => {
            setShowDescColorPicker(false);
            setShowReqColorPicker(false);
          }}
          required
          rows={5}
          placeholder="Enter job description or paste directly from Gemini..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y text-sm font-medium leading-relaxed"
        />
      </div>

      {/* Requirements */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label className="block text-sm font-semibold text-slate-900 dark:text-white">Requirements (සුදුසුකම්)</label>
            {formatNotice === 'req' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 rounded-full animate-pulse">
                ✨ Smart Formatted!
              </span>
            )}
          </div>
          {/* Dedicated Requirements Formatting Toolbar */}
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              title="Bullet List (ලක්ෂ්‍ය)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(requirementsRef.current, requirements, setRequirements, 'bullet')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            >
              <List className="w-3.5 h-3.5 text-blue-600" />
              <span>• Bullet</span>
            </button>
            <button
              type="button"
              title="Numbered List (අංක)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(requirementsRef.current, requirements, setRequirements, 'number')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            >
              <ListOrdered className="w-3.5 h-3.5 text-blue-600" />
              <span>1. Number</span>
            </button>
            <button
              type="button"
              title="Bold Text (තද අකුරු)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(requirementsRef.current, requirements, setRequirements, 'bold')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            >
              <Bold className="w-3.5 h-3.5 text-blue-600" />
              <span>B</span>
            </button>
            <button
              type="button"
              title="Italic Text (ඇල අකුරු)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(requirementsRef.current, requirements, setRequirements, 'italic')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium italic text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            >
              <Italic className="w-3.5 h-3.5 text-blue-600" />
              <span>I</span>
            </button>
            <button
              type="button"
              title="Underline Text (යටින් ඉරක්)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(requirementsRef.current, requirements, setRequirements, 'underline')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium underline text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            >
              <Underline className="w-3.5 h-3.5 text-blue-600" />
              <span>U</span>
            </button>
            <button
              type="button"
              title="Subheading (මාතෘකාව)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(requirementsRef.current, requirements, setRequirements, 'heading')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            >
              <Heading className="w-3.5 h-3.5 text-blue-600" />
              <span>Heading</span>
            </button>

            {/* Color Palette Popover */}
            <div className="relative">
              <button
                type="button"
                title="Text Color & Highlight (පාට කිරීම)"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setShowReqColorPicker(!showReqColorPicker);
                  setShowDescColorPicker(false);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border transition-colors shadow-2xs ${
                  showReqColorPicker
                    ? 'bg-blue-100 text-blue-700 border-blue-400 dark:bg-blue-900 dark:text-blue-200'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-slate-800'
                }`}
              >
                <Palette className="w-3.5 h-3.5 text-blue-600" />
                <span>Color</span>
              </button>
              {showReqColorPicker && (
                <div className="absolute right-0 top-full mt-1.5 z-30 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 p-2 min-w-[170px] space-y-1">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-0.5">
                    Select Color
                  </div>
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        applyTextFormat(requirementsRef.current, requirements, setRequirements, 'color', c.id);
                        setShowReqColorPicker(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-left rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${c.dotClass}`} />
                      <span className="font-medium">{c.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Smart Gemini Auto Format */}
            <button
              type="button"
              title="Gemini Smart Format (ස්වයංක්‍රීයව Gemini bullets & spaces සැකසීම)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat(requirementsRef.current, requirements, setRequirements, 'geminiFormat', undefined, 'req')}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/60 rounded border border-purple-200 dark:border-purple-800/80 transition-colors shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>✨ Auto Format</span>
            </button>
          </div>
        </div>
        <textarea
          ref={requirementsRef}
          value={requirements}
          onChange={(e) => setRequirements(e.target.value)}
          onPaste={(e) => handleSmartPaste(e, requirements, setRequirements, 'req')}
          onFocus={() => {
            setShowDescColorPicker(false);
            setShowReqColorPicker(false);
          }}
          rows={4}
          placeholder="List qualifications, experience, skills or paste directly from Gemini..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white bg-white dark:bg-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y text-sm font-medium leading-relaxed"
        />
      </div>

      {/* ========== UPLOADS ========== */}
      <div className="border-t border-slate-200 pt-6">
        <h3 className="text-base font-semibold text-slate-900 mb-4">Files & Media</h3>

        {/* IMAGE NOTICE uploads */}
        {postType === 'image' && (
          <div className="space-y-6">
            <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
              <h4 className="text-sm font-medium text-blue-800 mb-1">Image Notice</h4>
              <p className="text-xs text-blue-600">Upload one or more images for the job notice. The first image will be used as the thumbnail.</p>
            </div>
            <FileUpload
              bucket="job-images"
              folder="notices"
              accept="image/*"
              multiple={true}
              compress={true}
              value={galleryImages}
              onChange={setGalleryImages}
              label="Notice Images"
              required={true}
              maxFiles={20}
            />
            {galleryImages.length > 0 && (
              <p className="text-xs text-slate-500">The first image will be used as the thumbnail for job cards and listings.</p>
            )}
            <FileUpload
              bucket="job-pdfs"
              folder="notices"
              accept="application/pdf"
              multiple={false}
              value={officialPdfUrl ? [officialPdfUrl] : []}
              onChange={(urls) => setOfficialPdfUrl(urls[0] || '')}
              label="Official Notice PDF (optional)"
              maxFiles={1}
            />

            {/* Additional PDFs & Document Hints */}
            <div className="space-y-4">
              <FileUpload
                bucket="job-pdfs"
                folder="attachments"
                accept="application/pdf"
                multiple={true}
                value={galleryPdfs.map((p) => p.url)}
                onChange={(urls) => {
                  setGalleryPdfs((prev) => {
                    return urls.map((url) => {
                      const existing = prev.find((item) => item.url === url);
                      if (existing) return existing;
                      const defaultName = url.split('/').pop()?.replace(/^\d+-/, '') || 'Document.pdf';
                      return { url, filename: defaultName };
                    });
                  });
                }}
                label="Additional PDFs & Application Documents (optional)"
                maxFiles={10}
              />

              {galleryPdfs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic bg-blue-50/50 dark:bg-slate-800/30 p-3 rounded-lg border border-dashed border-blue-200 dark:border-slate-700">
                  💡 <strong>Tip:</strong> Click above to upload PDFs (e.g. Official Application Form, Gazette Notice, Syllabus). Once uploaded, editable title and hint text boxes will appear here for each document!
                </p>
              ) : (
                <div className="space-y-3 bg-blue-50/50 dark:bg-slate-800/40 p-4 rounded-xl border border-blue-200 dark:border-slate-800">
                  <span className="block text-xs font-semibold text-blue-800 dark:text-blue-300 uppercase tracking-wider">
                    📌 Document Hints & Labels for Applicants:
                  </span>
                  {galleryPdfs.map((pdf, idx) => (
                    <div key={pdf.url + idx} className="flex items-center gap-3 bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                      <FileText className="w-5 h-5 text-red-500 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1 font-medium">
                          Document {idx + 1} Hint / Title:
                        </label>
                        <input
                          type="text"
                          value={pdf.filename}
                          onChange={(e) => {
                            const updatedName = e.target.value;
                            setGalleryPdfs((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, filename: updatedName } : item))
                            );
                          }}
                          placeholder="e.g. Official Application Form (Sinhala), Marking Scheme, Gazette Notice"
                          className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setGalleryPdfs((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="Remove Document"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PDF NOTICE uploads */}
        {postType === 'pdf' && (
          <div className="space-y-6">
            <div className="bg-red-50 rounded-lg p-4 border border-red-200">
              <h4 className="text-sm font-medium text-red-800 mb-1">PDF Notice</h4>
              <p className="text-xs text-red-600">Upload the official PDF notice and a thumbnail image for job cards.</p>
            </div>
            <FileUpload
              bucket="job-pdfs"
              folder="notices"
              accept="application/pdf"
              multiple={false}
              value={officialPdfUrl ? [officialPdfUrl] : []}
              onChange={(urls) => setOfficialPdfUrl(urls[0] || '')}
              label="Official PDF Notice"
              required={true}
              maxFiles={1}
            />
            <FileUpload
              bucket="job-images"
              folder="thumbnails"
              accept="image/*"
              multiple={false}
              compress={true}
              maxWidth={800}
              maxHeight={800}
              value={thumbnailUrl ? [thumbnailUrl] : []}
              onChange={(urls) => setThumbnailUrl(urls[0] || '')}
              label="Thumbnail Image"
              required={true}
              maxFiles={1}
            />
            <FileUpload
              bucket="job-images"
              folder="notices"
              accept="image/*"
              multiple={true}
              compress={true}
              value={galleryImages}
              onChange={setGalleryImages}
              label="Additional Gallery Images (optional)"
              maxFiles={10}
            />

            {/* Additional PDFs & Document Hints */}
            <div className="space-y-4">
              <FileUpload
                bucket="job-pdfs"
                folder="attachments"
                accept="application/pdf"
                multiple={true}
                value={galleryPdfs.map((p) => p.url)}
                onChange={(urls) => {
                  setGalleryPdfs((prev) => {
                    return urls.map((url) => {
                      const existing = prev.find((item) => item.url === url);
                      if (existing) return existing;
                      const defaultName = url.split('/').pop()?.replace(/^\d+-/, '') || 'Document.pdf';
                      return { url, filename: defaultName };
                    });
                  });
                }}
                label="Additional PDFs & Application Documents (optional)"
                maxFiles={10}
              />

              {galleryPdfs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic bg-blue-50/50 dark:bg-slate-800/30 p-3 rounded-lg border border-dashed border-blue-200 dark:border-slate-700">
                  💡 <strong>Tip:</strong> Click above to upload PDFs (e.g. Official Application Form, Gazette Notice, Syllabus). Once uploaded, editable title and hint text boxes will appear here for each document!
                </p>
              ) : (
                <div className="space-y-3 bg-blue-50/50 dark:bg-slate-800/40 p-4 rounded-xl border border-blue-200 dark:border-slate-800">
                  <span className="block text-xs font-semibold text-blue-800 dark:text-blue-300 uppercase tracking-wider">
                    📌 Document Hints & Labels for Applicants:
                  </span>
                  {galleryPdfs.map((pdf, idx) => (
                    <div key={pdf.url + idx} className="flex items-center gap-3 bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                      <FileText className="w-5 h-5 text-red-500 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1 font-medium">
                          Document {idx + 1} Hint / Title:
                        </label>
                        <input
                          type="text"
                          value={pdf.filename}
                          onChange={(e) => {
                            const updatedName = e.target.value;
                            setGalleryPdfs((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, filename: updatedName } : item))
                            );
                          }}
                          placeholder="e.g. Official Application Form (Sinhala), Marking Scheme, Gazette Notice"
                          className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setGalleryPdfs((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="Remove Document"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TEXT NOTICE uploads */}
        {postType === 'text' && (
          <div className="space-y-6">
            <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
              <h4 className="text-sm font-medium text-slate-800 mb-1">Text Notice</h4>
              <p className="text-xs text-slate-600">No images or PDFs are required. You may optionally add a thumbnail or attachments.</p>
            </div>
            <FileUpload
              bucket="job-images"
              folder="thumbnails"
              accept="image/*"
              multiple={false}
              compress={true}
              maxWidth={800}
              maxHeight={800}
              value={thumbnailUrl ? [thumbnailUrl] : []}
              onChange={(urls) => setThumbnailUrl(urls[0] || '')}
              label="Thumbnail Image (optional)"
              maxFiles={1}
            />
            <FileUpload
              bucket="job-pdfs"
              folder="notices"
              accept="application/pdf"
              multiple={false}
              value={officialPdfUrl ? [officialPdfUrl] : []}
              onChange={(urls) => setOfficialPdfUrl(urls[0] || '')}
              label="Attachment PDF (optional)"
              maxFiles={1}
            />
            <FileUpload
              bucket="job-images"
              folder="notices"
              accept="image/*"
              multiple={true}
              compress={true}
              value={galleryImages}
              onChange={setGalleryImages}
              label="Additional Gallery Images (optional)"
              maxFiles={10}
            />

            {/* Additional PDFs & Document Hints */}
            <div className="space-y-4">
              <FileUpload
                bucket="job-pdfs"
                folder="attachments"
                accept="application/pdf"
                multiple={true}
                value={galleryPdfs.map((p) => p.url)}
                onChange={(urls) => {
                  setGalleryPdfs((prev) => {
                    return urls.map((url) => {
                      const existing = prev.find((item) => item.url === url);
                      if (existing) return existing;
                      const defaultName = url.split('/').pop()?.replace(/^\d+-/, '') || 'Document.pdf';
                      return { url, filename: defaultName };
                    });
                  });
                }}
                label="Additional PDFs & Application Documents (optional)"
                maxFiles={10}
              />

              {galleryPdfs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic bg-blue-50/50 dark:bg-slate-800/30 p-3 rounded-lg border border-dashed border-blue-200 dark:border-slate-700">
                  💡 <strong>Tip:</strong> Click above to upload PDFs (e.g. Official Application Form, Gazette Notice, Syllabus). Once uploaded, editable title and hint text boxes will appear here for each document!
                </p>
              ) : (
                <div className="space-y-3 bg-blue-50/50 dark:bg-slate-800/40 p-4 rounded-xl border border-blue-200 dark:border-slate-800">
                  <span className="block text-xs font-semibold text-blue-800 dark:text-blue-300 uppercase tracking-wider">
                    📌 Document Hints & Labels for Applicants:
                  </span>
                  {galleryPdfs.map((pdf, idx) => (
                    <div key={pdf.url + idx} className="flex items-center gap-3 bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                      <FileText className="w-5 h-5 text-red-500 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1 font-medium">
                          Document {idx + 1} Hint / Title:
                        </label>
                        <input
                          type="text"
                          value={pdf.filename}
                          onChange={(e) => {
                            const updatedName = e.target.value;
                            setGalleryPdfs((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, filename: updatedName } : item))
                            );
                          }}
                          placeholder="e.g. Official Application Form (Sinhala), Marking Scheme, Gazette Notice"
                          className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setGalleryPdfs((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="Remove Document"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Social Media Auto-Post Toggles */}
      <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
          📢 Social Media Auto-Publish Options:
        </span>
        <div className="flex flex-wrap items-center gap-6 text-xs text-slate-700 dark:text-slate-300">
          <label className="inline-flex items-center gap-2 cursor-pointer hover:text-blue-600">
            <input
              type="checkbox"
              checked={postToFacebook}
              onChange={(e) => setPostToFacebook(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
            />
            <span className="font-medium">📘 Auto-Post to Facebook Page</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer hover:text-emerald-600">
            <input
              type="checkbox"
              checked={postToWhatsApp}
              onChange={(e) => setPostToWhatsApp(e.target.checked)}
              className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
            />
            <span className="font-medium">🟢 Auto-Broadcast to WhatsApp Channel</span>
          </label>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
        <button type="button" onClick={onCancel} className="px-5 py-2.5 border border-slate-200 text-slate-700 font-medium rounded-lg hover:bg-slate-50 transition-colors">
          Cancel
        </button>
        <button type="submit" disabled={submitting} className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50">
          {submitting ? 'Saving...' : job ? 'Update Job' : 'Create Job'}
        </button>
      </div>
    </form>
  );
}
