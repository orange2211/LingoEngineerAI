
import React from 'react';
import { TranslationEngine, Language, i18n } from '../types';
import { Check, Globe, Zap, Database, ShieldCheck } from 'lucide-react';

interface Props {
  engine: TranslationEngine;
  setEngine: (e: TranslationEngine) => void;
  lang: Language;
  setLang: (l: Language) => void;
}

const SettingsView: React.FC<Props> = ({ engine, setEngine, lang, setLang }) => {
  const t = i18n[lang];

  const engines: { id: TranslationEngine, name: string, icon: React.ReactNode, desc: string }[] = [
    { id: 'gemini', name: 'Gemini Pro', icon: <Zap className="text-indigo-400" />, desc: 'Next-gen reasoning engine for technical terminology.' },
    { id: 'google', name: 'Google Translate', icon: <Globe className="text-blue-400" />, desc: 'Industry standard for general purpose translation.' },
    { id: 'baidu', name: 'Baidu Fanyi', icon: <Database className="text-blue-500" />, desc: 'Optimized for English-to-Chinese technical nuances.' },
    { id: 'youdao', name: 'Youdao Dictionary', icon: <Check className="text-red-500" />, desc: 'Preferred for deep academic dictionary lookups.' },
  ];

  return (
    <div className="space-y-10 md:space-y-12 animate-in fade-in duration-500 pb-10">
      <header>
        <h2 className="text-2xl md:text-3xl font-bold text-white mb-2 flex items-center gap-3">
          <ShieldCheck className="text-indigo-400" /> {t.account}
        </h2>
        <p className="text-sm md:text-base text-slate-400">{t.accountSub}</p>
      </header>

      <section className="space-y-6">
        <div>
          <h3 className="text-lg font-bold text-white mb-1">{t.engine}</h3>
          <p className="text-slate-500 text-sm">{t.engineSub}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {engines.map((e) => (
            <button
              key={e.id}
              onClick={() => setEngine(e.id)}
              className={`flex items-start gap-4 p-4 md:p-5 rounded-2xl border transition-all text-left group ${engine === e.id ? 'bg-indigo-600/10 border-indigo-500/50 ring-2 ring-indigo-500/20' : 'bg-slate-800/40 border-slate-700/50 hover:bg-slate-800 hover:border-slate-600'}`}
            >
              <div className={`p-3 rounded-xl shrink-0 ${engine === e.id ? 'bg-indigo-600/20' : 'bg-slate-700/50 transition-colors'}`}>
                {e.icon}
              </div>
              <div className="flex-1 overflow-hidden">
                <div className="flex items-center justify-between mb-1">
                  <span className={`font-bold truncate ${engine === e.id ? 'text-white' : 'text-slate-300'}`}>{e.name}</span>
                  {engine === e.id && <div className="w-5 h-5 bg-indigo-500 rounded-full flex items-center justify-center text-white shrink-0 ml-2"><Check size={12} strokeWidth={4} /></div>}
                </div>
                <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">{e.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-6 pt-4 border-t border-slate-800/50">
        <div>
          <h3 className="text-lg font-bold text-white mb-1">{t.lang}</h3>
          <p className="text-slate-500 text-sm">{t.langSub}</p>
        </div>
        <div className="flex gap-4">
          {(['en', 'zh'] as Language[]).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className={`flex-1 flex items-center justify-center gap-3 p-4 rounded-xl border transition-all font-bold ${lang === l ? 'bg-indigo-600/10 border-indigo-500/50 text-white ring-2 ring-indigo-500/10' : 'bg-slate-800/40 border-slate-700/50 text-slate-500 hover:text-slate-300'}`}
            >
              <Globe size={18} />
              {l === 'en' ? 'English' : '中文'}
            </button>
          ))}
        </div>
      </section>

      <section className="p-6 md:p-8 glass-panel rounded-3xl border-slate-700/50 bg-indigo-600/[0.02]">
        <div className="flex flex-col lg:flex-row gap-6 lg:items-center">
          <div className="flex-1">
            <h3 className="text-lg md:text-xl font-bold text-white mb-2">{t.enterprise}</h3>
            <p className="text-xs md:text-sm text-slate-400 leading-relaxed">{t.enterpriseSub}</p>
          </div>
          <button className="w-full lg:w-auto px-8 py-3 bg-white text-slate-900 font-bold rounded-xl hover:bg-slate-200 transition-all shadow-lg whitespace-nowrap">
            {t.configProxy}
          </button>
        </div>
      </section>
    </div>
  );
};

export default SettingsView;
