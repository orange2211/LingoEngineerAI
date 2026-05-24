import * as XLSX from 'xlsx';
import {
  clearGlossaryTerms as clearStoredGlossaryTerms,
  getGlossaryTerms as getStoredGlossaryTerms,
  setGlossaryTerms as setStoredGlossaryTerms,
  setSetting,
  SETTINGS_KEYS,
} from '@/services/storage';
import type { GlossaryImportResult, GlossaryTerm } from '@/types';

const MAX_PROMPT_TERMS = 80;
const MAX_STORED_TERMS = 50000;

const normalizeWhitespace = (value: string) => value.replace(/\s+/g, ' ').trim();

const normalizeKey = (value: string) => normalizeWhitespace(value).toLowerCase();

const isUsefulTerm = (value: string) => normalizeWhitespace(value).length > 0;

const readCell = (value: unknown) => {
  if (value === null || value === undefined) return '';
  return normalizeWhitespace(String(value));
};

const dedupeTerms = (terms: GlossaryTerm[]) => {
  const map = new Map<string, GlossaryTerm>();
  for (const term of terms) {
    const zh = normalizeWhitespace(term.zh);
    const en = normalizeWhitespace(term.en);
    if (!isUsefulTerm(zh) || !isUsefulTerm(en)) continue;
    const key = `${normalizeKey(zh)}\u0000${normalizeKey(en)}`;
    if (!map.has(key)) {
      map.set(key, { zh, en });
    }
  }
  return Array.from(map.values()).slice(0, MAX_STORED_TERMS);
};

export const parseGlossaryWorkbook = async (file: File): Promise<GlossaryImportResult> => {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { terms: [], totalRows: 0, skippedRows: 0, sheetName: '' };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, raw: false });
  const terms: GlossaryTerm[] = [];
  let skippedRows = 0;

  rows.slice(1).forEach((row) => {
    const zh = readCell(row?.[0]);
    const en = readCell(row?.[1]);
    if (!isUsefulTerm(zh) && !isUsefulTerm(en)) return;
    if (!isUsefulTerm(zh) || !isUsefulTerm(en)) {
      skippedRows += 1;
      return;
    }
    terms.push({ zh, en });
  });

  return {
    terms: dedupeTerms(terms),
    totalRows: Math.max(rows.length - 1, 0),
    skippedRows,
    sheetName: firstSheetName,
  };
};

export const getGlossaryTerms = async (): Promise<GlossaryTerm[]> => {
  return dedupeTerms(await getStoredGlossaryTerms());
};

export const setGlossaryTerms = async (terms: GlossaryTerm[]) => {
  await setStoredGlossaryTerms(dedupeTerms(terms));
  await setSetting(SETTINGS_KEYS.glossaryUpdatedAt, Date.now().toString());
};

export const clearGlossaryTerms = async () => {
  await clearStoredGlossaryTerms();
  await setSetting(SETTINGS_KEYS.glossaryUpdatedAt, null);
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const containsTerm = (text: string, term: string) => {
  const normalizedText = text.toLowerCase();
  const normalizedTerm = normalizeWhitespace(term).toLowerCase();
  if (!normalizedTerm) return false;

  if (/^[a-z0-9][a-z0-9\s_./&()\-]*$/i.test(normalizedTerm)) {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizedTerm)}([^a-z0-9]|$)`, 'i');
    return pattern.test(normalizedText);
  }

  return normalizedText.includes(normalizedTerm);
};

const scoreTerm = (term: GlossaryTerm) => Math.max(term.zh.length, term.en.length) * 10 + Math.min(term.zh.length, term.en.length);

export const findGlossaryMatches = (text: string, terms: GlossaryTerm[], limit = MAX_PROMPT_TERMS): GlossaryTerm[] => {
  if (!text.trim() || terms.length === 0) return [];
  const matched = terms.filter((term) => containsTerm(text, term.zh) || containsTerm(text, term.en));
  return matched.sort((a, b) => scoreTerm(b) - scoreTerm(a)).slice(0, limit);
};

export const buildGlossaryPrompt = (terms: GlossaryTerm[]) => {
  if (terms.length === 0) return '';
  return [
    'Glossary terms matched from the user-imported bilingual glossary. Follow these mappings when the term appears in the source text, while still considering context:',
    ...terms.map((term) => `- ${term.en} = ${term.zh}`),
  ].join('\n');
};

export const downloadGlossaryTemplate = () => {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet([
    ['中文', '英文', '', '', '', ''],
    ['国外证件标志', 'Foreign ID Y/N', '', '', '', ''],
    ['分摊单位', 'Allocation Unit', '', '', '', ''],
    ['均摊终止期数', 'Amortization End Period', '', '', '', ''],
    ['分摊比例', 'Allocation Percentage', '', '', '', ''],
    ['均摊起始期数', 'Amortization Start Period', '', '', '', ''],
    ['摘要中文简称', 'Summary Chinese Abbreviation', '', '', '', ''],
    ['借方摘要代码', 'Debit Summary Code', '', '', '', ''],
    ['贷方摘要代码', 'Credit Summary Code', '', '', '', ''],
    ['现金管理摘要代码', 'LMS Summary Code', '', '', '', ''],
  ]);
  worksheet['!cols'] = [{ wch: 24 }, { wch: 36 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }];
  XLSX.utils.book_append_sheet(workbook, worksheet, '中英文对照词根库');
  XLSX.writeFile(workbook, '词根表导入模板.xlsx');
};
