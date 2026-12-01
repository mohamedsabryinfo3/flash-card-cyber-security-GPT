import postgres from "postgres";

let client: ReturnType<typeof postgres> | undefined;
let schemaReady: Promise<void> | undefined;

export function getDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is missing. Add it in Vercel Environment Variables.");
  if (!client) {
    client = postgres(connectionString, {
      ssl: "require",
      max: 1,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
    });
  }
  return client;
}

export async function ensureDatabase() {
  const db = getDb();
  if (!schemaReady) {
    schemaReady = (async () => {
      await db.unsafe(`CREATE TABLE IF NOT EXISTS categories (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name text NOT NULL UNIQUE,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
      await db.unsafe(`CREATE TABLE IF NOT EXISTS vocabulary (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        term text NOT NULL,
        term_key text GENERATED ALWAYS AS (lower(btrim(term))) STORED,
        translation text NOT NULL,
        category text NOT NULL DEFAULT 'General',
        note text,
        example text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT vocabulary_term_not_blank CHECK (length(btrim(term)) > 0),
        CONSTRAINT vocabulary_translation_not_blank CHECK (length(btrim(translation)) > 0),
        CONSTRAINT vocabulary_term_key_unique UNIQUE (term_key)
      )`);
      await db.unsafe("CREATE INDEX IF NOT EXISTS vocabulary_category_idx ON vocabulary(category)");
      await db.unsafe("CREATE INDEX IF NOT EXISTS vocabulary_created_at_idx ON vocabulary(created_at DESC)");

      const starterCategories = ["Cybersecurity", "SOC", "Networking", "Network Security", "Linux", "Windows", "Active Directory", "Threat Intelligence", "SIEM", "EDR", "Incident Response", "Digital Forensics", "Malware Analysis", "Vulnerability Management", "Penetration Testing", "Cloud Security", "Identity & Access Management", "Cryptography", "Web Security", "Threat Hunting", "Scripting & Automation", "Security Tools", "General"];
      for (const name of starterCategories) {
        await db.unsafe("INSERT INTO categories(name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [name]);
      }

      const seeds = [
        ["Threat", "تهديد", "Cybersecurity", "أي ظرف أو حدث يمكن أن يؤثر سلبًا على الأنظمة أو البيانات."],
        ["Vulnerability", "ثغرة أمنية", "Cybersecurity", "نقطة ضعف يمكن استغلالها."],
        ["Exploit", "استغلال ثغرة", "Cybersecurity", "طريقة أو كود يستفيد من ثغرة لتنفيذ فعل غير مصرح به."],
        ["Malware", "برمجيات خبيثة", "Cybersecurity", "برنامج صُمم لإلحاق الضرر أو تنفيذ نشاط ضار."],
        ["Incident Response", "الاستجابة للحوادث", "SOC", "الخطوات المنظمة لاكتشاف الحوادث الأمنية واحتوائها ومعالجتها."],
        ["Log Analysis", "تحليل السجلات", "SOC", "فحص السجلات لاكتشاف الأنشطة والأحداث غير المعتادة."],
        ["Security Event", "حدث أمني", "SOC", "نشاط مسجل قد تكون له دلالة أمنية."],
        ["Indicator of Compromise (IOC)", "مؤشر اختراق", "Threat Intelligence", "دليل قد يشير إلى اختراق أو نشاط ضار."],
        ["Phishing", "التصيد الاحتيالي", "Cybersecurity", "محاولة خداع المستخدم للحصول على بيانات أو تنفيذ إجراء."],
        ["Firewall", "جدار الحماية", "Networking", "يتحكم في حركة مرور الشبكة وفق قواعد محددة."],
        ["Authentication", "المصادقة", "Cybersecurity", "التحقق من هوية المستخدم أو النظام."],
        ["Authorization", "التفويض / تحديد الصلاحيات", "Cybersecurity", "تحديد ما يُسمح للهوية بالوصول إليه أو تنفيذه."]
      ];
      for (const row of seeds) {
        await db.unsafe(
          "INSERT INTO vocabulary(term, translation, category, note) VALUES ($1, $2, $3, $4) ON CONFLICT (term_key) DO NOTHING",
          row
        );
      }
    })().catch((error) => {
      schemaReady = undefined;
      throw error;
    });
  }
  await schemaReady;
  return db;
}
