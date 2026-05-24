import type { GlossaryTerm, WordDetail } from '@/types';
import { invoke } from '@tauri-apps/api/tauri';

export const SETTINGS_KEYS = {
  engine: 'lingo_engine',
  translationDomain: 'lingo_translation_domain',
  lang: 'lingo_lang',
  loggedIn: 'lingo_logged_in',
  apiKeyGemini: 'lingo_api_key_gemini',
  apiKeyGlm: 'lingo_api_key_glm',
  apiKeyQwen: 'lingo_api_key_qwen',
  glossaryUpdatedAt: 'lingo_glossary_updated_at',
};

export type DbPathResult = {
  path: string;
  status: 'reused' | 'created' | 'recreated' | 'migrated';
  reason?: string | null;
};

export const isTauriApp = () => typeof window !== 'undefined' && !!(window as any).__TAURI__;

export const initStorage = async (): Promise<void> => {
  if (!isTauriApp()) return;
  await invoke('init_database', { path: null });
};

export const getSetting = async (key: string): Promise<string | null> => {
  if (isTauriApp()) {
    return await invoke<string | null>('get_setting', { key });
  }
  return localStorage.getItem(key);
};

export const setSetting = async (key: string, value: string | null): Promise<void> => {
  if (isTauriApp()) {
    await invoke('set_setting', { key, value });
    return;
  }
  if (!value) {
    localStorage.removeItem(key);
    return;
  }
  localStorage.setItem(key, value);
};

export const getVocabulary = async (): Promise<WordDetail[]> => {
  if (isTauriApp()) {
    return await invoke<WordDetail[]>('get_vocabulary');
  }
  const saved = localStorage.getItem('lingo_vocab');
  if (!saved) return [];
  try {
    return JSON.parse(saved) as WordDetail[];
  } catch (error) {
    console.error('Failed to parse local vocabulary', error);
    return [];
  }
};

export const setVocabulary = async (words: WordDetail[]): Promise<void> => {
  if (isTauriApp()) {
    await invoke('set_vocabulary', { words });
    return;
  }
  localStorage.setItem('lingo_vocab', JSON.stringify(words));
};

export const clearAll = async (): Promise<void> => {
  if (isTauriApp()) {
    await invoke('clear_all');
    return;
  }
  [
    'lingo_vocab',
    SETTINGS_KEYS.lang,
    SETTINGS_KEYS.engine,
    SETTINGS_KEYS.translationDomain,
    SETTINGS_KEYS.loggedIn,
    SETTINGS_KEYS.apiKeyGemini,
    SETTINGS_KEYS.apiKeyGlm,
    SETTINGS_KEYS.apiKeyQwen,
    SETTINGS_KEYS.glossaryUpdatedAt,
  ].forEach((key) => localStorage.removeItem(key));
};

export const getDbPath = async (): Promise<string | null> => {
  if (!isTauriApp()) return null;
  return await invoke<string | null>('get_db_path');
};

export const setDbPath = async (path: string): Promise<DbPathResult> => {
  if (!isTauriApp()) {
    return { path, status: 'reused' };
  }
  return await invoke<DbPathResult>('set_db_path', { path });
};

export const getGlossaryTerms = async (): Promise<GlossaryTerm[]> => {
  if (isTauriApp()) {
    return await invoke<GlossaryTerm[]>('get_glossary_terms');
  }
  const saved = localStorage.getItem('lingo_glossary_terms');
  if (!saved) return [];
  try {
    return JSON.parse(saved) as GlossaryTerm[];
  } catch (error) {
    console.error('Failed to parse local glossary terms', error);
    return [];
  }
};

export const setGlossaryTerms = async (terms: GlossaryTerm[]): Promise<void> => {
  if (isTauriApp()) {
    await invoke('set_glossary_terms', { terms });
    return;
  }
  localStorage.setItem('lingo_glossary_terms', JSON.stringify(terms));
};

export const clearGlossaryTerms = async (): Promise<void> => {
  if (isTauriApp()) {
    await invoke('clear_glossary_terms');
    return;
  }
  localStorage.removeItem('lingo_glossary_terms');
};
