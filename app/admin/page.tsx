"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Link from "next/link";
import Papa from "papaparse";
import {
  ArrowLeft, ArrowRight, Download, FileSpreadsheet, LogIn, LogOut,
  Plus, Save, ShieldCheck, Trash2, Upload, Users, X
} from "lucide-react";
import type { VocabularyTerm } from "@/lib/types";

type Locale = "ar" | "en";
type ParsedRow = { term: string; translation: string; category: string; note?: string; example?: string };
const LANGUAGE_KEY = "cyber-vocabulary-language";

const labels = {
  ar: {
    title: "إدارة قاموس الأمن السيبراني",
    back: "العودة إلى القاموس", restricted: "دخول مقيّد", heading: "لوحة الإدارة",
    loginIntro: "سجّل الدخول بحساب المدير لإدارة قاموس المصطلحات.",
    email: "اسم المستخدم", password: "كلمة المرور", login: "تسجيل الدخول",
    loggingIn: "جارٍ تسجيل الدخول...", loginFoot: "بيانات دخول المدير مضبوطة في إعدادات بيئة Vercel.",
    management: "إدارة المحتوى", pageTitle: "إدارة المصطلحات",
    pageIntro: "أضف الكلمات أو استوردها، وعدّل المحتوى واحفظ نسخة احتياطية.",
    saved: "مصطلح محفوظ", addTerm: "إضافة مصطلح جديد", editTerm: "تعديل المصطلح",
    englishTerm: "المصطلح بالإنجليزية", arabicTranslation: "الترجمة العربية",
    category: "التصنيف", selectCategory: "اختر التصنيف", note: "ملاحظة إضافية", optional: "اختياري",
    notePlaceholder: "شرح مختصر أو توضيح للمصطلح...", example: "مثال بالإنجليزية",
    examplePlaceholder: "Example usage...", saveChanges: "حفظ التعديلات",
    addToLibrary: "إضافة إلى المكتبة", saving: "جارٍ الحفظ...", cancel: "إلغاء",
    bulk: "إضافة جماعية", bulkIntro: "الصق عدة مصطلحات مرة واحدة. استخدم هذا الترتيب في كل سطر:",
    format: "English term | الترجمة العربية | Category | Note | Example",
    bulkPlaceholder: "Threat | تهديد | Cybersecurity\nVulnerability | ثغرة أمنية | Security\nIncident Response | الاستجابة للحوادث | SOC",
    importText: "استيراد النص", uploadCsv: "رفع CSV",
    bulkFoot: "يتم حفظ البيانات في Neon، وتقسيم الدفعات الكبيرة تلقائيًا، وتجاهل المصطلحات المكررة.",
    csvTemplate: "تحميل قالب CSV الجاهز", terms: "المصطلحات المحفوظة",
    exportCsv: "تصدير نسخة CSV", search: "ابحث لتعديل أو حذف مصطلح...",
    englishHeader: "English term", translationHeader: "الترجمة", actions: "الإجراءات",
    noResults: "لا توجد نتائج مطابقة.", tableLimit: "يتم عرض أول 200 نتيجة مطابقة هنا. استخدم البحث للوصول إلى بقية المصطلحات.",
    security: "عمليات الإضافة والتعديل والحذف محمية بجلسة إدارة موقعة على الخادم.",
    invalidRows: "لم يتم العثور على صفوف صالحة. تأكد من وجود المصطلح والترجمة.",
    imported: (count: number, dup: number) => `تم استيراد ${count} مصطلحًا جديدًا. تم تجاهل ${dup} مصطلح مكرر.`,
    updated: "تم تحديث المصطلح.", added: "تمت إضافة المصطلح بنجاح.",
    deleted: "تم حذف المصطلح.", logout: "تسجيل الخروج",
    confirmDelete: "هل تريد حذف هذا المصطلح نهائيًا؟",
    dbError: "تعذر الاتصال بقاعدة البيانات. تحقق من DATABASE_URL في Vercel.",
    notAuthorized: "بيانات الدخول غير صحيحة أو الحساب غير مصرح له.",
    adminNotConfigured: "إعداد دخول المدير غير مكتمل. أضف ADMIN_EMAIL وADMIN_PASSWORD وSESSION_SECRET في Vercel.",
    generalError: "حدث خطأ. حاول مرة أخرى.",
  },
  en: {
    title: "Cybersecurity Vocabulary Admin",
    back: "Back to vocabulary", restricted: "RESTRICTED ACCESS", heading: "Admin dashboard",
    loginIntro: "Sign in with the administrator account to manage vocabulary.",
    email: "Username", password: "Password", login: "Sign in",
    loggingIn: "Signing in...", loginFoot: "Administrator credentials are configured in Vercel Environment Variables.",
    management: "CONTENT MANAGEMENT", pageTitle: "Vocabulary management",
    pageIntro: "Add terms, import batches, edit content, and export a backup.",
    saved: "saved terms", addTerm: "Add a new term", editTerm: "Edit term",
    englishTerm: "English term", arabicTranslation: "Arabic translation",
    category: "Category", selectCategory: "Select a category", note: "Additional note", optional: "Optional",
    notePlaceholder: "A short explanation or clarification...", example: "English example",
    examplePlaceholder: "Example usage...", saveChanges: "Save changes",
    addToLibrary: "Add to library", saving: "Saving...", cancel: "Cancel",
    bulk: "Bulk import", bulkIntro: "Paste multiple terms at once. Use this format on each line:",
    format: "English term | Arabic translation | Category | Note | Example",
    bulkPlaceholder: "Threat | تهديد | Cybersecurity\nVulnerability | ثغرة أمنية | Security\nIncident Response | الاستجابة للحوادث | SOC",
    importText: "Import text", uploadCsv: "Upload CSV",
    bulkFoot: "Terms are saved to Neon. Large imports are sent in batches and duplicate terms are skipped.",
    csvTemplate: "Download CSV template", terms: "Saved vocabulary",
    exportCsv: "Export CSV backup", search: "Search terms to edit or delete...",
    englishHeader: "English term", translationHeader: "Arabic translation", actions: "Actions",
    noResults: "No matching terms found.", tableLimit: "Showing the first 200 matching terms. Use search to find others.",
    security: "Create, update, and delete actions are protected by a signed server-side admin session.",
    invalidRows: "No valid rows found. Make sure each row has a term and translation.",
    imported: (count: number, dup: number) => `Imported ${count} new terms. Skipped ${dup} duplicates.`,
    updated: "Term updated.", added: "Term added successfully.",
    deleted: "Term deleted.", logout: "Sign out",
    confirmDelete: "Permanently delete this vocabulary term?",
    dbError: "Could not connect to the database. Check DATABASE_URL in Vercel.",
    notAuthorized: "The login details are incorrect or this account is not authorized.",
    adminNotConfigured: "Admin login is not configured. Add ADMIN_EMAIL, ADMIN_PASSWORD, and SESSION_SECRET in Vercel.",
    generalError: "Something went wrong. Please try again.",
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

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function parsePastedRows(input: string): ParsedRow[] {
  return input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const delimiter = line.includes("|") ? "|" : line.includes("\t") ? "\t" : line.includes(" = ") ? " = " : "=";
    const parts = line.split(delimiter).map((part) => part.trim());
    return {
      term: parts[0] || "",
      translation: parts[1] || "",
      category: parts[2] || "General",
      note: parts[3] || "",
      example: parts[4] || "",
    };
  }).filter((row) => row.term && row.translation);
}

function parseCsv(text: string): ParsedRow[] {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true, skipEmptyLines: true, transformHeader: normalizeHeader
  });
  return parsed.data.map((row) => ({
    term: row.term || row.english || row.englishterm || row.word || "",
    translation: row.translation || row.arabic || row.arabictranslation || row.meaning || "",
    category: row.category || row.group || "General",
    note: row.note || row.notes || "",
    example: row.example || "",
  })).filter((row) => row.term.trim() && row.translation.trim());
}

async function readResponse(response: Response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status})`);
  return payload;
}

export default function AdminPage() {
  const [locale, setLocale] = useState<Locale>("ar");
  const [sessionEmail, setSessionEmail] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [term, setTerm] = useState("");
  const [translation, setTranslation] = useState("");
  const [category, setCategory] = useState("SOC");
  const [note, setNote] = useState("");
  const [example, setExample] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [allTerms, setAllTerms] = useState<VocabularyTerm[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [editingId, setEditingId] = useState<string | null>(null);

  const t = labels[locale];
  const isEnglish = locale === "en";
  const arrow = isEnglish ? <ArrowLeft size={15} /> : <ArrowRight size={15} />;

  useEffect(() => {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved === "en" || saved === "ar") setLocale(saved);
    void checkAccess();
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isEnglish ? "ltr" : "rtl";
    document.title = t.title;
    localStorage.setItem(LANGUAGE_KEY, locale);
  }, [locale, isEnglish, t.title]);

  function toggleLanguage() {
    setLocale((current) => current === "ar" ? "en" : "ar");
  }

  function notify(text: string, type: "success" | "error" = "success") {
    setMessage(text);
    setMessageType(type);
  }

  async function refreshTerms() {
    const collected: VocabularyTerm[] = [];
    let page = 0;
    while (true) {
      const params = new URLSearchParams({ page: String(page), pageSize: "1000" });
      const payload = await readResponse(await fetch(`/api/vocabulary?${params}`, { cache: "no-store" }));
      collected.push(...(payload.items as VocabularyTerm[]));
      if (collected.length >= Number(payload.total || 0) || payload.items.length < 1000) {
        setCategories(payload.allCategories || payload.categories || []);
        break;
      }
      page += 1;
    }
    setAllTerms(collected);
  }

  async function checkAccess() {
    try {
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      if (response.ok) {
        const payload = await response.json();
        setSessionEmail(payload.email || "");
        setIsAdmin(true);
        await refreshTerms();
      }
    } catch {
      notify(t.dbError, "error");
    } finally {
      setChecking(false);
    }
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = await readResponse(response);
      setSessionEmail(payload.email || email);
      setIsAdmin(true);
      setPassword("");
      await refreshTerms();
      notify(isEnglish ? "Signed in successfully." : "تم تسجيل الدخول بنجاح.");
    } catch (error) {
      const text = error instanceof Error ? error.message : t.generalError;
      notify(text.includes("Admin login is not configured") ? t.adminNotConfigured :
        text.includes("incorrect") ? t.notAuthorized : text, "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setIsAdmin(false);
    setSessionEmail("");
    setAllTerms([]);
  }

  async function saveSingle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!term.trim() || !translation.trim()) return;
    setBusy(true);
    try {
      const payload = {
        term: term.trim(), translation: translation.trim(),
        category: category.trim() || "General",
        note: note.trim() || null, example: example.trim() || null,
      };
      const response = editingId
        ? await fetch(`/api/vocabulary/${editingId}`, {
            method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
          })
        : await fetch("/api/vocabulary", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
          });
      await readResponse(response);
      notify(editingId ? t.updated : t.added);
      setTerm(""); setTranslation(""); setCategory("SOC"); setNote(""); setExample(""); setEditingId(null);
      await refreshTerms();
    } catch (error) {
      notify(error instanceof Error ? error.message : t.generalError, "error");
    } finally {
      setBusy(false);
    }
  }

  async function importRows(rows: ParsedRow[]) {
    if (!rows.length) { notify(t.invalidRows, "error"); return; }
    setBusy(true);
    try {
      let inserted = 0;
      let duplicates = 0;
      for (let start = 0; start < rows.length; start += 1000) {
        const batch = rows.slice(start, start + 1000);
        const result = await readResponse(await fetch("/api/vocabulary", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: batch }),
        }));
        inserted += Number(result.inserted || 0);
        duplicates += Number(result.duplicates || 0);
      }
      notify(t.imported(inserted, duplicates));
      setBulkText("");
      await refreshTerms();
    } catch (error) {
      notify(error instanceof Error ? error.message : t.generalError, "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      await importRows(parseCsv(await file.text()));
    } finally {
      event.target.value = "";
    }
  }

  function exportCsv() {
    const csv = Papa.unparse(allTerms.map(({ term: english, translation: arabic, category: group, note: notes, example: sample }) => ({
      term: english, translation: arabic, category: group, note: notes || "", example: sample || ""
    })));
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cyber-vocabulary-backup.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function removeTerm(id: string) {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await readResponse(await fetch(`/api/vocabulary/${id}`, { method: "DELETE" }));
      notify(t.deleted);
      await refreshTerms();
    } catch (error) {
      notify(error instanceof Error ? error.message : t.generalError, "error");
    }
  }

  function startEdit(item: VocabularyTerm) {
    setEditingId(item.id);
    setTerm(item.term); setTranslation(item.translation); setCategory(item.category);
    setNote(item.note || ""); setExample(item.example || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null); setTerm(""); setTranslation(""); setCategory("SOC"); setNote(""); setExample("");
  }

  const filtered = useMemo(() => allTerms.filter((item) =>
    `${item.term} ${item.translation} ${item.category}`.toLowerCase().includes(filter.toLowerCase())
  ).slice(0, 200), [allTerms, filter]);

  if (checking) return <main className="admin-shell" dir={isEnglish ? "ltr" : "rtl"}><div className="admin-loading">{isEnglish ? "Checking access..." : "جارٍ التحقق من الصلاحيات..."}</div></main>;

  if (!isAdmin) return (
    <main className="admin-shell" dir={isEnglish ? "ltr" : "rtl"} lang={locale}>
      <div className="admin-page-actions">
        <Link className="back-home" href="/">{arrow} {t.back}</Link>
        <button className="language-switch" type="button" onClick={toggleLanguage}>{isEnglish ? "العربية" : "EN"}</button>
      </div>
      <form className="admin-login-card" onSubmit={handleLogin}>
        <div className="login-emblem"><ShieldCheck size={28} /></div>
        <div className="eyebrow">{t.restricted}</div>
        <h1>{t.heading}</h1>
        <p>{t.loginIntro}</p>
        <label>{t.email}<input type="text" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin" required autoComplete="username" /></label>
        <label>{t.password}<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••••" required autoComplete="current-password" /></label>
        {message && <div className={`form-message ${messageType}`}>{message}</div>}
        <button className="primary-button full-button" disabled={busy}><LogIn size={17} /> {busy ? t.loggingIn : t.login}</button>
        <small className="login-footnote">{t.loginFoot}</small>
      </form>
    </main>
  );

  return (
    <main className="admin-shell admin-dashboard" dir={isEnglish ? "ltr" : "rtl"} lang={locale}>
      <header className="admin-topbar">
        <Link href="/" className="brand-lockup"><span className="brand-mark"><ShieldCheck size={22} /></span><span><strong>CYBER<span>VOCAB</span></strong><small>ADMIN CONSOLE</small></span></Link>
        <div className="admin-top-actions">
          <button className="language-switch" type="button" onClick={toggleLanguage}>{isEnglish ? "العربية" : "EN"}</button>
          <div className="admin-user"><span className="admin-status-dot" />{sessionEmail}<button onClick={handleLogout} title={t.logout}><LogOut size={16} /></button></div>
        </div>
      </header>

      <div className="admin-heading"><div><div className="eyebrow">{t.management}</div><h1>{t.pageTitle}</h1><p>{t.pageIntro}</p></div><div className="admin-total"><strong>{allTerms.length.toLocaleString(isEnglish ? "en-US" : "ar-EG")}</strong><span>{t.saved}</span></div></div>
      {message && <div className={`form-message ${messageType}`}><span>{message}</span><button onClick={() => setMessage("")}><X size={15} /></button></div>}

      <div className="admin-layout">
        <section className="admin-panel add-panel">
          <div className="panel-heading"><div><span className="panel-icon"><Plus size={18} /></span><h2>{editingId ? t.editTerm : t.addTerm}</h2></div><span className="panel-number">01</span></div>
          <form onSubmit={saveSingle} className="admin-form">
            <label>{t.englishTerm}<input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="e.g. Threat Intelligence" dir="ltr" required /></label>
            <label>{t.arabicTranslation}<input value={translation} onChange={(event) => setTranslation(event.target.value)} placeholder="مثال: استخبارات التهديدات" dir="rtl" required /></label>
            <label>{t.category}<select className="category-select" value={category} onChange={(event) => setCategory(event.target.value)} required><option value="" disabled>{t.selectCategory}</option>{categories.map((item) => <option key={item} value={item}>{categoryLabels[item]?.[locale] || item}</option>)}</select></label>
            <label>{t.note} <span className="optional">{t.optional}</span><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder={t.notePlaceholder} rows={2} /></label>
            <label>{t.example} <span className="optional">{t.optional}</span><input value={example} onChange={(event) => setExample(event.target.value)} placeholder={t.examplePlaceholder} dir="ltr" /></label>
            <div className="form-actions"><button className="primary-button" disabled={busy}><Save size={16} /> {busy ? t.saving : editingId ? t.saveChanges : t.addToLibrary}</button>{editingId && <button type="button" className="secondary-button" onClick={cancelEdit}>{t.cancel}</button>}</div>
          </form>
        </section>

        <section className="admin-panel import-panel">
          <div className="panel-heading"><div><span className="panel-icon"><FileSpreadsheet size={18} /></span><h2>{t.bulk}</h2></div><span className="panel-number">02</span></div>
          <p className="panel-description">{t.bulkIntro}</p>
          <div className="format-sample" dir="ltr">{t.format}</div>
          <textarea className="bulk-textarea" value={bulkText} onChange={(event) => setBulkText(event.target.value)} placeholder={t.bulkPlaceholder} rows={7} dir="auto" />
          <div className="import-actions"><button className="primary-button" disabled={busy || !bulkText.trim()} onClick={() => importRows(parsePastedRows(bulkText))}><Upload size={16} /> {t.importText}</button><label className="secondary-button file-button"><FileSpreadsheet size={16} /> {t.uploadCsv}<input type="file" accept=".csv,text/csv" onChange={handleCsv} /></label></div>
          <div className="import-footnote">{t.bulkFoot} <a href="/vocabulary-template.csv" download>{t.csvTemplate}</a></div>
        </section>
      </div>

      <section className="admin-panel terms-panel">
        <div className="panel-heading terms-heading"><div><span className="panel-icon"><Users size={18} /></span><h2>{t.terms}</h2><span className="count-chip">{allTerms.length}</span></div><button className="secondary-button export-button" onClick={exportCsv} disabled={!allTerms.length}><Download size={16} /> {t.exportCsv}</button></div>
        <label className="admin-search"><span className="search-lens">⌕</span><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={t.search} /></label>
        <div className="terms-table-wrap"><table className="terms-table"><thead><tr><th>{t.englishHeader}</th><th>{t.translationHeader}</th><th>{t.category}</th><th>{t.actions}</th></tr></thead><tbody>
          {filtered.map((item) => <tr key={item.id}><td dir="ltr" className="english-cell">{item.term}</td><td>{item.translation}</td><td><span className="table-category">{categoryLabels[item.category]?.[locale] || item.category}</span></td><td><div className="row-actions"><button onClick={() => startEdit(item)} title={isEnglish ? "Edit" : "تعديل"}><Save size={15} /></button><button className="delete-action" onClick={() => void removeTerm(item.id)} title={isEnglish ? "Delete" : "حذف"}><Trash2 size={15} /></button></div></td></tr>)}
          {!filtered.length && <tr><td colSpan={4} className="empty-table">{t.noResults}</td></tr>}
        </tbody></table></div>
        {allTerms.length > 200 && <p className="table-limit">{t.tableLimit}</p>}
      </section>
      <div className="admin-security-note"><ShieldCheck size={17} /> {t.security}</div>
    </main>
  );
}
