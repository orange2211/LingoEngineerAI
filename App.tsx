
import React, { useState, useEffect } from 'react';
import { 
  Languages, 
  BookMarked, 
  Settings as SettingsIcon, 
  Image as ImageIcon,
  ChevronRight,
  LogOut,
  Globe,
  AlertTriangle,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import TranslationView from './components/TranslationView';
import VocabularyView from './components/VocabularyView';
import ImageEditorView from './components/ImageEditorView';
import SettingsView from './components/SettingsView';
import { ViewState, WordDetail, TranslationEngine, Language, i18n, TranslationResult } from './types';

const App: React.FC = () => {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('lingo_logged_in') === 'true';
  });
  const [activeView, setActiveView] = useState<ViewState>('translate');
  const [vocabulary, setVocabulary] = useState<WordDetail[]>([]);
  const [engine, setEngine] = useState<TranslationEngine>(() => {
    const saved = localStorage.getItem('lingo_engine');
    return (saved as TranslationEngine) || 'gemini';
  });
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('lingo_lang');
    return (saved as Language) || 'en';
  });

  const [transInput, setTransInput] = useState('');
  const [transResult, setTransResult] = useState<TranslationResult | null>(null);
  const [transSelectedWord, setTransSelectedWord] = useState<WordDetail | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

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

  useEffect(() => {
    localStorage.setItem('lingo_engine', engine);
  }, [engine]);

  useEffect(() => {
    localStorage.setItem('lingo_logged_in', isLoggedIn.toString());
  }, [isLoggedIn]);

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

  const handleLogout = () => {
    localStorage.clear();
    setVocabulary([]);
    setTransInput('');
    setTransResult(null);
    setTransSelectedWord(null);
    setLang('en');
    setEngine('gemini');
    setIsLoggedIn(false);
    setActiveView('translate');
    setShowLogoutConfirm(false);
  };

  const handleLogin = () => {
    setIsLoggedIn(true);
  };

  if (!isLoggedIn) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#020617] overflow-hidden relative">
        <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-20">
          <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-600/30 blur-[120px] animate-pulse" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-purple-600/30 blur-[120px] animate-pulse" style={{ animationDelay: '1s' }} />
        </div>

        <div className="glass-panel w-full max-w-lg p-8 md:p-12 rounded-[40px] border-white/5 shadow-2xl relative z-10 flex flex-col items-center text-center scale-in-center animate-in zoom-in-95 duration-500">
          <div className="w-20 h-20 gemini-gradient rounded-3xl flex items-center justify-center shadow-2xl shadow-indigo-500/40 mb-10 transform -rotate-6">
            <Languages className="text-white" size={40} />
          </div>
          
          <h1 className="text-3xl md:text-5xl font-black text-white mb-4 tracking-tight">
            LingoEngineer <span className="text-indigo-500">AI</span>
          </h1>
          <p className="text-slate-400 text-lg mb-10 leading-relaxed max-w-sm">
            {t.loginSub}
          </p>

          <button 
            onClick={handleLogin}
            className="group w-full py-4 bg-white hover:bg-indigo-50 text-slate-900 rounded-2xl font-black text-xl flex items-center justify-center gap-3 transition-all shadow-xl shadow-white/5 active:scale-95"
          >
            <span>{t.enterWorkspace}</span>
            <ArrowRight className="group-hover:translate-x-1 transition-transform" />
          </button>

          <div className="mt-10 flex items-center gap-2 text-emerald-500/80 font-bold text-xs uppercase tracking-widest">
            <ShieldCheck size={16} />
            {t.secureConnection}
          </div>

          <button 
            onClick={() => setLang(l => l === 'en' ? 'zh' : 'en')}
            className="mt-8 text-slate-500 hover:text-indigo-400 transition-colors text-sm font-medium border-b border-transparent hover:border-indigo-400 pb-0.5"
          >
            {lang === 'en' ? 'Switch to 中文' : '切换至 English'}
          </button>
        </div>
      </div>
    );
  }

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
      {/* Sidebar */}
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
          <button onClick={() => setShowLogoutConfirm(true)} className="flex items-center justify-center md:justify-start gap-3 w-full p-3 text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors rounded-lg group">
            <LogOut size={22} />
            <span className="hidden md:block font-medium">{t.logout}</span>
          </button>
        </div>
      </nav>

      <main className="flex-1 overflow-y-auto relative pb-20 sm:pb-0">
        <div className="max-w-6xl mx-auto p-4 md:p-8">{renderView()}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 h-16 glass-panel border-t flex items-center justify-around px-4 z-50">
        <BottomNavItem icon={<Languages size={22} />} active={activeView === 'translate'} onClick={() => setActiveView('translate')} />
        <BottomNavItem icon={<BookMarked size={22} />} active={activeView === 'vocabulary'} onClick={() => setActiveView('vocabulary')} />
        <BottomNavItem icon={<ImageIcon size={22} />} active={activeView === 'image-editor'} onClick={() => setActiveView('image-editor')} />
        <BottomNavItem icon={<SettingsIcon size={22} />} active={activeView === 'settings'} onClick={() => setActiveView('settings')} />
        <button onClick={() => setShowLogoutConfirm(true)} className="p-3 rounded-xl text-slate-400">
          <LogOut size={22} />
        </button>
      </nav>

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="glass-panel w-full max-w-sm rounded-3xl p-6 md:p-8 border-red-500/20 shadow-2xl shadow-red-500/10 scale-in-center animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 flex items-center justify-center mb-6">
              <AlertTriangle className="text-red-500" size={28} />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">{t.logoutConfirmTitle}</h3>
            <p className="text-sm text-slate-400 mb-8 leading-relaxed">
              {t.logoutConfirmSub}
            </p>
            <div className="flex gap-3">
              <button 
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 px-4 py-3 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition-colors"
              >
                {t.cancel}
              </button>
              <button 
                onClick={handleLogout}
                className="flex-1 px-4 py-3 rounded-xl bg-red-600 text-white font-bold hover:bg-red-500 transition-all shadow-lg shadow-red-600/20"
              >
                {t.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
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
