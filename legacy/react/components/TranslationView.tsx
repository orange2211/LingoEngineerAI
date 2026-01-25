
import React, { useState } from 'react';
import { Send, Copy, RotateCcw, Volume2, Plus, Sparkles, AlertCircle, Search } from 'lucide-react';
import { translateText, speakWord, analyzeSingleWord } from '../services/geminiService';
import { TranslationEngine, TranslationResult, WordDetail, Language, i18n } from '../types';

interface Props {
  engine: TranslationEngine;
  lang: Language;
  onSaveWord: (word: WordDetail) => void;
  inputText: string;
  setInputText: (v: string) => void;
  result: TranslationResult | null;
  setResult: (r: TranslationResult | null) => void;
  selectedWord: WordDetail | null;
  setSelectedWord: (w: WordDetail | null) => void;
}

const TranslationView: React.FC<Props> = ({ 
  engine, 
  lang, 
  onSaveWord,
  inputText,
  setInputText,
  result,
  setResult,
  selectedWord,
  setSelectedWord
}) => {
  const [loading, setLoading] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);

  const t = i18n[lang];

  const handleTranslate = async () => {
    if (!inputText.trim()) return;
    setLoading(true);
    try {
      const res = await translateText(inputText, engine);
      setResult(res);
      if (res.words && res.words.length > 0) {
        setSelectedWord(res.words[0]);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleManualLookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!lookupQuery.trim()) return;
    
    setIsLookingUp(true);
    try {
      const wordDetail = await analyzeSingleWord(lookupQuery);
      if (wordDetail) {
        // 将查到的单词加入当前结果列表（如果不在列表里）
        const updatedWords = result?.words ? [...result.words] : [];
        if (!updatedWords.find(w => w.word.toLowerCase() === wordDetail.word.toLowerCase())) {
          updatedWords.unshift(wordDetail); // 放在最前面
          setResult(result ? { ...result, words: updatedWords } : { translatedText: '', detectedLanguage: 'en', words: updatedWords });
        }
        setSelectedWord(wordDetail);
        setLookupQuery('');
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsLookingUp(false);
    }
  };

  const clear = () => {
    setInputText('');
    setResult(null);
    setSelectedWord(null);
  };

  return (
    <div className="space-y-6 max-w-full overflow-x-hidden">
      <header className="mb-6 md:mb-8">
        <h2 className="text-2xl md:text-3xl font-bold text-white mb-2 flex items-center gap-3">
          <Sparkles className="text-indigo-400" size={24} /> {t.translate}
        </h2>
        <p className="text-sm md:text-base text-slate-400">Context-aware technical translation.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        {/* Input Panel */}
        <div className="glass-panel p-4 md:p-6 rounded-2xl flex flex-col min-h-[300px] lg:h-[400px]">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500">{t.source}</span>
            <button onClick={clear} className="p-2 text-slate-400 hover:text-white transition-colors" title={t.clear}>
              <RotateCcw size={18} />
            </button>
          </div>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="..."
            className="flex-1 bg-transparent border-none outline-none resize-none text-base md:text-lg text-white placeholder:text-slate-600"
          />
          <div className="mt-4 pt-4 border-t border-slate-700/50 flex items-center justify-between">
            <div className="text-[10px] md:text-xs text-slate-500">
              {t.chars}: {inputText.length}
            </div>
            <button
              onClick={handleTranslate}
              disabled={loading || !inputText.trim()}
              className="px-4 md:px-6 py-2 md:py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-semibold rounded-xl flex items-center gap-2 transition-all shadow-lg"
            >
              {loading ? <div className="w-4 h-4 md:w-5 md:h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><span className="text-sm md:text-base">{t.translateBtn}</span><Send size={16} /></>}
            </button>
          </div>
        </div>

        {/* Output Panel */}
        <div className="glass-panel p-4 md:p-6 rounded-2xl flex flex-col min-h-[300px] lg:h-[400px]">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500">
              {engine.toUpperCase()} {t.translateBtn}
            </span>
            <button className="p-2 text-slate-400 hover:text-white transition-colors">
              <Copy size={18} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto pr-2">
            {!result ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-600 text-center px-4">
                <AlertCircle size={32} className="mb-3 opacity-20" />
                <p className="text-sm">{t.result}</p>
              </div>
            ) : (
              <p className="text-base md:text-lg leading-relaxed text-indigo-100 whitespace-pre-wrap">{result.translatedText}</p>
            )}
          </div>
        </div>
      </div>

      {/* Word Details - Responsive Stack */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="md:col-span-1 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-widest">{t.detectedWords}</h3>
            {isLookingUp && <div className="w-3 h-3 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />}
          </div>
          
          {/* Manual Lookup Input */}
          <form onSubmit={handleManualLookup} className="relative">
            <input 
              type="text" 
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder={t.lookupPlaceholder}
              className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500/50 transition-all"
            />
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          </form>

          <div className="flex flex-row md:flex-col gap-2 overflow-x-auto md:overflow-y-auto pb-2 md:pb-0 scrollbar-hide">
            {result?.words?.map((w, idx) => (
              <button
                key={idx}
                onClick={() => setSelectedWord(w)}
                className={`flex-shrink-0 md:w-full text-left p-3 md:p-4 rounded-xl border transition-all ${selectedWord?.word === w.word ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300' : 'bg-slate-800/40 border-slate-700/50 text-slate-400 hover:bg-slate-800'}`}
              >
                <div className="font-bold text-sm md:text-base truncate">{w.word}</div>
                <div className="text-[10px] opacity-70 truncate">{w.phonetic}</div>
              </button>
            ))}
            {(!result?.words || result.words.length === 0) && !isLookingUp && (
              <div className="hidden md:block p-4 text-center text-xs text-slate-600 italic">
                {t.lookupPlaceholder}
              </div>
            )}
          </div>
        </div>

        <div className="md:col-span-2 glass-panel rounded-2xl p-6 md:p-8 relative overflow-hidden group min-h-[300px] flex flex-col">
          {selectedWord ? (
            <div className="relative z-10">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-2xl md:text-4xl font-bold text-white mb-1">{selectedWord.word}</h2>
                  <div className="flex items-center gap-3 text-indigo-400">
                    <span className="text-sm md:text-lg font-medium">{selectedWord.phonetic}</span>
                    <button onClick={() => speakWord(selectedWord.word)} className="p-1.5 md:p-2 rounded-full bg-indigo-600/20 hover:bg-indigo-600/40 transition-colors">
                      <Volume2 size={18} />
                    </button>
                  </div>
                </div>
                <button onClick={() => onSaveWord(selectedWord)} className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 hover:bg-white text-slate-900 rounded-lg font-bold transition-all">
                  <Plus size={20} />
                  <span>{t.collect}</span>
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <h4 className="text-[10px] md:text-xs font-bold text-indigo-500/80 uppercase mb-2 tracking-widest">{t.chineseTrans}</h4>
                  <p className="text-lg md:text-xl text-slate-200 font-medium">{selectedWord.translation}</p>
                </div>
                <div>
                  <h4 className="text-[10px] md:text-xs font-bold text-indigo-500/80 uppercase mb-2 tracking-widest">{t.definition}</h4>
                  <p className="text-sm md:text-lg text-slate-400 leading-relaxed">{selectedWord.definition}</p>
                </div>
                <div className="p-3 md:p-4 bg-slate-900/50 rounded-xl border border-slate-700/50 italic text-slate-300 text-sm md:text-base">
                  <span className="text-indigo-400 block mb-1 text-[10px] md:text-sm not-italic font-bold">{t.example}</span>
                  "{selectedWord.example}"
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-600 text-center">
              <p className="text-sm">{t.wordAnalysis}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TranslationView;
