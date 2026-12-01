"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowLeft, AudioLines, BookOpen, Bookmark, ChevronLeft, ChevronRight, Database, Layers3, Search, Shuffle, ShieldCheck, Sparkles, Volume2 } from "lucide-react";
import { getSupabase, type VocabularyTerm } from "@/lib/supabase";

const PAGE_SIZE = 24;
const FAVORITES_KEY = "cyber-vocabulary-favorites-v1";

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.88;
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find((item) => item.lang.toLowerCase() === "en-us") || voices.find((item) => item.lang.toLowerCase().startsWith("en-"));
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
}

function FlashCard({ item, index, isFavorite, onFavorite }: { item: VocabularyTerm; index: number; isFavorite: boolean; onFavorite: () => void }) {
  const [flipped, setFlipped] = useState(false);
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
        aria-label={`${item.term} — اضغط لقلب البطاقة`}
        onClick={() => setFlipped((value) => !value)}
        onKeyDown={handleKey}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") speak(item.term); }}
      >
        <div className="card-inner">
          <div className="card-face card-front">
            <div className="card-topline">
              <span className="term-number">TERM {String(index).padStart(3, "0")}</span>
              <span className="card-category">{item.category || "General"}</span>
            </div>
            <button className="audio-button" aria-label={`نطق ${item.term}`} onClick={(event) => { event.stopPropagation(); speak(item.term); }}>
              <Volume2 size={17} />
            </button>
            <div className="term-word" dir="ltr">{item.term}</div>
            <div className="card-hint"><span className="hint-dot" /> مرّر للاستماع • اضغط لمعرفة الترجمة</div>
            <div className="card-bottomline">
              <span>CYBER VOCABULARY</span>
              <span className="flip-glyph">↻</span>
            </div>
          </div>
          <div className="card-face card-back">
            <div className="card-topline">
              <span className="term-number">ARABIC MEANING</span>
              <span className="card-category">{item.category || "General"}</span>
            </div>
            <div className="translation" dir="rtl">{item.translation}</div>
            {item.note && <p className="card-note">{item.note}</p>}
            {item.example && <p className="card-example" dir="ltr">{item.example}</p>}
            <div className="card-bottomline"><span>اضغط للعودة للمصطلح</span><span className="flip-glyph">↻</span></div>
          </div>
        </div>
      </div>
      <div className="card-actions">
        <span className="card-small-label" dir="ltr">{item.term}</span>
        <button className={`icon-action ${isFavorite ? "saved" : ""}`} onClick={onFavorite} aria-label={isFavorite ? "إزالة من المفضلة" : "إضافة للمفضلة"} title="المفضلة">
          <Bookmark size={16} fill={isFavorite ? "currentColor" : "none"} />
        </button>
        <button className="icon-action" onClick={() => speak(item.term)} aria-label="استمع للنطق" title="استمع للنطق"><AudioLines size={16} /></button>
      </div>
    </article>
  );
}

export default function HomePage() {
  const supabase = useMemo(() => getSupabase(), []);
  const [terms, setTerms] = useState<VocabularyTerm[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("الكل");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try { setFavorites(JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]")); } catch { setFavorites([]); }
  }, []);

  const load = useCallback(async () => {
    if (!supabase) { setLoading(false); setError("لم يتم ربط قاعدة البيانات بعد. أضف مفاتيح Supabase في إعدادات المشروع لتشغيل القاموس."); return; }
    setLoading(true);
    setError("");
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    let request = supabase.from("vocabulary").select("id,term,translation,category,note,example,created_at", { count: "exact" }).order("created_at", { ascending: false }).range(from, to);
    if (query.trim()) { const safeQuery = query.trim().replace(/[^\p{L}\p{N}\s-]/gu, " ").trim(); if (safeQuery) request = request.or(`term.ilike.%${safeQuery}%,translation.ilike.%${safeQuery}%`); }
    if (activeCategory !== "الكل") request = request.eq("category", activeCategory);
    if (onlyFavorites) {
      if (favorites.length === 0) { setTerms([]); setTotal(0); setLoading(false); return; }
      request = request.in("id", favorites);
    }
    const [{ data, error: dataError, count }, { data: catData }] = await Promise.all([
      request,
      supabase.from("categories").select("name").order("name"),
    ]);
    if (dataError) setError(dataError.message);
    else { setTerms((data || []) as VocabularyTerm[]); setTotal(count || 0); }
    setCategories((catData || []).map((item: { name: string }) => item.name));
    setLoading(false);
  }, [supabase, page, query, activeCategory, onlyFavorites, favorites]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(0); }, [query, activeCategory, onlyFavorites]);

  const visibleTerms = useMemo(() => {
    if (!shuffleSeed) return terms;
    return [...terms].sort((a, b) => {
      const hash = (value: string) => { let result = shuffleSeed; for (let i = 0; i < value.length; i++) result = (result * 31 + value.charCodeAt(i)) | 0; return result; };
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

  const changePage = (next: number) => { setShuffleSeed(0); setPage(Math.max(0, Math.min(next, Math.ceil(total / PAGE_SIZE) - 1))); };
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main className="site-shell">
      <header className="site-header">
        <Link href="/" className="brand-lockup">
          <span className="brand-mark"><ShieldCheck size={23} /></span>
          <span><strong>CYBER<span>VOCAB</span></strong><small>SECURITY LANGUAGE LAB</small></span>
        </Link>
        <nav className="header-nav">
          <a href="#library">المكتبة</a>
          <a href="#how-it-works">طريقة الاستخدام</a>
          <Link href="/admin" className="admin-link">لوحة الإدارة <ArrowLeft size={15} /></Link>
        </nav>
      </header>

      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> CYBERSECURITY VOCABULARY <span className="eyebrow-line" /></div>
          <h1>افهم المصطلح.<br /><span>واسمع نُطقه.</span></h1>
          <p className="hero-description">مكتبتك التفاعلية لمصطلحات الأمن السيبراني بالإنجليزية وترجمتها العربية. تعلّم كلمة بكلمة، واحفظ المصطلحات التي تحتاجها في طريقك إلى SOC.</p>
          <div className="hero-actions">
            <a className="primary-button" href="#library"><BookOpen size={17} /> ابدأ التعلّم <ArrowLeft size={16} /></a>
            <span className="micro-copy"><AudioLines size={15} /> نطق إنجليزي مباشر</span>
          </div>
          <div className="hero-stats">
            <div><strong>{total.toLocaleString("en-US")}</strong><span>مصطلح في المكتبة</span></div>
            <i />
            <div><strong>{categories.length.toLocaleString("en-US")}</strong><span>تصنيف</span></div>
            <i />
            <div><strong>{favorites.length.toLocaleString("en-US")}</strong><span>في المفضلة</span></div>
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
        <div className="learning-step"><span className="step-number">01</span><span className="step-icon"><Volume2 size={19} /></span><div><strong>مرّر للاستماع</strong><small>اسمع النطق الإنجليزي</small></div></div>
        <div className="strip-divider" />
        <div className="learning-step"><span className="step-number">02</span><span className="step-icon"><Layers3 size={19} /></span><div><strong>اضغط لقلب البطاقة</strong><small>اكتشف المعنى بالعربية</small></div></div>
        <div className="strip-divider" />
        <div className="learning-step"><span className="step-number">03</span><span className="step-icon"><Bookmark size={19} /></span><div><strong>احفظ المهم</strong><small>كوّن قائمتك الخاصة</small></div></div>
      </section>

      <section className="library-section" id="library">
        <div className="section-heading">
          <div><div className="eyebrow eyebrow-left">YOUR LEARNING LIBRARY</div><h2>مكتبة المصطلحات</h2><p>ابحث، صفّ المصطلحات، أو اختبر ذاكرتك.</p></div>
          <div className="library-total"><span className="live-dot" /> <strong>{total.toLocaleString("en-US")}</strong><small>TERM{total === 1 ? "" : "S"}</small></div>
        </div>
        <div className="library-toolbar">
          <label className="search-box"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث بالإنجليزية أو الترجمة العربية..." /><kbd>⌕</kbd></label>
          <button className={`tool-button ${onlyFavorites ? "tool-active" : ""}`} onClick={() => setOnlyFavorites((value) => !value)}><Bookmark size={16} /> المفضلة</button>
          <button className="tool-button" onClick={() => { setShuffleSeed(Date.now()); setNotice("تم ترتيب البطاقات عشوائيًا"); window.setTimeout(() => setNotice(""), 1800); }}><Shuffle size={16} /> عشوائي</button>
        </div>
        <div className="category-row">
          <button onClick={() => setActiveCategory("الكل")} className={`category-pill ${activeCategory === "الكل" ? "active" : ""}`}>الكل <span>{!onlyFavorites ? total : ""}</span></button>
          {categories.map((category) => <button key={category} onClick={() => setActiveCategory(category)} className={`category-pill ${activeCategory === category ? "active" : ""}`}>{category}</button>)}
        </div>
        {notice && <div className="inline-notice">{notice}</div>}
        {error && <div className="state-panel state-error"><Database size={24} /><strong>قاعدة البيانات غير متصلة</strong><p>{error}</p><Link href="/admin">افتح صفحة الإعدادات <ArrowLeft size={14} /></Link></div>}
        {loading && <div className="loading-grid">{Array.from({ length: 6 }).map((_, index) => <div className="skeleton-card" key={index} />)}</div>}
        {!loading && !error && visibleTerms.length === 0 && <div className="state-panel"><Sparkles size={26} /><strong>{onlyFavorites ? "لم تحفظ أي مصطلحات بعد" : "لا توجد مصطلحات هنا حتى الآن"}</strong><p>{onlyFavorites ? "اضغط علامة الحفظ على أي بطاقة لإضافتها للمفضلة." : "أضف أول مجموعة من المصطلحات من لوحة الإدارة، وستظهر هنا تلقائيًا."}</p><Link href="/admin">إضافة مصطلحات <ArrowLeft size={14} /></Link></div>}
        {!loading && !error && visibleTerms.length > 0 && <>
          <div className="cards-grid">{visibleTerms.map((item, index) => <FlashCard key={item.id} item={item} index={page * PAGE_SIZE + index + 1} isFavorite={favorites.includes(item.id)} onFavorite={() => toggleFavorite(item.id)} />)}</div>
          <div className="pagination"><span>عرض <b>{(page * PAGE_SIZE + 1).toLocaleString("en-US")}-{Math.min((page + 1) * PAGE_SIZE, total).toLocaleString("en-US")}</b> من <b>{total.toLocaleString("en-US")}</b></span><div className="page-controls"><button disabled={page === 0} onClick={() => changePage(page - 1)} aria-label="السابق"><ChevronRight size={18} /></button><span>{(page + 1).toLocaleString("en-US")} / {totalPages.toLocaleString("en-US")}</span><button disabled={page >= totalPages - 1} onClick={() => changePage(page + 1)} aria-label="التالي"><ChevronLeft size={18} /></button></div></div>
        </>}
      </section>

      <footer className="site-footer"><div className="footer-brand"><ShieldCheck size={18} /> CYBER VOCAB</div><span>تعلم المصطلحات خطوة أقرب للاحتراف.</span><span className="footer-copy">© 2026 Cyber Vocabulary</span></footer>
    </main>
  );
}
