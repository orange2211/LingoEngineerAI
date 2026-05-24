
import { GoogleGenAI, Type, Modality } from '@google/genai';
import { buildGlossaryPrompt } from '@/services/glossaryService';
import { GlossaryTerm, TranslationDomain, TranslationEngine, TranslationResult, WordDetail } from '@/types';
import { getSetting } from '@/services/storage';

const STORAGE_KEYS = {
  gemini: 'lingo_api_key_gemini',
  glm: 'lingo_api_key_glm',
  qwen: 'lingo_api_key_qwen',
};

const env = import.meta.env as Record<string, string | undefined>;
const isDev = import.meta.env.DEV;
const GLM_ENDPOINT = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
const QWEN_ENDPOINT = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';
const DEFAULT_GLM_MODEL = env.VITE_GLM_MODEL || 'glm-4';
const DEFAULT_QWEN_MODEL = env.VITE_QWEN_MODEL || 'qwen-plus';
const GLM_TTS_ENDPOINT = env.VITE_GLM_TTS_ENDPOINT
  || (isDev ? '/api/glm/tts' : 'https://open.bigmodel.cn/api/paas/v4/audio/speech');
const QWEN_TTS_ENDPOINT = env.VITE_QWEN_TTS_ENDPOINT
  || (isDev ? '/api/qwen/tts' : 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation');
const DEFAULT_GLM_TTS_MODEL = env.VITE_GLM_TTS_MODEL || 'glm-tts';
const DEFAULT_QWEN_TTS_MODEL = env.VITE_QWEN_TTS_MODEL || 'qwen3-tts-flash';
const DEFAULT_GLM_TTS_VOICE = env.VITE_GLM_TTS_VOICE || 'tongtong';
const DEFAULT_QWEN_TTS_VOICE = env.VITE_QWEN_TTS_VOICE || 'Cherry';
const DEFAULT_QWEN_TTS_LANGUAGE = env.VITE_QWEN_TTS_LANGUAGE || '';
const DEFAULT_GLM_TTS_FORMAT = env.VITE_GLM_TTS_FORMAT || 'wav';
const DEFAULT_TTS_FORMAT = env.VITE_TTS_FORMAT || 'mp3';

// Helper for decoding base64 audio data
const decode = (base64: string) => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

// Helper for converting raw PCM bytes to AudioBuffer
const decodeAudioData = async (
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> => {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
};

const wordSchema = {
  type: Type.OBJECT,
  properties: {
    word: { type: Type.STRING },
    phonetic: { type: Type.STRING },
    definition: { type: Type.STRING },
    example: { type: Type.STRING },
    translation: { type: Type.STRING },
    partOfSpeech: { type: Type.STRING, description: "Part of speech, e.g. noun, verb, adjective, adverb, phrase" },
    tense: { type: Type.STRING, description: "Tense/aspect/voice if applicable, e.g. present progressive, past participle, passive voice; use 'base form' or 'not applicable' when none" },
    grammaticalNumber: { type: Type.STRING, description: "Number or count form if applicable, e.g. singular, plural, uncountable, comparative, superlative; use 'not applicable' when none" },
    lemma: { type: Type.STRING, description: "Dictionary/base form before inflection or derivation" },
    morphology: { type: Type.STRING, description: "Short explanation of inflection/derivation from lemma to word" },
    complexity: { type: Type.INTEGER, description: "Word complexity from 1 to 5" },
    proficiency: { type: Type.INTEGER, description: "Initial proficiency (always set 1 for new words)" },
    tags: { 
      type: Type.ARRAY, 
      items: { type: Type.STRING },
      description: "Tags like 'Technical', 'General', 'Academic', 'Business', 'Dining', 'Travel'"
    },
  },
  required: ["word", "phonetic", "definition", "example", "translation", "partOfSpeech", "tense", "grammaticalNumber", "lemma", "morphology", "complexity", "proficiency", "tags"],
};

const engineStyles: Record<TranslationEngine, string> = {
  gemini: 'Balance technical reasoning with context-aware clarity for collaboration.',
  glm: 'Prioritize precise technical terminology with concise Chinese phrasing.',
  qwen: 'Deliver fluent Chinese output with clear, consistent technical terms.',
};

const domainInstructions: Record<TranslationDomain, string> = {
  banking: [
    'Translate as a senior banking-domain Chinese technical translator for bank business systems.',
    'Default context is banking operations plus banking IT systems: deposits, loans, cards, payments, clearing/settlement, accounting, risk, compliance, teller/counter operations, core banking, channel systems, batch jobs, APIs, database tables, and transaction processing.',
    'Resolve ambiguous terms using banking context. Examples: account=账户, balance=余额, posting=记账/入账, settlement=清算/结算, clearing=清分/清算, limit=限额, facility=授信额度, customer=客户, branch=机构/网点, teller=柜员, voucher=凭证, reversal=冲正, write-off=核销, due date=到期日, delinquency=逾期.',
    'Keep transaction codes, product codes, field names, table names, API names, class names, enum values, acronyms, placeholders, numbers, and punctuation exactly as identifiers unless they are normal prose.',
    'Prefer established Chinese banking terminology over literal translation. If a term has multiple valid banking translations, choose the one that best matches the surrounding business process.',
  ].join(' '),
  general: [
    'Translate as a professional Chinese technical translator without assuming a specific industry.',
    'Preserve identifiers such as code symbols, field names, API names, table names, acronyms, placeholders, numbers, and punctuation exactly unless they are normal prose.',
    'Prefer natural, clear Chinese over word-for-word translation while keeping all source information.',
  ].join(' '),
};

const translationQualityRules = [
  'Output language: Simplified Chinese unless the source is already Chinese; if the source is Chinese, polish only when needed and keep the original meaning.',
  'Accuracy first: do not omit, add, or invent business facts. Preserve condition, causality, negation, scope, and sequence.',
  'Style: concise, formal, documentation-ready Chinese suitable for requirement documents, design documents, tickets, and technical communication.',
  'Terminology: translate the same source term consistently throughout the text.',
  'Structure: preserve paragraphs, bullets, numbering, line breaks, Markdown, code fences, variables, and inline code as much as possible.',
  'Do not translate proper nouns, product names, system names, module names, file paths, URLs, commands, SQL fragments, JSON keys, or code identifiers.',
  'If the input mixes Chinese and English, translate English parts into Chinese and keep existing Chinese natural; do not duplicate meanings.',
  'Return JSON only. The translatedText field must contain only the final translation, with no explanations, alternatives, notes, or markdown fences unless present in the source.',
];

const readEnvKey = (keys: string[]) => {
  for (const key of keys) {
    if (env[key]) return env[key] as string;
  }
  return '';
};

const readStoredKey = async (storageKey: string, envKeys: string[]) => {
  let stored = '';
  try {
    stored = (await getSetting(storageKey)) || '';
  } catch (error) {
    console.warn('Failed to read stored API key', error);
  }
  return stored || readEnvKey(envKeys);
};

const getApiKey = async (engine: TranslationEngine) => {
  switch (engine) {
    case 'glm':
      return await readStoredKey(STORAGE_KEYS.glm, ['VITE_GLM_API_KEY']);
    case 'qwen':
      return await readStoredKey(STORAGE_KEYS.qwen, ['VITE_QWEN_API_KEY', 'VITE_DASHSCOPE_API_KEY']);
    default:
      return await readStoredKey(STORAGE_KEYS.gemini, ['VITE_GEMINI_API_KEY', 'VITE_API_KEY', 'API_KEY', 'GEMINI_API_KEY']);
  }
};

const safeJsonParse = <T>(text: string): T | null => {
  const trimmed = text.trim();
  try {
    const first = JSON.parse(trimmed) as unknown;
    if (typeof first === 'string') {
      const nested = first.trim();
      try {
        return JSON.parse(nested) as T;
      } catch (nestedError) {
        const start = nested.indexOf('{');
        const end = nested.lastIndexOf('}');
        if (start !== -1 && end !== -1 && end > start) {
          return JSON.parse(nested.slice(start, end + 1)) as T;
        }
        console.warn('Failed to parse nested JSON response', nestedError);
        return null;
      }
    }
    return first as T;
  } catch (error) {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as T;
      } catch (innerError) {
        console.warn('Failed to parse JSON response', innerError);
      }
    }
    console.warn('Failed to parse JSON response', error);
  }
  return null;
};

const buildTranslationPrompt = (
  text: string,
  engine: TranslationEngine,
  domain: TranslationDomain = 'banking',
  glossaryPrompt = '',
) => {
  return [
    'Translate the following technical text to Chinese.',
    `Translation Persona: You are the intelligent core of the ${engine} engine.`,
    `Style Instruction: ${engineStyles[engine]}`,
    `Professional Domain: ${domain}. ${domainInstructions[domain]}`,
    `Translation Quality Rules:
- ${translationQualityRules.join('\n- ')}`,
    glossaryPrompt,
    'If glossary guidance conflicts with general style, prefer the glossary for matched terminology unless it is clearly wrong in context.',
    'Return ONLY valid JSON with the schema:',
    '{"translatedText":"...","detectedLanguage":"...","words":[{"word":"...","phonetic":"...","definition":"...","example":"...","translation":"...","partOfSpeech":"...","tense":"...","grammaticalNumber":"...","lemma":"...","morphology":"...","complexity":1,"proficiency":1,"tags":["..."]}]}',
    'For each word, "phonetic" must be non-empty. Use IPA for English words and pinyin for Chinese words.',
    'For each word, identify partOfSpeech, tense/aspect if applicable, grammaticalNumber/count/comparison form if applicable, lemma/base form, and morphology from lemma to current form.',
    'Pick 5-8 key technical words from the source text.',
    `Text: """${text}"""`,
  ].join('\n');
};

const buildWordPrompt = (word: string) => {
  return [
    'Provide detailed technical analysis for the given word.',
    'Return ONLY valid JSON with the schema:',
    '{"word":"...","phonetic":"...","definition":"...","example":"...","translation":"...","partOfSpeech":"...","tense":"...","grammaticalNumber":"...","lemma":"...","morphology":"...","complexity":1,"proficiency":1,"tags":["..."]}',
    'The "phonetic" field must be non-empty. Use IPA for English words and pinyin for Chinese words.',
    'Identify partOfSpeech, tense/aspect if applicable, grammaticalNumber/count/comparison form if applicable, lemma/base form, and morphology from lemma to current form.',
    `Word: "${word}"`,
  ].join('\n');
};

const base64UrlEncode = (input: string) => {
  return btoa(input).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const base64UrlEncodeBytes = (bytes: Uint8Array) => {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return base64UrlEncode(binary);
};

const hmacSha256Base64Url = async (data: string, secret: string) => {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return base64UrlEncodeBytes(new Uint8Array(signature));
};

const createZhipuAuthToken = async (apiKey: string) => {
  const parts = apiKey.split('.');
  if (parts.length !== 2) return apiKey;
  if (!crypto?.subtle) return apiKey;
  const [apiId, secret] = parts;
  const timestamp = Math.floor(Date.now() / 1000);
  const header = { alg: 'HS256', sign_type: 'SIGN', typ: 'JWT' };
  const payload = { api_key: apiId, exp: timestamp + 600, timestamp };
  const unsigned = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const signature = await hmacSha256Base64Url(unsigned, secret);
  return `${unsigned}.${signature}`;
};

const fetchChatCompletion = async (
  endpoint: string,
  apiKey: string,
  payload: Record<string, unknown>,
) => {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`API request failed: ${message}`);
  }

  return response.json();
};

type AudioPayload = { buffer: ArrayBuffer; mimeType: string } | { base64: string; mimeType: string };

const resolveAudioMimeType = (format?: string, contentType?: string) => {
  if (contentType && contentType.startsWith('audio/')) {
    return contentType.split(';')[0];
  }
  if (!format) return 'audio/mpeg';
  const lower = format.toLowerCase();
  switch (lower) {
    case 'wav':
      return 'audio/wav';
    case 'ogg':
      return 'audio/ogg';
    case 'pcm':
      return 'audio/pcm';
    default:
      return 'audio/mpeg';
  }
};

const resolveAudioFromJson = (data: any): { base64: string; mimeType: string } | null => {
  if (!data) return null;
  if (typeof data.audio === 'string') {
    return { base64: data.audio, mimeType: resolveAudioMimeType(data.format, data.mime_type) };
  }
  if (typeof data.data === 'string') {
    return { base64: data.data, mimeType: resolveAudioMimeType(data.format, data.mime_type) };
  }
  if (typeof data.output?.audio === 'string') {
    return { base64: data.output.audio, mimeType: resolveAudioMimeType(data.output.format, data.output.mime_type) };
  }
  if (typeof data.output?.audio?.data === 'string' && data.output.audio.data) {
    return { base64: data.output.audio.data, mimeType: resolveAudioMimeType(data.output.audio.format, data.output.audio.mime_type) };
  }
  const choiceAudio = data.choices?.[0]?.audio || data.choices?.[0]?.message?.audio;
  if (typeof choiceAudio?.data === 'string') {
    return { base64: choiceAudio.data, mimeType: resolveAudioMimeType(choiceAudio.format, choiceAudio.mime_type) };
  }
  return null;
};

const resolveAudioUrlFromJson = (data: any): string | null => {
  if (!data) return null;
  if (typeof data.output?.audio?.url === 'string') return data.output.audio.url;
  if (typeof data.output?.url === 'string') return data.output.url;
  if (typeof data.output?.audio_url === 'string') return data.output.audio_url;
  if (typeof data.url === 'string') return data.url;
  return null;
};

const playAudioPayload = async (payload: AudioPayload) => {
  if ('buffer' in payload) {
    const blob = new Blob([payload.buffer], { type: payload.mimeType || 'audio/mpeg' });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.addEventListener('ended', () => URL.revokeObjectURL(url));
    await audio.play();
    return;
  }
  const audio = new Audio(`data:${payload.mimeType || 'audio/mpeg'};base64,${payload.base64}`);
  await audio.play();
};

const fetchAudioSpeech = async (
  endpoint: string,
  apiKey: string,
  payload: Record<string, unknown>,
): Promise<AudioPayload> => {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`API request failed: ${message}`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await response.json();
    const audioPayload = resolveAudioFromJson(data);
    if (!audioPayload) {
      const audioUrl = resolveAudioUrlFromJson(data);
      if (audioUrl) {
        const audioResponse = await fetch(audioUrl);
        if (!audioResponse.ok) {
          throw new Error('Failed to fetch audio url.');
        }
        const audioBuffer = await audioResponse.arrayBuffer();
        const audioType = audioResponse.headers.get('content-type') || undefined;
        return { buffer: audioBuffer, mimeType: resolveAudioMimeType(undefined, audioType) };
      }
      throw new Error('No audio data in response.');
    }
    return audioPayload;
  }

  const buffer = await response.arrayBuffer();
  return { buffer, mimeType: resolveAudioMimeType(undefined, contentType) };
};

const resolveQwenLanguageType = (text: string) => {
  if (DEFAULT_QWEN_TTS_LANGUAGE) return DEFAULT_QWEN_TTS_LANGUAGE;
  const hasCjk = /[\u4e00-\u9fff]/.test(text);
  return hasCjk ? 'Chinese' : 'English';
};

const normalizeWordDetail = (word: WordDetail): WordDetail => ({
  ...word,
  partOfSpeech: word.partOfSpeech || 'unknown',
  tense: word.tense || 'not applicable',
  grammaticalNumber: word.grammaticalNumber || 'not applicable',
  lemma: word.lemma || word.word,
  morphology: word.morphology || 'base form or not specified',
});

const normalizeTranslationResult = (result: TranslationResult): TranslationResult => ({
  ...result,
  words: result.words?.map(normalizeWordDetail),
});

const translateWithGemini = async (
  text: string,
  engine: TranslationEngine,
  domain: TranslationDomain,
  glossaryPrompt: string,
): Promise<TranslationResult> => {
  const apiKey = await getApiKey('gemini');
  if (!apiKey) throw new Error('Missing Gemini API key');
  const ai = new GoogleGenAI({ apiKey });
  const prompt = buildTranslationPrompt(text, engine, domain, glossaryPrompt);

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          translatedText: { type: Type.STRING },
          detectedLanguage: { type: Type.STRING },
          words: {
            type: Type.ARRAY,
            items: wordSchema,
          },
        },
        required: ['translatedText', 'detectedLanguage'],
      },
    },
  });

  const parsed = safeJsonParse<TranslationResult>(response.text || '');
  if (!parsed) {
    return { translatedText: 'Translation failed.', detectedLanguage: 'en' };
  }
  return normalizeTranslationResult(parsed);
};

const translateWithOpenAiCompatible = async (
  text: string,
  engine: TranslationEngine,
  domain: TranslationDomain,
  glossaryPrompt: string,
  endpoint: string,
  model: string,
  authToken: string,
): Promise<TranslationResult> => {
  const prompt = buildTranslationPrompt(text, engine, domain, glossaryPrompt);
  const data = await fetchChatCompletion(endpoint, authToken, {
    model,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.1,
  });
  const content = data?.choices?.[0]?.message?.content || '';
  const parsed = safeJsonParse<TranslationResult>(content);
  if (!parsed) {
    return { translatedText: content || 'Translation failed.', detectedLanguage: 'en' };
  }
  return normalizeTranslationResult(parsed);
};

export const translateText = async (
  text: string,
  engine: TranslationEngine,
  domain: TranslationDomain = 'banking',
  glossaryTerms: GlossaryTerm[] = [],
): Promise<TranslationResult> => {
  const glossaryPrompt = buildGlossaryPrompt(glossaryTerms);
  switch (engine) {
    case 'glm': {
      const apiKey = await getApiKey('glm');
      if (!apiKey) throw new Error('Missing GLM API key');
      const authToken = await createZhipuAuthToken(apiKey);
      const result = await translateWithOpenAiCompatible(text, engine, domain, glossaryPrompt, GLM_ENDPOINT, DEFAULT_GLM_MODEL, authToken);
      return ensureWordPhonetics(result, engine);
    }
    case 'qwen': {
      const apiKey = await getApiKey('qwen');
      if (!apiKey) throw new Error('Missing Qwen API key');
      const result = await translateWithOpenAiCompatible(text, engine, domain, glossaryPrompt, QWEN_ENDPOINT, DEFAULT_QWEN_MODEL, apiKey);
      return ensureWordPhonetics(result, engine);
    }
    default:
      return ensureWordPhonetics(await translateWithGemini(text, engine, domain, glossaryPrompt), engine);
  }
};

const analyzeWithGemini = async (word: string): Promise<WordDetail | null> => {
  const apiKey = await getApiKey('gemini');
  if (!apiKey) throw new Error('Missing Gemini API key');
  const ai = new GoogleGenAI({ apiKey });
  const prompt = buildWordPrompt(word);

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: wordSchema,
    },
  });

  const parsed = safeJsonParse<WordDetail>(response.text || '');
  if (!parsed) return null;
  return normalizeWordDetail(parsed);
};

const analyzeWithOpenAiCompatible = async (
  word: string,
  endpoint: string,
  model: string,
  authToken: string,
): Promise<WordDetail | null> => {
  const prompt = buildWordPrompt(word);
  const data = await fetchChatCompletion(endpoint, authToken, {
    model,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.2,
  });
  const content = data?.choices?.[0]?.message?.content || '';
  const parsed = safeJsonParse<WordDetail>(content);
  if (!parsed) return null;
  return normalizeWordDetail(parsed);
};

const ensureWordPhonetics = async (
  result: TranslationResult,
  engine: TranslationEngine,
): Promise<TranslationResult> => {
  if (!result.words?.length) return result;
  const needsPhonetic = result.words.some((word) => !word.phonetic || !word.phonetic.trim());
  if (!needsPhonetic) return result;

  const enriched = await Promise.all(result.words.map(async (word) => {
    if (word.phonetic && word.phonetic.trim()) return normalizeWordDetail(word);
    try {
      const detail = await analyzeSingleWord(word.word, engine);
      if (!detail) return word;
      return {
        ...word,
        ...detail,
        translation: detail.translation || word.translation,
        phonetic: detail.phonetic || word.phonetic,
      };
    } catch (error) {
      console.warn('Failed to enrich phonetic', error);
      return word;
    }
  }));

  return { ...result, words: enriched };
};

export const analyzeSingleWord = async (
  word: string,
  engine: TranslationEngine,
): Promise<WordDetail | null> => {
  switch (engine) {
    case 'glm': {
      const apiKey = await getApiKey('glm');
      if (!apiKey) throw new Error('Missing GLM API key');
      const authToken = await createZhipuAuthToken(apiKey);
      return analyzeWithOpenAiCompatible(word, GLM_ENDPOINT, DEFAULT_GLM_MODEL, authToken);
    }
    case 'qwen': {
      const apiKey = await getApiKey('qwen');
      if (!apiKey) throw new Error('Missing Qwen API key');
      return analyzeWithOpenAiCompatible(word, QWEN_ENDPOINT, DEFAULT_QWEN_MODEL, apiKey);
    }
    default:
      return analyzeWithGemini(word);
  }
};

const speakWithBrowser = (text: string) => {
  if ('speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  } else {
    console.warn('speechSynthesis unavailable.');
  }
};

const speakWithGemini = async (text: string, apiKey: string) => {
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-preview-tts',
    contents: [{ parts: [{ text: `Say clearly: ${text}` }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) return;

  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  const audioBuffer = await decodeAudioData(decode(base64Audio), audioCtx, 24000, 1);
  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(audioCtx.destination);
  source.start();
};

const speakWithOpenAiCompatible = async (
  text: string,
  endpoint: string,
  model: string,
  apiKey: string,
  voice: string,
) => {
  const primaryPayload = {
    model,
    input: text,
    voice,
    response_format: DEFAULT_TTS_FORMAT,
  };
  try {
    const audioPayload = await fetchAudioSpeech(endpoint, apiKey, primaryPayload);
    await playAudioPayload(audioPayload);
    return;
  } catch (error) {
    console.warn('TTS request failed, retrying with alternate payload', error);
  }
  const fallbackPayload = {
    model,
    text,
    voice,
    response_format: DEFAULT_TTS_FORMAT,
  };
  const audioPayload = await fetchAudioSpeech(endpoint, apiKey, fallbackPayload);
  await playAudioPayload(audioPayload);
};

const speakWithGlmTts = async (
  text: string,
  apiKey: string,
) => {
  const payload = {
    model: DEFAULT_GLM_TTS_MODEL,
    input: text,
    voice: DEFAULT_GLM_TTS_VOICE,
    response_format: DEFAULT_GLM_TTS_FORMAT,
  };
  const audioPayload = await fetchAudioSpeech(GLM_TTS_ENDPOINT, apiKey, payload);
  await playAudioPayload(audioPayload);
};

const speakWithDashscopeTts = async (
  text: string,
  apiKey: string,
) => {
  const languageType = resolveQwenLanguageType(text);
  const payload = {
    model: DEFAULT_QWEN_TTS_MODEL,
    input: {
      text,
      voice: DEFAULT_QWEN_TTS_VOICE,
      language_type: languageType,
    },
  };
  try {
    const audioPayload = await fetchAudioSpeech(QWEN_TTS_ENDPOINT, apiKey, payload);
    await playAudioPayload(audioPayload);
    return;
  } catch (error) {
    console.warn('DashScope TTS payload failed, retrying with parameters payload', error);
  }
  const fallbackPayload = {
    model: DEFAULT_QWEN_TTS_MODEL,
    input: { text },
    parameters: {
      voice: DEFAULT_QWEN_TTS_VOICE,
      language_type: languageType,
      format: DEFAULT_TTS_FORMAT,
    },
  };
  const audioPayload = await fetchAudioSpeech(QWEN_TTS_ENDPOINT, apiKey, fallbackPayload);
  await playAudioPayload(audioPayload);
};

export const editImageWithPrompt = async (
  base64Image: string,
  prompt: string,
  mimeType: string
): Promise<string> => {
  const apiKey = await getApiKey('gemini');
  if (!apiKey) throw new Error('Missing Gemini API key');
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        {
          inlineData: { data: base64Image, mimeType: mimeType }
        },
        { text: prompt },
      ],
    },
  });

  const candidate = response.candidates?.[0];
  if (candidate?.content?.parts) {
    for (const part of candidate.content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
  }
  throw new Error("No image generated");
};

export const speakWord = async (text: string, engine: TranslationEngine): Promise<void> => {
  const geminiKey = await getApiKey('gemini');
  try {
    if (engine === 'glm') {
      const apiKey = await getApiKey('glm');
      if (apiKey) {
        const authToken = await createZhipuAuthToken(apiKey);
        await speakWithGlmTts(text, authToken);
        return;
      }
    } else if (engine === 'qwen') {
      const apiKey = await getApiKey('qwen');
      if (apiKey) {
        await speakWithDashscopeTts(text, apiKey);
        return;
      }
    } else if (engine === 'gemini' && geminiKey) {
      await speakWithGemini(text, geminiKey);
      return;
    }
  } catch (error) {
    console.warn('Primary TTS failed', error);
  }

  if (geminiKey) {
    try {
      await speakWithGemini(text, geminiKey);
      return;
    } catch (error) {
      console.warn('Gemini TTS fallback failed', error);
    }
  }

  speakWithBrowser(text);
};
