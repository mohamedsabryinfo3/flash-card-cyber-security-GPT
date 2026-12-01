"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Link from "next/link";
import Papa from "papaparse";
import { ArrowRight, Download, FileSpreadsheet, LogIn, LogOut, Plus, Save, ShieldCheck, Trash2, Upload, Users, X } from "lucide-react";
import { getSupabase, type VocabularyTerm } from "@/lib/supabase";

type ParsedRow = { term: string; translation: string; category: string; note?: string; example?: string };

function normalizeHeader(value: string) { return value.trim().toLowerCase().replace(/[\s_-]+/g, ""); }
function parsePastedRows(input: string): ParsedRow[] {
  return input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const delimiter = line.includes("|") ? "|" : line.includes("\t") ? "\t" : line.includes(" = ") ? " = " : "=";
    const parts = line.split(delimiter).map((part) => part.trim());
    return { term: parts[0] || "", translation: parts[1] || "", category: parts[2] || "General", note: parts[3] || "", example: parts[4] || "" };
  }).filter((row) => row.term && row.translation);
}
function parseCsv(text: string): ParsedRow[] {
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true, transformHeader: normalizeHeader });
  return parsed.data.map((row) => ({
    term: row.term || row.english || row.englishterm || row.word || "",
    translation: row.translation || row.arabic || row.arabictranslation || row.meaning || "",
    category: row.category || row.group || "General",
    note: row.note || row.notes || "",
    example: row.example || "",
  })).filter((row) => row.term.trim() && row.translation.trim());
}

export default function AdminPage() {
  const supabase = useMemo(() => getSupabase(), []);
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

  const notify = (text: string, type: "success" | "error" = "success") => { setMessage(text); setMessageType(type); };

  async function refreshTerms() {
    if (!supabase) return;
    const [{ data: categoryData }, firstPage] = await Promise.all([
      supabase.from("categories").select("name").order("name"),
      supabase.from("vocabulary").select("*").order("created_at", { ascending: false }).range(0, 999),
    ]);
    if (firstPage.error) { notify(firstPage.error.message, "error"); return; }
    const collected = [...(firstPage.data || [])];
    let offset = 1000;
    while ((firstPage.data || []).length === 1000) {
      const { data, error } = await supabase.from("vocabulary").select("*").order("created_at", { ascending: false }).range(offset, offset + 999);
      if (error) { notify(error.message, "error"); break; }
      collected.push(...(data || []));
      if ((data || []).length < 1000) break;
      offset += 1000;
    }
    setAllTerms(collected as VocabularyTerm[]);
    setCategories((categoryData || []).map((item: { name: string }) => item.name));
  }

  async function checkAccess() {
    if (!supabase) { setChecking(false); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setChecking(false); return; }
    setSessionEmail(user.email || "");
    const { data, error } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
    if (!error && data) { setIsAdmin(true); await refreshTerms(); }
    setChecking(false);
  }

  useEffect(() => { void checkAccess(); }, []);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) notify(error.message, "error");
    else if (data.user) {
      const { data: adminRow, error: adminError } = await supabase.from("admin_users").select("user_id").eq("user_id", data.user.id).maybeSingle();
      if (adminError || !adminRow) { await supabase.auth.signOut(); notify("هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة.", "error"); }
      else { setSessionEmail(data.user.email || email); setIsAdmin(true); await refreshTerms(); notify("تم تسجيل الدخول بنجاح."); }
    }
    setBusy(false);
  }

  async function handleLogout() {
    await supabase?.auth.signOut();
    setIsAdmin(false); setSessionEmail(""); setAllTerms([]);
  }

  async function ensureCategory(name: string) {
    const clean = name.trim() || "General";
    const { error } = await supabase!.from("categories").upsert({ name: clean }, { onConflict: "name", ignoreDuplicates: true });
    if (error) throw error;
    return clean;
  }

  async function saveSingle(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !term.trim() || !translation.trim()) return;
    setBusy(true);
    try {
      const cleanCategory = await ensureCategory(category);
      const payload = { term: term.trim(), translation: translation.trim(), category: cleanCategory, note: note.trim() || null, example: example.trim() || null };
      const result = editingId
        ? await supabase.from("vocabulary").update(payload).eq("id", editingId)
        : await supabase.from("vocabulary").insert(payload);
      if (result.error) throw result.error;
      notify(editingId ? "تم تحديث المصطلح." : "تمت إضافة المصطلح بنجاح.");
      setTerm(""); setTranslation(""); setCategory("SOC"); setNote(""); setExample(""); setEditingId(null);
      await refreshTerms();
    } catch (error) { notify(error instanceof Error ? error.message : "حدث خطأ أثناء الحفظ.", "error"); }
    setBusy(false);
  }

  async function importRows(rows: ParsedRow[]) {
    if (!supabase) return;
    if (!rows.length) { notify("لم يتم العثور على صفوف صالحة. تأكد من وجود المصطلح والترجمة.", "error"); return; }
    setBusy(true);
    try {
      const cleanRows = rows.map((row) => ({ term: row.term.trim(), translation: row.translation.trim(), category: (row.category || "General").trim() || "General", note: row.note?.trim() || null, example: row.example?.trim() || null }));
      const uniqueCategories = [...new Set(cleanRows.map((row) => row.category))];
      const { error: categoryError } = await supabase.from("categories").upsert(uniqueCategories.map((name) => ({ name })), { onConflict: "name", ignoreDuplicates: true });
      if (categoryError) throw categoryError;
      let inserted = 0;
      for (let start = 0; start < cleanRows.length; start += 250) {
        const batch = cleanRows.slice(start, start + 250);
        const { data, error } = await supabase.from("vocabulary").upsert(batch, { onConflict: "term_key", ignoreDuplicates: true }).select("id");
        if (error) throw error;
        inserted += data?.length || 0;
      }
      notify(`تم استيراد ${inserted} مصطلحًا جديدًا. تم تجاهل ${cleanRows.length - inserted} مصطلح مكرر.`);
      setBulkText(""); await refreshTerms();
    } catch (error) { notify(error instanceof Error ? error.message : "تعذر استيراد الملف.", "error"); }
    setBusy(false);
  }

  async function handleCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try { await importRows(parseCsv(await file.text())); }
    finally { event.target.value = ""; }
  }

  function exportCsv() {
    const csv = Papa.unparse(allTerms.map(({ term: english, translation: arabic, category: group, note: notes, example: sample }) => ({ term: english, translation: arabic, category: group, note: notes || "", example: sample || "" })));
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "cyber-vocabulary-backup.csv"; a.click(); URL.revokeObjectURL(url);
  }

  async function removeTerm(id: string) {
    if (!supabase || !window.confirm("هل تريد حذف هذا المصطلح نهائيًا؟")) return;
    const { error } = await supabase.from("vocabulary").delete().eq("id", id);
    if (error) notify(error.message, "error"); else { notify("تم حذف المصطلح."); await refreshTerms(); }
  }

  function startEdit(item: VocabularyTerm) {
    setEditingId(item.id); setTerm(item.term); setTranslation(item.translation); setCategory(item.category); setNote(item.note || ""); setExample(item.example || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const filtered = allTerms.filter((item) => `${item.term} ${item.translation} ${item.category}`.toLowerCase().includes(filter.toLowerCase())).slice(0, 200);

  if (checking) return <main className="admin-shell"><div className="admin-loading">جارٍ التحقق من الصلاحيات...</div></main>;
  if (!supabase) return <main className="admin-shell"><div className="admin-login-card"><ShieldCheck size={32} /><h1>إعداد قاعدة البيانات</h1><p>أضف عنوان مشروع Supabase ومفتاح Publishable إلى متغيرات البيئة، ثم أعد تشغيل الموقع.</p><Link className="primary-button" href="/">العودة إلى القاموس</Link></div></main>;

  if (!isAdmin) return (
    <main className="admin-shell">
      <Link className="back-home" href="/"><ArrowRight size={17} /> العودة إلى القاموس</Link>
      <form className="admin-login-card" onSubmit={handleLogin}>
        <div className="login-emblem"><ShieldCheck size={28} /></div>
        <div className="eyebrow">RESTRICTED ACCESS</div>
        <h1>لوحة الإدارة</h1>
        <p>سجّل الدخول بحساب المدير لإدارة قاموس المصطلحات.</p>
        <label>البريد الإلكتروني<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@example.com" required /></label>
        <label>كلمة المرور<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••••" required /></label>
        {message && <div className={`form-message ${messageType}`}>{message}</div>}
        <button className="primary-button full-button" disabled={busy}><LogIn size={17} /> {busy ? "جارٍ تسجيل الدخول..." : "تسجيل الدخول"}</button>
        <small className="login-footnote">حساب المدير يُنشأ من Supabase Auth، ولا يوجد تسجيل عام من هذه الصفحة.</small>
      </form>
    </main>
  );

  return (
    <main className="admin-shell admin-dashboard">
      <header className="admin-topbar"><Link href="/" className="brand-lockup"><span className="brand-mark"><ShieldCheck size={22} /></span><span><strong>CYBER<span>VOCAB</span></strong><small>ADMIN CONSOLE</small></span></Link><div className="admin-user"><span className="admin-status-dot" />{sessionEmail}<button onClick={handleLogout} title="تسجيل الخروج"><LogOut size={16} /></button></div></header>
      <div className="admin-heading"><div><div className="eyebrow">CONTENT MANAGEMENT</div><h1>إدارة المصطلحات</h1><p>أضف الكلمات أو استوردها، وعدّل المحتوى واحفظ نسخة احتياطية.</p></div><div className="admin-total"><strong>{allTerms.length.toLocaleString("en-US")}</strong><span>مصطلح محفوظ</span></div></div>
      {message && <div className={`form-message ${messageType}`}><span>{message}</span><button onClick={() => setMessage("")}><X size={15} /></button></div>}
      <div className="admin-layout">
        <section className="admin-panel add-panel">
          <div className="panel-heading"><div><span className="panel-icon"><Plus size={18} /></span><h2>{editingId ? "تعديل المصطلح" : "إضافة مصطلح جديد"}</h2></div><span className="panel-number">01</span></div>
          <form onSubmit={saveSingle} className="admin-form">
            <label>المصطلح بالإنجليزية<input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="e.g. Threat Intelligence" dir="ltr" required /></label>
            <label>الترجمة العربية<input value={translation} onChange={(event) => setTranslation(event.target.value)} placeholder="مثال: استخبارات التهديدات" required /></label>
            <label>التصنيف<input list="known-categories" value={category} onChange={(event) => setCategory(event.target.value)} placeholder="SOC / Networking / Linux ..." required /><datalist id="known-categories">{categories.map((item) => <option key={item} value={item} />)}</datalist></label>
            <label>ملاحظة إضافية <span className="optional">اختياري</span><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="شرح مختصر أو توضيح للمصطلح..." rows={2} /></label>
            <label>مثال بالإنجليزية <span className="optional">اختياري</span><input value={example} onChange={(event) => setExample(event.target.value)} placeholder="Example usage..." dir="ltr" /></label>
            <div className="form-actions"><button className="primary-button" disabled={busy}><Save size={16} /> {busy ? "جارٍ الحفظ..." : editingId ? "حفظ التعديلات" : "إضافة إلى المكتبة"}</button>{editingId && <button type="button" className="secondary-button" onClick={() => { setEditingId(null); setTerm(""); setTranslation(""); setCategory("SOC"); setNote(""); setExample(""); }}>إلغاء</button>}</div>
          </form>
        </section>

        <section className="admin-panel import-panel">
          <div className="panel-heading"><div><span className="panel-icon"><FileSpreadsheet size={18} /></span><h2>إضافة جماعية</h2></div><span className="panel-number">02</span></div>
          <p className="panel-description">الصق عدة مصطلحات مرة واحدة. استخدم هذا الترتيب في كل سطر:</p>
          <div className="format-sample" dir="ltr">English term | الترجمة العربية | Category | Note | Example</div>
          <textarea className="bulk-textarea" value={bulkText} onChange={(event) => setBulkText(event.target.value)} placeholder={'Threat | تهديد | Cybersecurity\nVulnerability | ثغرة أمنية | Security\nIncident Response | الاستجابة للحوادث | SOC'} rows={7} dir="auto" />
          <div className="import-actions"><button className="primary-button" disabled={busy || !bulkText.trim()} onClick={() => importRows(parsePastedRows(bulkText))}><Upload size={16} /> استيراد النص</button><label className="secondary-button file-button"><FileSpreadsheet size={16} /> رفع CSV<input type="file" accept=".csv,text/csv" onChange={handleCsv} /></label></div>
          <div className="import-footnote">يتم حفظ البيانات مباشرة في قاعدة البيانات، وتقسيم الدفعات الكبيرة تلقائيًا، وتجاهل المصطلحات المكررة. <a href="/vocabulary-template.csv" download>تحميل قالب CSV الجاهز</a></div>
        </section>
      </div>

      <section className="admin-panel terms-panel">
        <div className="panel-heading terms-heading"><div><span className="panel-icon"><Users size={18} /></span><h2>المصطلحات المحفوظة</h2><span className="count-chip">{allTerms.length}</span></div><button className="secondary-button export-button" onClick={exportCsv} disabled={!allTerms.length}><Download size={16} /> تصدير نسخة CSV</button></div>
        <label className="admin-search"><SearchIcon /> <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="ابحث لتعديل أو حذف مصطلح..." /></label>
        <div className="terms-table-wrap"><table className="terms-table"><thead><tr><th>English term</th><th>الترجمة</th><th>التصنيف</th><th>الإجراءات</th></tr></thead><tbody>
          {filtered.map((item) => <tr key={item.id}><td dir="ltr" className="english-cell">{item.term}</td><td>{item.translation}</td><td><span className="table-category">{item.category}</span></td><td><div className="row-actions"><button onClick={() => startEdit(item)} title="تعديل"><Save size={15} /></button><button className="delete-action" onClick={() => removeTerm(item.id)} title="حذف"><Trash2 size={15} /></button></div></td></tr>)}
          {!filtered.length && <tr><td colSpan={4} className="empty-table">لا توجد نتائج مطابقة.</td></tr>}
        </tbody></table></div>
        {allTerms.length > 200 && <p className="table-limit">يتم عرض أول 200 نتيجة مطابقة هنا. استخدم البحث للوصول إلى بقية المصطلحات.</p>}
      </section>
      <div className="admin-security-note"><ShieldCheck size={17} /> صلاحيات الإضافة والتعديل والحذف محمية من قاعدة البيانات عبر Row Level Security، وليس بمجرد إخفاء لوحة الإدارة.</div>
    </main>
  );
}

function SearchIcon() { return <span className="search-lens">⌕</span>; }
