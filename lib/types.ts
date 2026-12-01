export type VocabularyTerm = {
  id: string;
  term: string;
  translation: string;
  category: string;
  note: string | null;
  example: string | null;
  created_at: string;
  updated_at?: string;
};
