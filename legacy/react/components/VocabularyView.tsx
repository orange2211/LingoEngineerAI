
import React, { useState, useMemo } from 'react';
import { Search, Trash2, Volume2, Calendar, FileText, ChevronDown, Star, BarChart3, Brain, Target, Filter } from 'lucide-react';
import { WordDetail, Language, i18n } from '../types';
import { speakWord } from '../services/geminiService';

interface Props {
  vocabulary: WordDetail[];
  lang: Language;
  onRemoveWord: (wordStr: string) => void;
  onUpdateProficiency: (wordStr: string, level: number) => void;
}

const VocabularyView: React.FC<Props> = ({ vocabulary, lang, onRemoveWord, onUpdateProficiency }) => {
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'alphabetical' | 'complexity' | 'proficiency'>('newest');
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const t = i18n[lang];

  // 1. 统计数据计算
  const stats = useMemo(() => {
    const total = vocabulary.length;
    const avgComplexity = total > 0 ? (vocabulary.reduce((acc, curr) => acc + curr.complexity, 0) / total).toFixed(1) : 0;
    const avgProficiency = total > 0 ? (vocabulary.reduce((acc, curr) => acc + curr.proficiency, 0) / (total * 5) * 100).toFixed(0) : 0;
    return { total, avgComplexity, avgProficiency };
  }, [vocabulary]);

  // 2. 获取所有不重复标签
  const allTags = useMemo(() => {
    const tags = new Set<string>();
    vocabulary.forEach(v => v.tags?.forEach(tag => tags.add(tag)));
    return Array.from(tags);
  }, [vocabulary]);

  // 3. 过滤与排序逻辑
  const filteredVocab = useMemo(() => {
    let result = vocabulary.filter(v => 
      (v.word.toLowerCase().includes(search.toLowerCase()) || v.translation.includes(search)) &&
      (!activeTag || v.tags?.includes(activeTag))
    );

    if (sortOrder === 'alphabetical') {
      result.sort((a, b) => a.word.localeCompare(b.word));
    } else if (sortOrder === 'complexity') {
      result.sort((a, b) => b.complexity - a.complexity);
    } else if (sortOrder === 'proficiency') {
      result.sort((a, b) => a.proficiency - b.proficiency);
    } else {
      result.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    }

    return result;
  }, [vocabulary, search, sortOrder, activeTag]);

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-500 pb-10">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-2 flex items-center gap-3">
            <FileText className="text-indigo-400" /> {t.glossary}
          </h2>
          <p className="text-sm text-slate-400">{t.glossarySub}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 md:gap-4 w-full md:w-auto">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
            <input 
              type="text" 
              placeholder={t.searchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-4 py-2 w-full text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
            />
          </div>
          <div className="relative group">
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as any)}
              className="appearance-none w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2 pr-10 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 text-slate-300 text-sm font-medium cursor-pointer"
            >
              <option value="newest">{t.recentFirst}</option>
              <option value="alphabetical">{t.alphabetical}</option>
              <option value="complexity">{t.complexityHigh}</option>
              <option value="proficiency">{t.proficiencyLow}</option>
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" size={16} />
          </div>
        </div>
      </header>

      {/* 统计面板 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon={<BarChart3 size={20} className="text-blue-400" />} label={t.totalWords} value={stats.total} />
        <StatCard icon={<Brain size={20} className="text-purple-400" />} label={t.avgComplexity} value={`${stats.avgComplexity}/5.0`} />
        <StatCard icon={<Target size={20} className="text-emerald-400" />} label={t.masteryProgress} value={`${stats.avgProficiency}%`} />
      </div>

      {/* 标签过滤栏 */}
      <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-hide">
        <div className="p-2 text-slate-500 shrink-0">
          <Filter size={16} />
        </div>
        <button
          onClick={() => setActiveTag(null)}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all border whitespace-nowrap ${!activeTag ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500'}`}
        >
          {t.allTags}
        </button>
        {allTags.map(tag => (
          <button
            key={tag}
            onClick={() => setActiveTag(tag)}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all border whitespace-nowrap ${activeTag === tag ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500'}`}
          >
            {tag}
          </button>
        ))}
      </div>

      {filteredVocab.length === 0 ? (
        <div className="glass-panel rounded-3xl p-10 md:p-16 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mb-6 text-slate-600">
            <FileText size={32} />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">{t.noWords}</h3>
          <p className="text-xs text-slate-500 max-w-xs">{t.noWordsSub}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {filteredVocab.map((word, idx) => (
            <div key={idx} className="glass-panel p-5 md:p-6 rounded-2xl border-slate-700/50 hover:border-indigo-500/30 transition-all group relative overflow-hidden">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-white mb-1 group-hover:text-indigo-400 transition-colors">
                    {word.word}
                  </h3>
                  <div className="flex items-center gap-2 text-slate-400 text-[10px]">
                    <span className="truncate max-w-[100px]">{word.phonetic}</span>
                    <button onClick={() => speakWord(word.word)} className="p-1 rounded-full hover:bg-indigo-600/20 text-indigo-400">
                      <Volume2 size={12} />
                    </button>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map(star => (
                      <Star key={star} size={10} className={star <= word.complexity ? 'text-amber-400 fill-amber-400' : 'text-slate-700'} />
                    ))}
                  </div>
                  <button onClick={() => onRemoveWord(word.word)} className="p-1.5 text-slate-600 hover:text-red-400 transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-base text-indigo-200 font-medium leading-tight">{word.translation}</p>
                
                {/* 熟练度修改 */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[9px] uppercase font-black tracking-tighter text-slate-500">
                    <span>{t.proficiency}</span>
                    <span>{word.proficiency}/5</span>
                  </div>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(lvl => (
                      <button
                        key={lvl}
                        onClick={() => onUpdateProficiency(word.word, lvl)}
                        className={`h-1.5 flex-1 rounded-full transition-all ${lvl <= word.proficiency ? 'bg-emerald-500' : 'bg-slate-700 hover:bg-slate-600'}`}
                      />
                    ))}
                  </div>
                </div>

                {/* 标签展示 */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {word.tags?.map(tag => (
                    <span key={tag} className="px-2 py-0.5 bg-slate-800/80 text-[9px] text-slate-400 border border-slate-700 rounded-md">
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-4 border-t border-slate-700/50 mt-4 text-[9px] uppercase font-bold tracking-widest text-slate-500">
                  <Calendar size={10} />
                  <span>{t.addedOn} {new Date(word.savedAt || 0).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const StatCard: React.FC<{ icon: React.ReactNode, label: string, value: string | number }> = ({ icon, label, value }) => (
  <div className="glass-panel p-4 rounded-2xl flex items-center gap-4">
    <div className="w-10 h-10 rounded-xl bg-slate-800/50 flex items-center justify-center border border-white/5">
      {icon}
    </div>
    <div>
      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{label}</div>
      <div className="text-xl font-bold text-white">{value}</div>
    </div>
  </div>
);

export default VocabularyView;
