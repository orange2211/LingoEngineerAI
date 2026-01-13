
import React, { useState, useEffect } from 'react';
import { 
  Languages, 
  BookMarked, 
  Settings as SettingsIcon, 
  Image as ImageIcon,
  ChevronRight,
  LogOut,
  Globe
} from 'lucide-react';
import TranslationView from './components/TranslationView';
import VocabularyView from './components/VocabularyView';
import ImageEditorView from './components/ImageEditorView';
import SettingsView from './components/SettingsView';
import { ViewState, WordDetail, TranslationEngine, Language, i18n, TranslationResult } from './types';

const App: React.FC = () => {
  const [activeView, setActiveView] = useState<ViewState>('translate');
  const [vocabulary, setVocabulary] = useState<WordDetail[]>([]);
  const [engine, setEngine] = useState<TranslationEngine>('gemini');
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('lingo_lang');
    return (saved as Language) || 'en';
  });

  const [transInput, setTransInput] = useState('');
  const [transResult, setTransResult] = useState<TranslationResult | null>(null);
  const [transSelectedWord, setTransSelectedWord] = useState<WordDetail | null>(null);

  const t = i18n[lang];

  useEffect(() => {
    const saved = localStorage.getItem('lingo_vocab');
    if (saved) {
      try {
        setVocabulary(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse local vocabulary", e);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('lingo_vocab', JSON.stringify(vocabulary));
  }, [vocabulary]);

  useEffect(() => {
    localStorage.setItem('lingo_lang', lang);
  }, [lang]);

  const addToVocabulary = (word: WordDetail) => {
    if (!vocabulary.find(v => v.word.toLowerCase() === word.word.toLowerCase())) {
      setVocabulary(prev => [...prev, { ...word, savedAt: Date.now() }]);
    }
  };

  const removeFromVocabulary = (wordStr: string) => {
    setVocabulary(prev => prev.filter(v => v.word !== wordStr));
  };

  const updateProficiency = (wordStr: string, level: number) => {
    setVocabulary(prev => prev.map(v => v.word === wordStr ? { ...v, proficiency: level } : v));
  };

  const renderView = () => {
    switch (activeView) {
      case 'translate':
        return (
          <TranslationView 
            engine={engine} lang={lang} 
            onSaveWord={addToVocabulary}
            inputText={transInput} setInputText={setTransInput}
            result={transResult} setResult={setTransResult}
            selectedWord={transSelectedWord} setSelectedWord={setTransSelectedWord}
          />
        );
      case 'vocabulary':
        return <VocabularyView vocabulary={vocabulary} lang={lang} onRemoveWord={removeFromVocabulary} onUpdateProficiency={updateProficiency} />;
      case 'image-editor':
        return <ImageEditorView lang={lang} />;
      case 'settings':
        return <SettingsView engine={engine} setEngine={setEngine} lang={lang} setLang={setLang} />;
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col sm:flex-row h-screen w-screen overflow-hidden text-slate-200 bg-[#0f172a]">
      <nav className="hidden sm:flex w-20 md:w-64 glass-panel border-r flex-col items-center py-8">
        <div className="mb-10 flex items-center gap-3 px-4">
          <div className="w-10 h-10 gemini-gradient rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Languages className="text-white" size={24} />
          </div>
          <h1 className="hidden md:block font-bold text-xl tracking-tight text-white">LingoEngineer</h1>
        </div>
        <div className="flex-1 w-full space-y-2 px-3">
          <NavItem icon={<Languages size={22} />} label={t.translate} active={activeView === 'translate'} onClick={() => setActiveView('translate')} />
          <NavItem icon={<BookMarked size={22} />} label={t.vocabulary} active={activeView === 'vocabulary'} onClick={() => setActiveView('vocabulary')} />
          <NavItem icon={<ImageIcon size={22} />} label={t.imageEdit} active={activeView === 'image-editor'} onClick={() => setActiveView('image-editor')} />
          <NavItem icon={<SettingsIcon size={22} />} label={t.settings} active={activeView === 'settings'} onClick={() => setActiveView('settings')} />
        </div>
        <div className="mt-auto pt-8 border-t border-slate-700/50 w-full px-3">
          <button onClick={() => setLang(l => l === 'en' ? 'zh' : 'en')} className="flex items-center justify-center md:justify-start gap-3 w-full p-3 mb-2 text-indigo-400 hover:bg-indigo-500/10 transition-colors rounded-lg group">
            <Globe size={20} />
            <span className="hidden md:block font-medium">{lang === 'en' ? 'English' : '中文'}</span>
          </button>
          <button className="flex items-center justify-center md:justify-start gap-3 w-full p-3 text-slate-400 hover:text-white hover:bg-red-500/10 transition-colors rounded-lg group">
            <LogOut size={22} />
            <span className="hidden md:block font-medium">{t.logout}</span>
          </button>
        </div>
      </nav>
      <main className="flex-1 overflow-y-auto relative pb-20 sm:pb-0">
        <div className="max-w-6xl mx-auto p-4 md:p-8">{renderView()}</div>
      </main>
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 h-16 glass-panel border-t flex items-center justify-around px-4 z-50">
        <BottomNavItem icon={<Languages size={22} />} active={activeView === 'translate'} onClick={() => setActiveView('translate')} />
        <BottomNavItem icon={<BookMarked size={22} />} active={activeView === 'vocabulary'} onClick={() => setActiveView('vocabulary')} />
        <BottomNavItem icon={<ImageIcon size={22} />} active={activeView === 'image-editor'} onClick={() => setActiveView('image-editor')} />
        <BottomNavItem icon={<SettingsIcon size={22} />} active={activeView === 'settings'} onClick={() => setActiveView('settings')} />
      </nav>
    </div>
  );
};

const NavItem: React.FC<{ icon: React.ReactNode, label: string, active: boolean, onClick: () => void }> = ({ icon, label, active, onClick }) => (
  <button onClick={onClick} className={`w-full flex items-center justify-center md:justify-start gap-4 p-4 rounded-xl transition-all duration-200 group ${active ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 shadow-lg shadow-indigo-500/5' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'}`}>
    <span className={`${active ? 'scale-110' : 'group-hover:scale-110'} transition-transform`}>{icon}</span>
    <span className="hidden md:block font-medium">{label}</span>
    {active && <ChevronRight className="ml-auto hidden md:block" size={16} />}
  </button>
);

const BottomNavItem: React.FC<{ icon: React.ReactNode, active: boolean, onClick: () => void }> = ({ icon, active, onClick }) => (
  <button onClick={onClick} className={`p-3 rounded-xl transition-all ${active ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' : 'text-slate-400'}`}>
    {icon}
  </button>
);

export default App;
