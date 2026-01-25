
import React, { useState, useRef } from 'react';
import { Upload, Sparkles, Wand2, RefreshCw, Download, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { editImageWithPrompt } from '../services/geminiService';
import { Language, i18n } from '../types';

interface Props {
  lang: Language;
}

const ImageEditorView: React.FC<Props> = ({ lang }) => {
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [editedImage, setEditedImage] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [mimeType, setMimeType] = useState('image/png');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const t = i18n[lang];

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setMimeType(file.type);
      const reader = new FileReader();
      reader.onloadend = () => {
        setOriginalImage(reader.result as string);
        setEditedImage(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEdit = async () => {
    if (!originalImage || !prompt) return;
    setLoading(true);
    try {
      const base64 = originalImage.split(',')[1];
      const result = await editImageWithPrompt(base64, prompt, mimeType);
      setEditedImage(result);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 md:space-y-8 animate-in slide-in-from-right-4 duration-500 pb-10">
      <header>
        <h2 className="text-2xl md:text-3xl font-bold text-white mb-2 flex items-center gap-3">
          <Wand2 className="text-indigo-400" /> {t.techVisual}
        </h2>
        <p className="text-sm md:text-base text-slate-400">{t.techVisualSub}</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="glass-panel p-5 md:p-6 rounded-2xl">
            <h3 className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">{t.config}</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">{t.promptLabel}</label>
                <textarea 
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={t.promptPlaceholder}
                  className="w-full h-24 md:h-32 bg-slate-800 border border-slate-700 rounded-xl p-3 md:p-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all resize-none"
                />
              </div>

              {!originalImage ? (
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex flex-col items-center justify-center p-6 md:p-8 border-2 border-dashed border-slate-700 rounded-2xl hover:border-indigo-500 hover:bg-indigo-500/5 transition-all text-slate-500 hover:text-indigo-400 group"
                >
                  <Upload size={32} className="mb-2 group-hover:scale-110 transition-transform" />
                  <span className="font-bold text-sm md:text-base">{t.uploadBase}</span>
                </button>
              ) : (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <button onClick={() => fileInputRef.current?.click()} className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl font-bold text-xs transition-all">
                      {t.changeImage}
                    </button>
                    <button onClick={() => { setOriginalImage(null); setEditedImage(null); setPrompt(''); }} className="px-3 py-2 bg-slate-800 hover:bg-red-500/10 border border-slate-700 hover:border-red-500/30 rounded-xl transition-all">
                      <RefreshCw size={16} />
                    </button>
                  </div>
                  <button 
                    onClick={handleEdit}
                    disabled={loading || !prompt}
                    className="w-full py-3 md:py-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-bold rounded-xl flex items-center justify-center gap-3 transition-all shadow-xl"
                  >
                    {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><Sparkles size={18} /><span>{t.genTrans}</span></>}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel p-4 rounded-3xl min-h-[400px] flex flex-col relative overflow-hidden">
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center">
              {!originalImage ? (
                <div className="text-slate-600 flex flex-col items-center">
                  <ImageIcon size={48} className="mb-4 opacity-10" />
                  <p className="text-sm">{t.clickGen}</p>
                </div>
              ) : (
                <div className="w-full h-full grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col h-full">
                    <div className="text-[10px] font-bold text-slate-500 uppercase mb-2 tracking-widest text-center">Original</div>
                    <div className="flex-1 bg-black/40 rounded-2xl overflow-hidden border border-white/5 flex items-center justify-center p-2 min-h-[200px]">
                      <img src={originalImage} className="max-w-full max-h-full object-contain rounded-lg" alt="Original" />
                    </div>
                  </div>
                  <div className="flex flex-col h-full">
                    <div className="text-[10px] font-bold text-indigo-500 uppercase mb-2 tracking-widest text-center">Transformed</div>
                    <div className="flex-1 bg-black/40 rounded-2xl overflow-hidden border border-indigo-500/30 flex items-center justify-center p-2 min-h-[200px]">
                      {loading ? (
                        <div className="flex flex-col items-center gap-4">
                          <div className="w-10 h-10 border-4 border-indigo-600/20 border-t-indigo-600 rounded-full animate-spin" />
                          <p className="text-xs text-slate-400 font-medium animate-pulse">{t.rendering}</p>
                        </div>
                      ) : editedImage ? (
                        <img src={editedImage} className="max-w-full max-h-full object-contain rounded-lg" alt="Edited" />
                      ) : (
                        <div className="text-slate-700 flex flex-col items-center italic text-xs">
                          <Wand2 size={20} className="mb-2 opacity-20" />
                          {t.clickGen}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {editedImage && !loading && (
              <div className="relative z-10 mt-4 flex justify-center sm:justify-end">
                <a href={editedImage} download="technical-image.png" className="w-full sm:w-auto px-6 py-2.5 bg-slate-100 hover:bg-white text-slate-900 rounded-xl font-bold flex items-center justify-center gap-2 transition-all">
                  <Download size={18} />
                  {t.download}
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" className="hidden" />
    </div>
  );
};

export default ImageEditorView;
