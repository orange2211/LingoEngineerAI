
import { GoogleGenAI, Type, Modality } from '@google/genai';
import { TranslationEngine, TranslationResult, WordDetail } from '@/types';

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
    complexity: { type: Type.INTEGER, description: "Word complexity from 1 to 5" },
    proficiency: { type: Type.INTEGER, description: "Initial proficiency (always set 1 for new words)" },
    tags: { 
      type: Type.ARRAY, 
      items: { type: Type.STRING },
      description: "Tags like 'Technical', 'General', 'Academic', 'Business', 'Dining', 'Travel'"
    },
  },
  required: ["word", "phonetic", "definition", "example", "translation", "complexity", "proficiency", "tags"],
};

export const translateText = async (
  text: string,
  engine: TranslationEngine
): Promise<TranslationResult> => {
  const apiKey = import.meta.env.VITE_API_KEY || import.meta.env.API_KEY || import.meta.env.GEMINI_API_KEY || '';
  const ai = new GoogleGenAI({ apiKey });
  
  let engineStyle = "";
  switch(engine) {
    case 'google':
      engineStyle = "Focus on extreme precision, high literal accuracy, and standardized industry terminology.";
      break;
    case 'baidu':
      engineStyle = "Focus on natural Chinese technical phrasing and local software developer jargon. Use terms common in the Chinese tech industry (e.g., '面向对象' for OOP).";
      break;
    case 'youdao':
      engineStyle = "Provide a detailed, dictionary-like translation with structural clarity and grammatical emphasis.";
      break;
    default:
      engineStyle = "Balance technical reasoning with context-aware intelligence, prioritizing clarity for international collaboration.";
  }

  const prompt = `Translate the following technical text to Chinese. 
  Translation Persona: You are the intelligent core of the ${engine} engine.
  Style Instruction: ${engineStyle}
  
  Text to translate: "${text}"
  
  Task: 
  1. Provide the translation.
  2. Identify 5-8 key technical words and analyze them deeply including complexity (1-5) and specific tags.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
    config: {
      responseMimeType: "application/json",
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
        required: ["translatedText", "detectedLanguage"],
      },
    },
  });

  try {
    return JSON.parse(response.text.trim()) as TranslationResult;
  } catch (e) {
    console.error("Failed to parse Gemini response", e);
    return { translatedText: "Translation failed.", detectedLanguage: "en" };
  }
};

export const analyzeSingleWord = async (word: string): Promise<WordDetail | null> => {
  const apiKey = import.meta.env.VITE_API_KEY || import.meta.env.API_KEY || import.meta.env.GEMINI_API_KEY || '';
  const ai = new GoogleGenAI({ apiKey });
  const prompt = `Provide detailed technical analysis for word: "${word}". Include complexity (1-5) and relevant tags.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: wordSchema,
    },
  });

  try {
    return JSON.parse(response.text.trim()) as WordDetail;
  } catch (e) {
    console.error("Failed to analyze word", e);
    return null;
  }
};

export const editImageWithPrompt = async (
  base64Image: string,
  prompt: string,
  mimeType: string
): Promise<string> => {
  const apiKey = import.meta.env.VITE_API_KEY || import.meta.env.API_KEY || import.meta.env.GEMINI_API_KEY || '';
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

export const speakWord = async (text: string): Promise<void> => {
  const apiKey = import.meta.env.VITE_API_KEY || import.meta.env.API_KEY || import.meta.env.GEMINI_API_KEY || '';
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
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
