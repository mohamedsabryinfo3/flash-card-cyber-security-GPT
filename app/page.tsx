"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, AudioLines, BookOpen, Bookmark, ChevronLeft,
  ChevronRight, Database, Layers3, Search, Shuffle, ShieldCheck,
  Sparkles, Volume2
} from "lucide-react";
import type { VocabularyTerm } from "@/lib/types";

type Locale = "ar" | "en";
const PAGE_SIZE = 36;
const FAVORITES_KEY = "cyber-vocabulary-favorites-v1";
const LANGUAGE_KEY = "cyber-vocabulary-language";

const copy = {
  ar: {
    title: "قاموس الأمن السيبراني | تعلّم المصطلحات",
    navLibrary: "المكتبة", navHow: "طريقة الاستخدام", admin: "لوحة الإدارة",
    eyebrow: "CYBERSECURITY VOCABULARY", heroLine1: "افهم المصطلح.", heroLine2: "واسمع نُطقه.",
    intro: "مكتبتك التفاعلية لمصطلحات الأمن السيبراني بالإنجليزية وترجمتها العربية. تعلّم كلمة بكلمة، واحفظ المصطلحات التي تحتاجها في طريقك إلى SOC.",
    start: "ابدأ التعلّم", directSpeech: "نطق إنجليزي مباشر",
    termCount: "مصطلح في المكتبة", categoryCount: "تصنيف", favoriteCount: "في المفضلة",
    listen: "مرّر للاستماع", listenSub: "اسمع النطق الإنجليزي",
    flip: "اضغط لقلب البطاقة", flipSub: "اكتشف المعنى بالعربية",
    save: "احفظ المهم", saveSub: "كوّن قائمتك الخاصة",
    libraryEyebrow: "YOUR LEARNING LIBRARY", library: "مكتبة المصطلحات",
    librarySub: "ابحث، صفّ المصطلحات، أو اختبر ذاكرتك.",
    search: "ابحث بالإنجليزية أو الترجمة العربية...", favorites: "المفضلة", random: "عشوائي",
    all: "الكل", listeningHint: "مرّر للاستماع • اضغط لمعرفة الترجمة",
    arabicMeaning: "المعنى بالعربية", backHint: "اضغط للعودة للمصطلح",
    emptyFavorites: "لم تحفظ أي مصطلحات بعد", emptyLibrary: "لا توجد مصطلحات هنا حتى الآن",
    emptyFavoritesSub: "اضغط علامة الحفظ على أي بطاقة لإضافتها للمفضلة.",
    emptyLibrarySub: "أضف أول مجموعة من المصطلحات من لوحة الإدارة، وستظهر هنا تلقائيًا.",
    addTerms: "إضافة مصطلحات", dbError: "قاعدة البيانات غير متصلة",
    dbErrorSub: "تحقق من إعداد DATABASE_URL وحالة قاعدة بيانات Neon في Vercel.",
    page: "صفحة", showing: "عرض", of: "من", footer: "تعلّم المصطلحات خطوة أقرب للاحتراف.",
    allCategories: "كل التصنيفات", favoriteRemoved: "تم تحديث المفضلة",
  },
  en: {
    title: "Cybersecurity Vocabulary | Learn the Terms",
    navLibrary: "Library", navHow: "How it works", admin: "Admin dashboard",
    eyebrow: "CYBERSECURITY VOCABULARY", heroLine1: "Learn the term.", heroLine2: "Hear it pronounced.",
    intro: "Your interactive library of cybersecurity terms in English with Arabic translations. Learn one term at a time and save the vocabulary you need on your SOC journey.",
    start: "Start learning", directSpeech: "Instant English pronunciation",
    termCount: "terms in library", categoryCount: "categories", favoriteCount: "favorites",
    listen: "Hover to listen", listenSub: "Hear the English pronunciation",
    flip: "Click to flip", flipSub: "Reveal the Arabic meaning",
    save: "Save important terms", saveSub: "Build your own list",
    libraryEyebrow: "YOUR LEARNING LIBRARY", library: "Vocabulary Library",
    librarySub: "Search, filter terms, or test your memory.",
    search: "Search English terms or Arabic meanings...", favorites: "Favorites", random: "Shuffle",
    all: "All", listeningHint: "Hover to listen • Click to reveal the meaning",
    arabicMeaning: "ARABIC MEANING", backHint: "Click to return to the term",
    emptyFavorites: "No saved terms yet", emptyLibrary: "No vocabulary here yet",
    emptyFavoritesSub: "Select the bookmark on any card to add it to your favorites.",
    emptyLibrarySub: "Add your first terms from the admin dashboard and they will appear here automatically.",
    addTerms: "Add vocabulary", dbError: "Database connection unavailable",
    dbErrorSub: "Check DATABASE_URL and the Neon database status in Vercel.",
    page: "Page", showing: "Showing", of: "of", footer: "Learn the language. Build your security skills.",
    allCategories: "All categories", favoriteRemoved: "Favorites updated",
  }
} as const;

const categoryLabels: Record<string, { ar: string; en: string }> = {
  Cybersecurity: { ar: "الأمن السيبراني", en: "Cybersecurity" },
  SOC: { ar: "مركز العمليات الأمنية", en: "SOC" },
  Networking: { ar: "الشبكات", en: "Networking" },
  "Network Security": { ar: "أمن الشبكات", en: "Network Security" },
  Linux: { ar: "لينكس", en: "Linux" },
  Windows: { ar: "ويندوز", en: "Windows" },
  "Active Directory": { ar: "الدليل النشط", en: "Active Directory" },
  "Threat Intelligence": { ar: "استخبارات التهديدات", en: "Threat Intelligence" },
  SIEM: { ar: "إدارة معلومات وأحداث الأمن", en: "SIEM" },
  EDR: { ar: "كشف واستجابة الأجهزة", en: "EDR" },
  "Incident Response": { ar: "الاستجابة للحوادث", en: "Incident Response" },
  "Digital Forensics": { ar: "الأدلة الجنائية الرقمية", en: "Digital Forensics" },
  "Malware Analysis": { ar: "تحليل البرمجيات الخبيثة", en: "Malware Analysis" },
  "Vulnerability Management": { ar: "إدارة الثغرات", en: "Vulnerability Management" },
  "Penetration Testing": { ar: "اختبار الاختراق", en: "Penetration Testing" },
  "Cloud Security": { ar: "أمن الحوسبة السحابية", en: "Cloud Security" },
  "Identity & Access Management": { ar: "إدارة الهوية والوصول", en: "Identity & Access Management" },
  Cryptography: { ar: "علم التشفير", en: "Cryptography" },
  "Web Security": { ar: "أمن تطبيقات الويب", en: "Web Security" },
  "Threat Hunting": { ar: "البحث الاستباقي عن التهديدات", en: "Threat Hunting" },
  "Scripting & Automation": { ar: "البرمجة النصية والأتمتة", en: "Scripting & Automation" },
  "Security Tools": { ar: "أدوات الأمن السيبراني", en: "Security Tools" },
  General: { ar: "عام", en: "General" },
};

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.88;
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find((item) => item.lang.toLowerCase() === "en-us") ||
    voices.find((item) => item.lang.toLowerCase().startsWith("en-"));
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
}

function LanguageSwitch({ locale, onToggle }: { locale: Locale; onToggle: () => void }) {
  return (
    <button className="language-switch" type="button" onClick={onToggle} aria-label={locale === "ar" ? "Switch to English" : "التبديل إلى العربية"}>
      {locale === "ar" ? "EN" : "العربية"}
    </button>
  );
}

function FlashCard({
  item, index, isFavorite, onFavorite, locale
}: {
  item: VocabularyTerm; index: number; isFavorite: boolean; onFavorite: () => void; locale: Locale;
}) {
  const [flipped, setFlipped] = useState(false);
  const t = copy[locale];
  const handleKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setFlipped((value) => !value);
    }
  };
  return (
    <article className={`term-card ${flipped ? "is-flipped" : ""}`}>
      <div
        className="card-scene"
        role="group"
        tabIndex={0}
        aria-label={`${item.term} — ${locale === "ar" ? "اضغط لقلب البطاقة" : "click to flip"}`}
        onClick={() => setFlipped((value) => !value)}
        onKeyDown={handleKey}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") speak(item.term); }}
      >
        <div className="card-inner">
          <div className="card-face card-front">
            <div className="card-topline">
              <span className="term-number">TERM {String(index).padStart(3, "0")}</span>
              <span className="card-category">{categoryLabels[item.category]?.[locale] || item.category || "General"}</span>
            </div>
            <button className="audio-button" aria-label={`Pronounce ${item.term}`} onClick={(event) => { event.stopPropagation(); speak(item.term); }}>
              <Volume2 size={17} />
            </button>
            <div className="term-word" dir="ltr">{item.term}</div>
            <div className="card-hint"><span className="hint-dot" /> {t.listeningHint}</div>
            <div className="card-bottomline">
              <span>CYBER VOCABULARY</span>
              <span className="flip-glyph">↻</span>
            </div>
          </div>
          <div className="card-face card-back">
            <div className="card-topline">
              <span className="term-number">{t.arabicMeaning}</span>
              <span className="card-category">{categoryLabels[item.category]?.[locale] || item.category || "General"}</span>
            </div>
            <div className="translation" dir="rtl">{item.translation}</div>
            {item.note && <p className="card-note" dir="rtl">{item.note}</p>}
            {item.example && <p className="card-example" dir="ltr">{item.example}</p>}
            <div className="card-bottomline"><span>{t.backHint}</span><span className="flip-glyph">↻</span></div>
          </div>
        </div>
      </div>
      <div className="card-actions">
        <span className="card-small-label" dir="ltr">{item.term}</span>
        <button className={`icon-action ${isFavorite ? "saved" : ""}`} onClick={onFavorite} aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"} title={t.favorites}>
          <Bookmark size={16} fill={isFavorite ? "currentColor" : "none"} />
        </button>
        <button className="icon-action" onClick={() => speak(item.term)} aria-label="Play pronunciation" title="Play pronunciation"><AudioLines size={16} /></button>
      </div>
    </article>
  );
}

export default function HomePage() {
  const [locale, setLocale] = useState<Locale>("ar");
  const [terms, setTerms] = useState<VocabularyTerm[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_KEY);
      if (saved === "en" || saved === "ar") setLocale(saved);
      setFavorites(JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]"));
    } catch {
      setFavorites([]);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    document.title = copy[locale].title;
    localStorage.setItem(LANGUAGE_KEY, locale);
  }, [locale]);

  const toggleLanguage = () => setLocale((current) => current === "ar" ? "en" : "ar");
  const t = copy[locale];

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });
    if (query.trim()) params.set("q", query.trim());
    if (activeCategory) params.set("category", activeCategory);
    if (onlyFavorites) {
      params.set("onlyFavorites", "1");
      params.set("ids", favorites.join(","));
    }
    try {
      const response = await fetch(`/api/vocabulary?${params.toString()}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || t.dbErrorSub);
      setTerms(payload.items as VocabularyTerm[]);
      setTotal(Number(payload.total || 0));
      setCategories(payload.categories || []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t.dbErrorSub);
      setTerms([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, query, activeCategory, onlyFavorites, favorites, t.dbErrorSub]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(0); }, [query, activeCategory, onlyFavorites]);

  const visibleTerms = useMemo(() => {
    if (!shuffleSeed) return terms;
    return [...terms].sort((a, b) => {
      const hash = (value: string) => {
        let result = shuffleSeed;
        for (let i = 0; i < value.length; i++) result = (result * 31 + value.charCodeAt(i)) | 0;
        return result;
      };
      return hash(a.id) - hash(b.id);
    });
  }, [terms, shuffleSeed]);

  const toggleFavorite = (id: string) => {
    setFavorites((current) => {
      const next = current.includes(id) ? current.filter((value) => value !== id) : [...current, id];
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      return next;
    });
  };

  const changePage = (next: number) => {
    setShuffleSeed(0);
    setPage(Math.max(0, Math.min(next, Math.ceil(total / PAGE_SIZE) - 1)));
  };
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main className="site-shell" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
      <header className="site-header">
        <Link href="/" className="brand-lockup">
          <span className="brand-mark"><ShieldCheck size={23} /></span>
          <span><strong>CYBER<span>VOCAB</span></strong><small>SECURITY LANGUAGE LAB</small></span>
        </Link>
        <nav className="header-nav">
          <a href="#library">{t.navLibrary}</a>
          <a href="#how-it-works">{t.navHow}</a>
          <Link href="/admin" className="admin-link">{t.admin} {locale === "ar" ? <ArrowLeft size={15} /> : <ArrowRight size={15} />}</Link>
          <LanguageSwitch locale={locale} onToggle={toggleLanguage} />
        </nav>
      </header>

      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> {t.eyebrow} <span className="eyebrow-line" /></div>
          <h1>{t.heroLine1}<br /><span>{t.heroLine2}</span></h1>
          <p className="hero-description">{t.intro}</p>
          <div className="hero-actions">
            <a className="primary-button" href="#library"><BookOpen size={17} /> {t.start} {locale === "ar" ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}</a>
            <span className="micro-copy"><AudioLines size={15} /> {t.directSpeech}</span>
          </div>
          <div className="hero-stats">
            <div><strong>{total.toLocaleString(locale === "ar" ? "ar-EG" : "en-US")}</strong><span>{t.termCount}</span></div>
            <i />
            <div><strong>{categories.length.toLocaleString(locale === "ar" ? "ar-EG" : "en-US")}</strong><span>{t.categoryCount}</span></div>
            <i />
            <div><strong>{favorites.length.toLocaleString(locale === "ar" ? "ar-EG" : "en-US")}</strong><span>{t.favoriteCount}</span></div>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="hero-glow" />
          <div className="hero-card hero-card-back"><span>SECURITY</span><b>101</b><small>LEARN THE LANGUAGE</small></div>
          <div className="hero-card hero-card-front"><div className="hero-card-top"><span>CORE CONCEPT</span><span className="hero-chip">01 / 06</span></div><div className="hero-term">Threat</div><div className="hero-card-bottom"><span>تهديد</span><span className="sound-wave"><i /><i /><i /><i /><i /></span></div></div>
          <div className="floating-tag tag-a"><AudioLines size={15} /> LISTEN</div>
          <div className="floating-tag tag-b"><Layers3 size={15} /> FLIP & LEARN</div>
          <div className="art-cross cross-a">✳</div><div className="art-cross cross-b">+</div>
        </div>
      </section>

      <section className="learning-strip" id="how-it-works">
        <div className="learning-step"><span className="step-number">01</span><span className="step-icon"><Volume2 size={19} /></span><div><strong>{t.listen}</strong><small>{t.listenSub}</small></div></div>
        <div className="strip-divider" />
        <div className="learning-step"><span className="step-number">02</span><span className="step-icon"><Layers3 size={19} /></span><div><strong>{t.flip}</strong><small>{t.flipSub}</small></div></div>
        <div className="strip-divider" />
        <div className="learning-step"><span className="step-number">03</span><span className="step-icon"><Bookmark size={19} /></span><div><strong>{t.save}</strong><small>{t.saveSub}</small></div></div>
      </section>

      <section className="library-section" id="library">
        <div className="section-heading">
          <div><div className="eyebrow eyebrow-left">{t.libraryEyebrow}</div><h2>{t.library}</h2><p>{t.librarySub}</p></div>
          <div className="library-total"><span className="live-dot" /> <strong>{total.toLocaleString(locale === "ar" ? "ar-EG" : "en-US")}</strong><small>TERM{total === 1 ? "" : "S"}</small></div>
        </div>
        <div className="library-toolbar">
          <label className="search-box"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} /><kbd>⌕</kbd></label>
          <button className={`tool-button ${onlyFavorites ? "tool-active" : ""}`} onClick={() => setOnlyFavorites((value) => !value)}><Bookmark size={16} /> {t.favorites}</button>
          <button className="tool-button" onClick={() => { setShuffleSeed(Date.now()); setNotice(locale === "ar" ? "تم ترتيب البطاقات عشوائيًا" : "Cards shuffled"); window.setTimeout(() => setNotice(""), 1800); }}><Shuffle size={16} /> {t.random}</button>
        </div>
        <div className="category-row">
          <button onClick={() => setActiveCategory("")} className={`category-pill ${activeCategory === "" ? "active" : ""}`}>{t.all}</button>
          {categories.map((category) => <button key={category} onClick={() => setActiveCategory(category)} className={`category-pill ${activeCategory === category ? "active" : ""}`}>{categoryLabels[category]?.[locale] || category}</button>)}
        </div>
        {notice && <div className="inline-notice">{notice}</div>}
        {error && <div className="state-panel state-error"><Database size={24} /><strong>{t.dbError}</strong><p>{locale === "ar" ? t.dbErrorSub : error}</p><Link href="/admin">{t.admin} {locale === "ar" ? <ArrowLeft size={14} /> : <ArrowRight size={14} />}</Link></div>}
        {loading && <div className="loading-grid">{Array.from({ length: 6 }).map((_, index) => <div className="skeleton-card" key={index} />)}</div>}
        {!loading && !error && visibleTerms.length === 0 && <div className="state-panel"><Sparkles size={26} /><strong>{onlyFavorites ? t.emptyFavorites : t.emptyLibrary}</strong><p>{onlyFavorites ? t.emptyFavoritesSub : t.emptyLibrarySub}</p>{!onlyFavorites && <Link href="/admin">{t.addTerms} {locale === "ar" ? <ArrowLeft size={14} /> : <ArrowRight size={14} />}</Link>}</div>}
        {!loading && !error && visibleTerms.length > 0 && <>
          <div className="cards-grid">{visibleTerms.map((item, index) => <FlashCard key={item.id} item={item} index={page * PAGE_SIZE + index + 1} isFavorite={favorites.includes(item.id)} onFavorite={() => toggleFavorite(item.id)} locale={locale} />)}</div>
          <div className="pagination"><span>{t.showing} <b>{((page * PAGE_SIZE + 1).toLocaleString(locale === "ar" ? "ar-EG" : "en-US"))}-{Math.min((page + 1) * PAGE_SIZE, total).toLocaleString(locale === "ar" ? "ar-EG" : "en-US")}</b> {t.of} <b>{total.toLocaleString(locale === "ar" ? "ar-EG" : "en-US")}</b></span><div className="page-controls"><button disabled={page === 0} onClick={() => changePage(page - 1)} aria-label="Previous page"><ChevronRight size={18} /></button><span>{t.page} {(page + 1).toLocaleString(locale === "ar" ? "ar-EG" : "en-US")} / {totalPages.toLocaleString(locale === "ar" ? "ar-EG" : "en-US")}</span><button disabled={page >= totalPages - 1} onClick={() => changePage(page + 1)} aria-label="Next page"><ChevronLeft size={18} /></button></div></div>
        </>}
      </section>

      <footer className="site-footer"><div className="footer-brand"><ShieldCheck size={18} /> CYBER VOCAB</div><span>{t.footer}</span><span className="footer-copy">© 2026 Cyber Vocabulary</span></footer>
    </main>
  );
}
