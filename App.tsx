import React, { useState, useEffect, useRef } from 'react';
import { 
  Menu, Settings, History, Star, Languages, User, Info, 
  Mic, Camera as CameraIcon, Volume2, Copy, Share2, Sparkles, X, 
  RotateCcw, BookOpen, Check, MoreVertical, FileText, Wrench,
  ChevronRight, ChevronLeft, Globe, VolumeX, Database, Shield, Zap, ArrowRightLeft, ChevronDown, GripHorizontal,
  Shuffle, Split, Minimize2, AlertTriangle, CheckCircle, AlertCircle, StopCircle, Loader2, Search,
  Download, Wifi, WifiOff, Trash2, CloudOff, HardDrive, Quote, ArrowRight, XCircle, Play, Pause, Repeat, FastForward, Rewind,
  Trophy, Flame, Target, Clipboard as ClipboardIcon
} from 'lucide-react';

// --- CAPACITOR PLUGINS ---
import { VoiceRecorder } from "capacitor-voice-recorder";
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { Clipboard } from '@capacitor/clipboard';
import { Camera, CameraResultType } from '@capacitor/camera';
import { StatusBar, Style } from '@capacitor/status-bar';
import { App as CapacitorApp } from '@capacitor/app';

import { translateText } from './services/geminiService';
import { transcribeAudioFallback } from './services/speechService';
import * as OfflineService from './services/offlineService';
import { TranslationResult, HistoryItem, ViewMode, AppSettings, DownloadStatus, WordAnalysis, PracticeItem } from './types';
import { LANGUAGES, MOCK_HISTORY } from './constants';

// --- Utility Components ---

const GlassCard: React.FC<{ children?: React.ReactNode, className?: string, onClick?: () => void }> = ({ children, className = '', onClick }) => (
  <div onClick={onClick} className={`glass-panel w-full max-w-full bg-white/70 dark:bg-gray-800/60 border border-white/40 dark:border-white/10 shadow-lg rounded-2xl ${className}`}>
    {children}
  </div>
);

const Button = ({ children, onClick, variant = 'primary', className = '', icon: Icon, disabled }: any) => {
  const baseStyle = "flex items-center justify-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 font-medium active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed max-w-full";
  const variants = {
    primary: "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/30 shadow-lg",
    secondary: "bg-white/50 dark:bg-gray-700/50 hover:bg-white/80 dark:hover:bg-gray-600/50 text-gray-700 dark:text-gray-200 border border-white/20",
    ghost: "hover:bg-black/5 dark:hover:bg-white/5 text-gray-600 dark:text-gray-300",
    icon: "p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 text-gray-600 dark:text-gray-300",
    danger: "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40"
  };
  
  const handleHaptic = async () => {
    if(!disabled) await Haptics.impact({ style: ImpactStyle.Light });
    if(onClick) onClick();
  };

  return (
    <button onClick={handleHaptic} disabled={disabled} className={`${baseStyle} ${variants[variant as keyof typeof variants]} ${className}`}>
      {Icon && <Icon size={18} />}
      {children}
    </button>
  );
};

const SectionHeader = ({ title, icon: Icon, colorClass = "text-blue-600 dark:text-blue-400" }: { title: string, icon: any, colorClass?: string }) => (
  <div className={`flex items-center gap-2 mb-4 ${colorClass} mt-2 first:mt-0`}>
    <Icon size={18} />
    <h3 className="font-semibold uppercase tracking-wider text-sm">{title}</h3>
  </div>
);

const SettingRow = ({ label, children, description }: { label: string, children?: React.ReactNode, description?: string }) => (
  <div className="flex items-center justify-between py-3 border-b border-gray-100 dark:border-gray-700/50 last:border-0 w-full">
    <div className="flex flex-col pr-2">
       <span className="text-gray-700 dark:text-gray-200 font-medium text-sm sm:text-base">{label}</span>
       {description && <span className="text-xs text-gray-400 mt-0.5">{description}</span>}
    </div>
    <div className="flex items-center gap-2 flex-shrink-0">{children}</div>
  </div>
);

const Toggle = ({ checked, onChange }: { checked: boolean, onChange: () => void }) => {
  const handleToggle = async () => {
    await Haptics.impact({ style: ImpactStyle.Medium });
    onChange();
  };
  return (
    <button 
      onClick={handleToggle}
      className={`w-12 h-6 rounded-full transition-colors relative flex-shrink-0 ${checked ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600'}`}
    >
      <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform shadow-sm ${checked ? 'left-7' : 'left-1'}`} />
    </button>
  );
};

// --- Modern Language Selector ---
const LanguageSelector = ({ selected, onChange, includeAuto, label, align = 'left', className = '' }: { selected: string, onChange: (val: string) => void, includeAuto?: boolean, label?: string, align?: 'left' | 'right', className?: string }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  const selectedLang = LANGUAGES.find(l => l.code === selected) || LANGUAGES[0];
  
  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const toggleOpen = async () => {
    await Haptics.impact({ style: ImpactStyle.Light });
    setIsOpen(!isOpen);
  };

  const handleSelect = async (code: string) => {
    await Haptics.impact({ style: ImpactStyle.Medium });
    onChange(code);
    setIsOpen(false);
    setSearchQuery('');
  };

  const filteredLanguages = LANGUAGES.filter(l => 
    (includeAuto || l.code !== 'auto') && 
    (l.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
     l.country?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className={`relative z-50 ${className}`} ref={dropdownRef}>
      {/* Trigger Button */}
      <button 
        onClick={toggleOpen}
        className="w-full flex items-center gap-2 sm:gap-3 px-2 py-2 hover:bg-black/5 dark:hover:bg-white/10 rounded-xl transition-all duration-200 min-w-0 text-left group"
      >
        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white dark:bg-gray-700 flex flex-shrink-0 items-center justify-center text-lg shadow-sm border border-gray-100 dark:border-gray-600 group-hover:scale-110 transition-transform">
           {selectedLang.flag}
        </div>
        <div className="flex-1 flex flex-col leading-tight overflow-hidden min-w-0">
           {label && <span className="text-[9px] sm:text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-0.5">{label}</span>}
           <span className="text-sm font-bold text-gray-800 dark:text-gray-100 truncate block">{selectedLang.name}</span>
        </div>
        <ChevronDown size={14} className={`text-gray-400 flex-shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180 text-blue-600' : ''}`} />
      </button>

      {/* Dropdown Menu - Responsive Width */}
      <div className={`absolute top-full mt-2 w-[85vw] sm:w-[280px] max-w-[300px] bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 z-[100] overflow-hidden transition-all duration-300 ${align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left'} ${isOpen ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-2 pointer-events-none'}`}>
        
        {/* Search Header */}
        <div className="p-3 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-900/80 backdrop-blur-sm">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input 
              type="text" 
              placeholder="Search language..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 text-gray-700 dark:text-gray-200 placeholder-gray-400"
              autoFocus={isOpen}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>

        {/* List */}
        <div className="max-h-[320px] overflow-y-auto p-2 custom-scrollbar">
          {filteredLanguages.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-400 flex flex-col items-center gap-2">
               <Search size={24} className="opacity-20" />
               <p>No language found</p>
            </div>
          ) : (
            filteredLanguages.map(lang => (
              <button
                key={lang.code}
                onClick={() => handleSelect(lang.code)}
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-all mb-1 last:mb-0 ${selected === lang.code ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-medium' : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'}`}
              >
                <span className="text-2xl flex-shrink-0">{lang.flag}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate">{lang.name}</p>
                  {lang.country && lang.code !== 'auto' && <p className="text-[10px] opacity-60 font-normal truncate">{lang.country}</p>}
                </div>
                {selected === lang.code && <Check size={18} className="text-blue-500 flex-shrink-0" />}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};


// --- Grammar Check Component ---
const GrammarCheckCard = ({ grammar, onApplyFixes }: any) => {
  if (!grammar) return null;

  return (
    <GlassCard className={`p-4 sm:p-5 ${grammar.has_errors ? 'border-l-4 border-l-red-500 bg-red-50/50 dark:bg-red-900/10' : 'border-l-4 border-l-green-500 bg-green-50/50 dark:bg-green-900/10'}`}>
      <div className={`flex items-center gap-2 mb-3 ${grammar.has_errors ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'} font-bold`}>
        {grammar.has_errors ? <AlertTriangle size={20} /> : <CheckCircle size={20} />}
        <h3>Grammar Check</h3>
      </div>
      
      {!grammar.has_errors && (
         <p className="text-sm text-gray-600 dark:text-gray-300">No grammar errors found. Great job!</p>
      )}

      {grammar.has_errors && (
        <div className="space-y-3">
          {grammar.errors.map((err: any, idx: number) => (
            <div key={idx} className="bg-white/50 dark:bg-black/20 p-3 rounded-lg overflow-hidden">
               <div className="flex justify-between items-start gap-2">
                  <span className="font-semibold text-sm text-red-500 capitalize flex-shrink-0">{err.severity}</span>
                  <span className="text-xs text-gray-400 truncate">{err.rule_name}</span>
               </div>
               <p className="text-sm mt-1 text-gray-700 dark:text-gray-300 break-words">
                 <span className="line-through opacity-60 mr-2">{err.original}</span> 
                 <span className="text-green-600 font-medium">{err.corrected}</span>
               </p>
               <p className="text-xs text-gray-500 mt-1 break-words">{err.explanation}</p>
            </div>
          ))}
        </div>
      )}
      {grammar.has_errors && grammar.corrected_text && (
         <Button onClick={() => onApplyFixes(grammar.corrected_text)} className="w-full mt-4" variant="secondary">
            Apply All Fixes
         </Button>
      )}
    </GlassCard>
  );
};


// --- PRONUNCIATION VIEW COMPONENT ---
const PronunciationView = ({ result, setView }: { result: TranslationResult, setView: (v: ViewMode) => void }) => {
  const targetText = result.translations.primary;
  const extended = result.pronunciation?.extended;
  const phonetic = extended?.phonetic_spelling || result.pronunciation?.phonetic || "Not available";
  const ipa = extended?.ipa || result.pronunciation?.ipa || "Not available";
  const syllables = extended?.syllables || [];
  const stressIndices = extended?.stress_indices || [];

  const handleSpeak = async (text: string, rate: number = 1.0) => {
    await TextToSpeech.speak({
      text: text,
      lang: result.target_language || 'en-US',
      rate: rate,
      pitch: 1.0,
      volume: 1.0,
      category: 'ambient',
    });
  };

  const handleRecord = () => {
    alert("Voice practice mode coming soon to native app!");
  };

  const addToPractice = async () => {
     const item: PracticeItem = {
       id: Date.now().toString(),
       word: result.translations.primary,
       phonetic: phonetic,
       translation: result.word_analysis?.[0]?.source_word || "Unknown",
       langCode: result.target_language,
       masteryScore: 0,
       lastPracticed: Date.now()
     };
     await OfflineService.addToPracticeList(item);
     await Haptics.notification({ type: NotificationType.Success });
     alert("Added to Practice List!");
  };

  return (
    <div className="w-full max-w-3xl mx-auto animate-fade-in pb-10">
       <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" onClick={() => setView('home')} className="p-0 hover:bg-transparent"><ChevronLeft size={24} /></Button>
          <h2 className="text-2xl sm:text-3xl font-bold">Pronunciation</h2>
       </div>

       {/* Main Card */}
       <GlassCard className="p-4 sm:p-8 mb-6 text-center">
          <h1 className="text-2xl sm:text-4xl font-bold mb-4 text-gray-900 dark:text-white break-words">{targetText}</h1>
          
          <div className="flex justify-center gap-2 sm:gap-4 mb-6">
             <Button variant="secondary" onClick={() => handleSpeak(targetText, 0.7)} className="text-xs px-2 sm:px-4"><Rewind size={14}/> Slow</Button>
             <Button onClick={() => handleSpeak(targetText, 1.0)} className="px-4 sm:px-6 py-3"><Play size={20}/> Play</Button>
             <Button variant="secondary" onClick={() => handleSpeak(targetText, 1.2)} className="text-xs px-2 sm:px-4"><FastForward size={14}/> Fast</Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 text-left">
             <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl border border-blue-100 dark:border-blue-800/30">
                <SectionHeader title="Phonetic" icon={FileText} />
                <p className="text-lg font-mono text-blue-700 dark:text-blue-300 break-words">{phonetic}</p>
             </div>
             <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-xl border border-purple-100 dark:border-purple-800/30">
                <SectionHeader title="IPA" icon={Globe} colorClass="text-purple-600" />
                <p className="text-lg font-serif text-purple-700 dark:text-purple-300 break-words">{ipa}</p>
             </div>
          </div>
       </GlassCard>

       {/* Syllables */}
       {syllables.length > 0 && (
          <GlassCard className="p-4 sm:p-6 mb-6">
             <SectionHeader title="Syllable Breakdown" icon={Target} />
             <div className="flex flex-wrap gap-2 justify-center py-4">
                {syllables.map((syl, idx) => (
                   <button 
                     key={idx}
                     onClick={() => handleSpeak(syl)}
                     className={`px-3 py-2 sm:px-4 rounded-xl text-base sm:text-lg font-medium transition-all active:scale-95 ${stressIndices.includes(idx) ? 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 border-2 border-red-200 dark:border-red-800' : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200'}`}
                   >
                      {syl}
                   </button>
                ))}
             </div>
             <p className="text-center text-xs text-gray-400 mt-2">Tap syllables to listen. <span className="text-red-500 font-bold">Red</span> indicates stress.</p>
          </GlassCard>
       )}

       {/* Practice */}
       <GlassCard className="p-4 sm:p-6">
          <SectionHeader title="Practice" icon={Mic} colorClass="text-green-600" />
          <div className="text-center">
             <button 
                onClick={handleRecord}
                className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center mx-auto mb-4 transition-all bg-green-500 hover:bg-green-600 shadow-green-500/30 shadow-lg`}
             >
                <Mic size={32} className="text-white" />
             </button>
             <p className="text-sm text-gray-500 mb-4">Tap to record & compare</p>
             
             <div className="flex flex-col sm:flex-row justify-center gap-3 border-t border-gray-100 dark:border-gray-700 pt-4 mt-4">
                <Button variant="secondary" onClick={addToPractice} className="w-full sm:w-auto">+ Add to Practice</Button>
                <Button variant="ghost" onClick={() => setView('home')} className="w-full sm:w-auto">Try Another Word</Button>
             </div>
          </div>
       </GlassCard>
    </div>
  );
};

// --- Draggable Floating Bar ---
const DraggableFloatingBar = ({ 
  onHome, 
  onVoice, 
  onCamera, 
  onFile,
  onHistory,
  isListening
}: { 
  onHome: () => void, 
  onVoice: () => void, 
  onCamera: () => void, 
  onFile: () => void,
  onHistory: () => void,
  isListening: boolean
}) => {
  // Initialize as null to use CSS positioning by default (bottom-center)
  const [position, setPosition] = useState<{x: number, y: number} | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMove = (clientX: number, clientY: number) => {
      if (!isDragging) return;
      
      let newX = clientX - dragOffset.current.x;
      let newY = clientY - dragOffset.current.y;
      
      const width = barRef.current?.offsetWidth || 300;
      const height = barRef.current?.offsetHeight || 60;
      const maxX = window.innerWidth - width;
      const maxY = window.innerHeight - height;
      
      newX = Math.max(0, Math.min(newX, maxX));
      newY = Math.max(0, Math.min(newY, maxY));

      setPosition({ x: newX, y: newY });
    };

    const onMouseMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (isDragging) {
        e.preventDefault(); 
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onEnd = () => setIsDragging(false);

    if (isDragging) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onEnd);
      window.addEventListener('touchmove', onTouchMove, { passive: false });
      window.addEventListener('touchend', onEnd);
    }

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [isDragging]);

  const startDrag = (clientX: number, clientY: number) => {
    if (!barRef.current) return;
    
    let currentX = position?.x;
    let currentY = position?.y;

    if (!position) {
      const rect = barRef.current.getBoundingClientRect();
      currentX = rect.left;
      currentY = rect.top;
      setPosition({ x: rect.left, y: rect.top });
    }

    setIsDragging(true);
    dragOffset.current = {
      x: clientX - (currentX || 0),
      y: clientY - (currentY || 0)
    };
  };

  const handleAction = async (action: () => void) => {
    await Haptics.impact({ style: ImpactStyle.Light });
    action();
  }

  return (
    <div 
      ref={barRef}
      style={position ? { left: `${position.x}px`, top: `${position.y}px` } : {}}
      className={`fixed z-[1000] touch-none select-none transition-shadow duration-300 ${
        position ? '' : 'bottom-8 left-1/2 -translate-x-1/2' 
      }`}
    >
      <div 
        className="
          group relative flex items-center gap-1 sm:gap-2 p-2 rounded-full cursor-move
          backdrop-blur-xl 
          bg-white/80 dark:bg-black/60 
          border border-white/60 dark:border-white/10
          shadow-2xl shadow-black/10 dark:shadow-black/50
          ring-1 ring-white/50 dark:ring-white/5
          max-w-[95vw] overflow-hidden
        "
        onMouseDown={(e) => startDrag(e.clientX, e.clientY)}
        onTouchStart={(e) => startDrag(e.touches[0].clientX, e.touches[0].clientY)}
      >
        <div className="px-1 sm:px-2 text-slate-400 dark:text-white/30 flex items-center justify-center cursor-grab active:cursor-grabbing">
           <GripHorizontal size={18} />
        </div>

        <button 
          onClick={(e) => { e.stopPropagation(); handleAction(onHome); }} 
          className="p-2 sm:p-3 rounded-full text-slate-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-all duration-300"
          title="Translate"
        >
           <Sparkles size={18} />
        </button>
        
        <button 
          onClick={(e) => { e.stopPropagation(); handleAction(onVoice); }} 
          className={`p-2 sm:p-3 rounded-full transition-all duration-300 mx-0.5 sm:mx-1 relative ${
            isListening 
              ? 'bg-red-500 text-white shadow-lg shadow-red-500/50 animate-pulse ring-2 ring-red-300' 
              : 'text-slate-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white hover:bg-blue-500/10'
          }`}
          title={isListening ? "Stop Recording" : "Voice Input"}
        >
           <Mic size={18} className={isListening ? 'animate-bounce' : ''} />
        </button>

        <button 
          onClick={(e) => { e.stopPropagation(); handleAction(onCamera); }} 
          className="p-2 sm:p-3 rounded-full text-slate-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-all duration-300"
          title="Camera Input"
        >
           <CameraIcon size={18} />
        </button>

        <button 
          onClick={(e) => { e.stopPropagation(); handleAction(onFile); }} 
          className="p-2 sm:p-3 rounded-full text-slate-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-all duration-300"
          title="File Input"
        >
           <FileText size={18} />
        </button>
        
        <div className="w-px h-5 sm:h-6 bg-gray-300 dark:bg-gray-700 mx-0.5 sm:mx-1"></div>

        <button 
          onClick={(e) => { e.stopPropagation(); handleAction(onHistory); }} 
          className="p-2 sm:p-3 rounded-full text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-all duration-300"
          title="History"
        >
           <RotateCcw size={18} />
        </button>
      </div>
    </div>
  );
};

// --- SIDEBAR COMPONENT ---
const Sidebar = ({ isSidebarOpen, setSidebarOpen, view, setView }: any) => {
  const menuItems = [
    { id: 'home', label: 'Translator', icon: ArrowRightLeft },
    { id: 'history', label: 'History', icon: History },
    { id: 'favorites', label: 'Favorites', icon: Star },
    { id: 'practice', label: 'Practice', icon: Trophy },
    { id: 'downloads', label: 'Offline Packs', icon: Download },
    { id: 'learning', label: 'Learning Hub', icon: BookOpen },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'about', label: 'About', icon: Info },
  ];

  return (
    <>
      {/* Backdrop */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      
      {/* Drawer */}
      <div className={`fixed top-0 left-0 bottom-0 w-[280px] max-w-[80vw] bg-white dark:bg-gray-900 z-50 shadow-2xl transition-transform duration-300 transform ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6 flex items-center justify-between border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600">TranslateAI</h2>
          <button onClick={() => setSidebarOpen(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full text-gray-500">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-4 space-y-2 overflow-y-auto h-[calc(100%-80px)]">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setView(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all ${view === item.id ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-medium' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
            >
              <item.icon size={20} />
              <span>{item.label}</span>
              {item.id === 'practice' && <span className="ml-auto text-[10px] bg-red-500 text-white px-2 py-0.5 rounded-full">New</span>}
            </button>
          ))}
        </div>
      </div>
    </>
  );
};

// --- SETTINGS VIEW ---
const SettingsView = ({ settings, setSettings, setView, setHistory }: any) => {
  const updateSetting = (key: string, value: any) => {
    setSettings((prev: any) => ({ ...prev, [key]: value }));
  };

  const handleClearHistory = async () => {
    const confirm = window.confirm("Are you sure you want to clear all history?");
    if (confirm) {
      setHistory([]);
      localStorage.removeItem('translationHistory');
      await Haptics.notification({ type: NotificationType.Success });
    }
  };

  return (
    <div className="max-w-2xl mx-auto animate-fade-in pb-10 w-full">
      <div className="flex items-center gap-3 mb-6">
         <Button variant="ghost" onClick={() => setView('home')} className="p-0 hover:bg-transparent"><ChevronLeft size={24} /></Button>
         <h2 className="text-3xl font-bold">Settings</h2>
      </div>

      <div className="space-y-6">
        <GlassCard className="p-0 overflow-hidden">
          <div className="p-4 bg-gray-50/50 dark:bg-white/5 border-b border-gray-100 dark:border-gray-800 font-bold text-gray-500 uppercase text-xs tracking-wider">
            General
          </div>
          <div className="p-4 space-y-1">
             <SettingRow label="Dark Mode" description="Use dark theme">
                <Toggle checked={settings.darkMode} onChange={() => updateSetting('darkMode', !settings.darkMode)} />
             </SettingRow>
             <SettingRow label="Animations" description="Enable UI animations">
                <Toggle checked={settings.animations} onChange={() => updateSetting('animations', !settings.animations)} />
             </SettingRow>
          </div>
        </GlassCard>

        <GlassCard className="p-0 overflow-hidden">
          <div className="p-4 bg-gray-50/50 dark:bg-white/5 border-b border-gray-100 dark:border-gray-800 font-bold text-gray-500 uppercase text-xs tracking-wider">
            Translation AI
          </div>
          <div className="p-4 space-y-1">
             <SettingRow label="Auto Detect Language" description="Automatically detect source language">
                <Toggle checked={settings.autoDetect} onChange={() => updateSetting('autoDetect', !settings.autoDetect)} />
             </SettingRow>
             <SettingRow label="Smart Suggestions" description="Show improvement suggestions">
                <Toggle checked={settings.smartSuggestions} onChange={() => updateSetting('smartSuggestions', !settings.smartSuggestions)} />
             </SettingRow>
             <SettingRow label="Grammar Check" description="Check for grammatical errors">
                <Toggle checked={settings.grammarCheck} onChange={() => updateSetting('grammarCheck', !settings.grammarCheck)} />
             </SettingRow>
             <SettingRow label="Show Pronunciation" description="Display IPA and phonetic guides">
                <Toggle checked={settings.showPronunciation} onChange={() => updateSetting('showPronunciation', !settings.showPronunciation)} />
             </SettingRow>
          </div>
        </GlassCard>

        <GlassCard className="p-0 overflow-hidden">
          <div className="p-4 bg-gray-50/50 dark:bg-white/5 border-b border-gray-100 dark:border-gray-800 font-bold text-gray-500 uppercase text-xs tracking-wider">
            Data
          </div>
          <div className="p-4">
             <button onClick={handleClearHistory} className="w-full flex items-center justify-between text-red-500 py-2">
                <span>Clear History</span>
                <Trash2 size={18} />
             </button>
          </div>
        </GlassCard>

        <div className="text-center text-xs text-gray-400 mt-8">
           Version 2.5.0 (Build 2024.10.25)
        </div>
      </div>
    </div>
  );
};

// --- DOWNLOAD LANGUAGES VIEW ---
const DownloadLanguagesView = ({ setView }: any) => {
  const [available, setAvailable] = useState<any[]>([]);
  const [downloaded, setDownloaded] = useState<string[]>([]);
  const [downloadStatus, setDownloadStatus] = useState<DownloadStatus>({});
  const [storage, setStorage] = useState({ usedMB: '0', percent: 0 });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const d = await OfflineService.getDownloadedLanguages();
    setDownloaded(d);
    setAvailable(LANGUAGES.filter(l => l.code !== 'auto'));
    const s = await OfflineService.getStorageUsage();
    setStorage(s);
  };

  const handleDownload = async (langCode: string) => {
    if (downloadStatus[langCode]?.isDownloading) return;
    
    setDownloadStatus(prev => ({ ...prev, [langCode]: { isDownloading: true, progress: 0 } }));
    
    try {
      await OfflineService.downloadLanguagePack(langCode, (progress) => {
         setDownloadStatus(prev => ({ ...prev, [langCode]: { isDownloading: true, progress } }));
      });
      await loadData();
      await Haptics.notification({ type: NotificationType.Success });
    } catch (e) {
      console.error(e);
      alert("Download failed");
    } finally {
      setDownloadStatus(prev => {
        const copy = { ...prev };
        delete copy[langCode];
        return copy;
      });
    }
  };

  const handleDelete = async (langCode: string) => {
    if (!confirm(`Delete ${langCode} pack?`)) return;
    await OfflineService.deleteLanguagePack(langCode);
    await loadData();
    await Haptics.impact({ style: ImpactStyle.Medium });
  };

  return (
    <div className="max-w-2xl mx-auto animate-fade-in pb-10 w-full">
      <div className="flex items-center gap-3 mb-6">
         <Button variant="ghost" onClick={() => setView('home')} className="p-0 hover:bg-transparent"><ChevronLeft size={24} /></Button>
         <h2 className="text-3xl font-bold">Offline Packs</h2>
      </div>

      <GlassCard className="p-4 sm:p-6 mb-6 bg-gradient-to-r from-blue-600 to-purple-600 text-white border-none">
        <div className="flex items-center gap-4 mb-4">
           <HardDrive size={32} className="opacity-80 flex-shrink-0" />
           <div className="min-w-0">
              <p className="text-lg font-bold truncate">Offline Storage</p>
              <p className="text-sm opacity-80">{storage.usedMB} MB used</p>
           </div>
        </div>
        <div className="w-full bg-black/20 rounded-full h-2 overflow-hidden">
           <div className="h-full bg-white/90 rounded-full transition-all duration-500" style={{ width: `${storage.percent}%` }}></div>
        </div>
      </GlassCard>

      <div className="space-y-3">
         {available.map(lang => {
           const isDownloaded = downloaded.includes(lang.code);
           const status = downloadStatus[lang.code];

           return (
             <GlassCard key={lang.code} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                   <div className="text-2xl flex-shrink-0">{lang.flag}</div>
                   <div className="min-w-0">
                      <p className="font-bold text-gray-800 dark:text-gray-100 truncate">{lang.name}</p>
                      <p className="text-xs text-gray-400">{lang.offlineSize || '15 MB'}</p>
                   </div>
                </div>

                {status?.isDownloading ? (
                   <div className="flex items-center gap-3 flex-shrink-0">
                      <div className="w-16 sm:w-24 bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
                         <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${status.progress}%` }}></div>
                      </div>
                      <span className="text-xs text-blue-500 font-bold">{Math.floor(status.progress)}%</span>
                   </div>
                ) : isDownloaded ? (
                   <button onClick={() => handleDelete(lang.code)} className="p-2 bg-gray-100 dark:bg-gray-800 text-gray-500 rounded-full hover:bg-red-50 hover:text-red-500 transition-colors flex-shrink-0">
                      <Trash2 size={18} />
                   </button>
                ) : (
                   <button onClick={() => handleDownload(lang.code)} className="p-2 bg-blue-50 dark:bg-blue-900/20 text-blue-600 rounded-full hover:bg-blue-100 transition-colors flex-shrink-0">
                      <Download size={18} />
                   </button>
                )}
             </GlassCard>
           );
         })}
      </div>
    </div>
  );
};

// --- PRACTICE MODE VIEW ---
const PracticeModeView = ({ setView }: any) => {
  const [items, setItems] = useState<PracticeItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  useEffect(() => {
    OfflineService.getPracticeList().then(setItems);
  }, []);

  const handleNext = () => {
    setIsFlipped(false);
    setTimeout(() => {
       setCurrentIndex((prev) => (prev + 1) % items.length);
    }, 200);
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center p-6 w-full">
         <div className="w-20 h-20 bg-blue-50 dark:bg-blue-900/20 rounded-full flex items-center justify-center mb-6">
            <Trophy size={40} className="text-blue-500" />
         </div>
         <h2 className="text-2xl font-bold mb-2">No Practice Items</h2>
         <p className="text-gray-500 mb-6 max-w-xs mx-auto">Translate words and add them to your practice list to study here.</p>
         <Button onClick={() => setView('home')}>Start Translating</Button>
      </div>
    );
  }

  const currentItem = items[currentIndex];

  return (
    <div className="max-w-xl mx-auto animate-fade-in pb-10 flex flex-col h-[calc(100vh-100px)] w-full">
      <div className="flex items-center gap-3 mb-6">
         <Button variant="ghost" onClick={() => setView('home')} className="p-0 hover:bg-transparent"><ChevronLeft size={24} /></Button>
         <h2 className="text-3xl font-bold">Flashcards</h2>
         <span className="ml-auto text-sm font-mono text-gray-400">{currentIndex + 1} / {items.length}</span>
      </div>

      <div className="flex-1 perspective-1000 relative w-full" onClick={() => setIsFlipped(!isFlipped)}>
         <div className={`w-full h-full relative transition-transform duration-500 transform-style-3d cursor-pointer ${isFlipped ? 'rotate-y-180' : ''}`}>
            
            {/* Front */}
            <GlassCard className="absolute inset-0 backface-hidden flex flex-col items-center justify-center p-4 sm:p-8 border-b-4 border-b-blue-500">
               <span className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Original</span>
               <h3 className="text-3xl sm:text-4xl font-bold text-center text-gray-800 dark:text-gray-100 mb-4 break-words max-w-full">{currentItem.word}</h3>
               <p className="text-blue-500 font-mono text-base sm:text-lg break-words max-w-full text-center">{currentItem.phonetic}</p>
               <div className="absolute bottom-6 text-gray-400 text-sm flex items-center gap-2">
                  <RotateCcw size={14} /> Tap to flip
               </div>
            </GlassCard>

            {/* Back */}
            <GlassCard className="absolute inset-0 backface-hidden rotate-y-180 flex flex-col items-center justify-center p-4 sm:p-8 border-b-4 border-b-green-500">
               <span className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Translation</span>
               <h3 className="text-3xl sm:text-4xl font-bold text-center text-green-600 dark:text-green-400 mb-4 break-words max-w-full">{currentItem.translation}</h3>
               <div className="flex gap-4 mt-8">
                  <button onClick={(e) => { e.stopPropagation(); handleNext(); }} className="px-6 py-2 bg-red-100 text-red-600 rounded-xl font-bold hover:bg-red-200">Hard</button>
                  <button onClick={(e) => { e.stopPropagation(); handleNext(); }} className="px-6 py-2 bg-green-100 text-green-600 rounded-xl font-bold hover:bg-green-200">Easy</button>
               </div>
            </GlassCard>
         </div>
      </div>

      <div className="mt-8 flex justify-center w-full">
         <Button onClick={handleNext} className="w-full max-w-xs">Next Card</Button>
      </div>
    </div>
  );
};

// --- ABOUT VIEW ---
const AboutView = ({ setView }: any) => {
   return (
    <div className="max-w-2xl mx-auto animate-fade-in pb-10 w-full">
      <div className="flex items-center gap-3 mb-6">
         <Button variant="ghost" onClick={() => setView('home')} className="p-0 hover:bg-transparent"><ChevronLeft size={24} /></Button>
         <h2 className="text-3xl font-bold">About</h2>
      </div>
      
      <GlassCard className="p-6 sm:p-8 text-center space-y-4">
         <div className="w-20 h-20 bg-gradient-to-tr from-blue-500 to-purple-500 rounded-3xl mx-auto shadow-xl flex items-center justify-center text-white text-3xl font-bold">
            T
         </div>
         <h1 className="text-2xl font-bold">TranslateAI</h1>
         <p className="text-gray-500">
            Advanced neural translation powered by Gemini 2.0 Flash & Groq.
            Designed for travelers, students, and professionals.
         </p>
         
         <div className="pt-6 border-t border-gray-100 dark:border-gray-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
            <div>
               <p className="text-xs text-gray-400 uppercase">Version</p>
               <p className="font-medium">2.5.0</p>
            </div>
            <div>
               <p className="text-xs text-gray-400 uppercase">Build</p>
               <p className="font-medium">Production</p>
            </div>
            <div>
               <p className="text-xs text-gray-400 uppercase">Developer</p>
               <p className="font-medium">Google GenAI Team</p>
            </div>
            <div>
               <p className="text-xs text-gray-400 uppercase">Contact</p>
               <p className="font-medium break-all">support@example.com</p>
            </div>
         </div>
      </GlassCard>
    </div>
   );
};

// --- LEARNING HUB VIEW ---
const LearningHubView = ({ setView }: any) => {
   return (
    <div className="max-w-2xl mx-auto animate-fade-in pb-10 w-full">
      <div className="flex items-center gap-3 mb-6">
         <Button variant="ghost" onClick={() => setView('home')} className="p-0 hover:bg-transparent"><ChevronLeft size={24} /></Button>
         <h2 className="text-3xl font-bold">Learning Hub</h2>
      </div>
      
      <div className="grid gap-4 w-full">
         <GlassCard className="p-5 flex items-start gap-4">
            <div className="p-3 bg-purple-100 dark:bg-purple-900/30 text-purple-600 rounded-xl flex-shrink-0">
               <Flame size={24} />
            </div>
            <div>
               <h3 className="font-bold text-lg mb-1">Daily Phrase</h3>
               <p className="text-gray-600 dark:text-gray-300 text-sm mb-3">Learn a new useful phrase every day in your target language.</p>
               <button className="text-blue-500 text-sm font-bold flex items-center gap-1">Start Lesson <ArrowRight size={14} /></button>
            </div>
         </GlassCard>

         <GlassCard className="p-5 flex items-start gap-4">
            <div className="p-3 bg-green-100 dark:bg-green-900/30 text-green-600 rounded-xl flex-shrink-0">
               <BookOpen size={24} />
            </div>
            <div>
               <h3 className="font-bold text-lg mb-1">Grammar Guides</h3>
               <p className="text-gray-600 dark:text-gray-300 text-sm mb-3">Master the basics of sentence structure and verb conjugation.</p>
               <button className="text-blue-500 text-sm font-bold flex items-center gap-1">Browse Guides <ArrowRight size={14} /></button>
            </div>
         </GlassCard>

         <GlassCard className="p-5 flex items-start gap-4">
            <div className="p-3 bg-orange-100 dark:bg-orange-900/30 text-orange-600 rounded-xl flex-shrink-0">
               <Target size={24} />
            </div>
            <div>
               <h3 className="font-bold text-lg mb-1">Quiz Mode</h3>
               <p className="text-gray-600 dark:text-gray-300 text-sm mb-3">Test your knowledge with quick translation quizzes.</p>
               <button className="text-blue-500 text-sm font-bold flex items-center gap-1">Start Quiz <ArrowRight size={14} /></button>
            </div>
         </GlassCard>
      </div>
    </div>
   );
};

// --- HomeView ---
const HomeView = ({
  inputText, setInputText, result, 
  targetLang, setTargetLang, sourceLang, setSourceLang,
  isLoading, handleTranslate, handleVoiceInput, handleImageUpload, fileInputRef,
  handleSpeak, toggleFavorite, settings, setView, isListening
}: any) => {

  const handleSwapLanguages = async () => {
    if (sourceLang === 'auto') return;
    await Haptics.impact({ style: ImpactStyle.Medium });
    const temp = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(temp);
  };

  const handlePaste = async () => {
    try {
        const { value } = await Clipboard.read();
        if (value) {
          setInputText((prev: string) => prev + value);
          await Haptics.notification({ type: NotificationType.Success });
        }
    } catch (err) {
        console.error('Failed to read clipboard: ', err);
    }
  };

  const handleCopy = async (text: string) => {
    await Clipboard.write({ string: text });
    await Haptics.notification({ type: NotificationType.Success });
  };

  const handleShare = async (text: string) => {
    await Share.share({
      title: 'Translation',
      text: text,
      dialogTitle: 'Share translation'
    });
  };

  const handleApplyFixes = (fixedText: string) => {
    setInputText(fixedText);
  };

  const hasSynonyms = result?.word_analysis?.some((w: WordAnalysis) => w.alternative_meanings?.length > 0);
  const hasAntonyms = result?.word_analysis?.some((w: WordAnalysis) => w.antonyms?.length > 0);

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      {/* Hidden Input for File/Image Upload */}
      <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleImageUpload} />

      {/* Language Selector Bar */}
      <div className="flex items-center justify-center z-20 relative w-full"> 
         <GlassCard className="p-1.5 flex items-center gap-1 sm:gap-2 rounded-full relative w-full sm:w-auto max-w-full sm:max-w-[500px] justify-between sm:justify-center overflow-visible">
           <LanguageSelector 
             selected={sourceLang} 
             onChange={setSourceLang} 
             includeAuto={true} 
             label="From"
             align="left"
             className="flex-1 min-w-0" 
           />
           
           <div className="w-px h-6 sm:h-8 bg-gray-200 dark:bg-gray-700/50 flex-shrink-0"></div>

           <button 
             onClick={handleSwapLanguages}
             disabled={sourceLang === 'auto'}
             className={`p-2 sm:p-2.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700/50 flex-shrink-0 transition-all active:rotate-180 duration-300 ${sourceLang === 'auto' ? 'opacity-30 cursor-not-allowed' : 'text-blue-600 dark:text-blue-400'}`}
           >
              <ArrowRightLeft size={16} className="sm:w-[18px] sm:h-[18px]" />
           </button>
           
           <div className="w-px h-6 sm:h-8 bg-gray-200 dark:bg-gray-700/50 flex-shrink-0"></div>

           <LanguageSelector 
             selected={targetLang} 
             onChange={setTargetLang} 
             includeAuto={false} 
             label="To"
             align="right"
             className="flex-1 min-w-0"
           />
         </GlassCard>
      </div>

      {/* Input Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
         <GlassCard className={`p-0 overflow-hidden flex flex-col h-full min-h-[250px] transition-shadow duration-300 ${isListening ? 'ring-2 ring-red-400 shadow-red-200 dark:shadow-none' : ''}`}>
           <div className="p-3 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center bg-gray-50/50 dark:bg-gray-800/50">
              <span className="text-xs font-semibold text-gray-500 uppercase px-2 truncate">
                {sourceLang === 'auto' ? 'Detected Language' : LANGUAGES.find(l => l.code === sourceLang)?.name}
              </span>
              <div className="flex items-center gap-1 flex-shrink-0">
                  {isListening && (
                     <span className="text-xs text-red-500 font-bold animate-pulse mr-2 flex items-center gap-1">
                        <span className="w-2 h-2 bg-red-500 rounded-full"></span> <span className="hidden sm:inline">Listening...</span>
                     </span>
                  )}
                  {inputText && (
                     <button 
                       onClick={() => handleSpeak(inputText)} 
                       className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg text-gray-500 transition-colors"
                       title="Listen to text"
                     >
                        <Volume2 size={16} />
                     </button>
                  )}
                  <button 
                    onClick={handlePaste} 
                    className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg text-gray-500 transition-colors"
                    title="Paste from clipboard"
                  >
                     <ClipboardIcon size={16} />
                  </button>
                  {inputText && (
                     <button 
                       onClick={() => setInputText('')} 
                       className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg text-gray-500 transition-colors"
                       title="Clear text"
                     >
                        <X size={16} />
                     </button>
                  )}
              </div>
           </div>
           <textarea
             value={inputText}
             onChange={(e) => setInputText(e.target.value)}
             placeholder="Enter text to translate..."
             className="w-full flex-1 p-4 sm:p-5 bg-transparent text-lg resize-none focus:outline-none placeholder-gray-400 dark:placeholder-gray-500 text-gray-800 dark:text-gray-100"
             spellCheck="false"
           />
           <div className="p-4 flex justify-between items-center">
              <span className="text-xs text-gray-400">{inputText.length} chars</span>
              <Button onClick={() => handleTranslate()} disabled={isLoading || !inputText.trim()} className={isLoading ? "opacity-70" : ""}>
                 {isLoading ? "Translating..." : "Translate"}
              </Button>
           </div>
         </GlassCard>

         {/* Result Card */}
         <GlassCard className={`p-0 overflow-hidden flex flex-col h-full min-h-[250px] transition-all duration-500 ${result ? 'opacity-100 translate-y-0' : 'opacity-50 translate-y-4'}`}>
            <div className="p-3 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center bg-blue-50/50 dark:bg-blue-900/10">
               <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase px-2 truncate">
                 {LANGUAGES?.find(l => l.code === targetLang)?.name || 'Target Language'}
               </span>
               <div className="flex gap-1 flex-shrink-0">
                  {result && result.translations?.primary && (
                     <>
                        <button 
                           onClick={() => setView('pronunciation')} 
                           className="p-1.5 hover:bg-white/50 dark:hover:bg-gray-700 rounded-md text-blue-500 dark:text-blue-400 animate-pulse" 
                           title="Pronunciation Guide"
                        >
                           <Volume2 size={18} />
                        </button>
                        <button onClick={() => handleCopy(result.translations.primary)} className="p-1.5 hover:bg-white/50 dark:hover:bg-gray-700 rounded-md text-gray-500"><Copy size={16} /></button>
                     </>
                  )}
               </div>
            </div>
            
            <div className="flex-1 p-4 sm:p-5 relative w-full">
               {!result && !isLoading && (
                  <div className="absolute inset-0 flex items-center justify-center text-gray-300 dark:text-gray-600 p-4 text-center">
                     <div>
                        <Sparkles size={48} className="mx-auto mb-2 opacity-20" />
                        <p>Translation will appear here</p>
                     </div>
                  </div>
               )}
               {isLoading && (
                  <div className="absolute inset-0 flex items-center justify-center">
                     <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  </div>
               )}
               {result && result.translations?.primary && (
                  <div className="animate-fade-in w-full">
                     <div className="flex flex-col gap-2 mb-2 w-full">
                        <p className="text-xl leading-relaxed text-gray-800 dark:text-gray-100 font-medium break-words w-full">{result.translations.primary}</p>
                        <button onClick={() => handleSpeak(result.translations.primary)} className="text-blue-500 hover:scale-110 transition-transform self-start"><Volume2 size={20} /></button>
                     </div>
                     {settings.showPronunciation && result.pronunciation && (
                        <div className="mt-4 pt-4 border-t border-dashed border-gray-200 dark:border-gray-700 w-full">
                           <p className="text-sm font-mono text-gray-500 break-all">{result.pronunciation.phonetic}</p>
                        </div>
                     )}
                     {result.cultural_notes?.includes('Offline') && (
                        <div className="mt-4 bg-yellow-50 dark:bg-yellow-900/20 p-3 rounded-xl border border-yellow-200 dark:border-yellow-800/30 flex items-start gap-3 w-full">
                           <AlertTriangle size={18} className="text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0" />
                           <div className="text-sm text-yellow-800 dark:text-yellow-200">
                              <p className="font-bold">Offline Translation</p>
                              <p>Results may be less accurate than online mode.</p>
                           </div>
                        </div>
                     )}
                  </div>
               )}
            </div>

            {/* Quick Actions Bar */}
            {result && result.translations?.primary && (
               <div className="p-2 border-t border-gray-100 dark:border-gray-800 grid grid-cols-4 gap-2 bg-gray-50/30 dark:bg-black/10">
                  <button onClick={() => setView('pronunciation')} className="flex flex-col items-center justify-center py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors group">
                     <Volume2 size={18} className="text-gray-500 group-hover:text-blue-600 mb-1" />
                     <span className="text-[10px] text-gray-400 font-medium">Pronounce</span>
                  </button>
                  <button onClick={() => handleCopy(result.translations.primary)} className="flex flex-col items-center justify-center py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors group">
                     <Copy size={18} className="text-gray-500 group-hover:text-blue-600 mb-1" />
                     <span className="text-[10px] text-gray-400 font-medium">Copy</span>
                  </button>
                  <button onClick={() => toggleFavorite(Date.now().toString())} className="flex flex-col items-center justify-center py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors group">
                     <Star size={18} className="text-gray-500 group-hover:text-yellow-500 mb-1" />
                     <span className="text-[10px] text-gray-400 font-medium">Save</span>
                  </button>
                  <button onClick={() => handleShare(result.translations.primary)} className="flex flex-col items-center justify-center py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors group">
                     <Share2 size={18} className="text-gray-500 group-hover:text-blue-600 mb-1" />
                     <span className="text-[10px] text-gray-400 font-medium">Share</span>
                  </button>
               </div>
            )}
         </GlassCard>
      </div>
      
      {/* --- ADVANCED FEATURES SECTION (OPTIMIZED FOR MOBILE) --- */}
      {result && (
        <div className="space-y-4 animate-fade-in-up pb-safe-bottom w-full">
           
           {/* 0. Grammar Check */}
           {result.grammar_check && (
             <GrammarCheckCard grammar={result.grammar_check} onApplyFixes={handleApplyFixes} />
           )}

           {/* 1. Pronunciation Summary */}
           {result.pronunciation && (
              <GlassCard className="p-4 sm:p-6">
                  <SectionHeader title="Pronunciation" icon={Volume2} />
                  <div className="flex flex-col gap-2 mb-4">
                       <div className="flex items-center justify-between">
                          <span className="text-lg sm:text-xl font-mono text-blue-600 dark:text-blue-400 font-bold break-all">{result.pronunciation.phonetic || result.pronunciation.extended?.phonetic_spelling || "N/A"}</span>
                          <Button variant="icon" onClick={() => handleSpeak(result.translations.primary)}><Volume2 size={20}/></Button>
                       </div>
                       {result.pronunciation.ipa && <span className="text-sm text-gray-400 font-serif font-medium break-all">{result.pronunciation.ipa}</span>}
                  </div>
                  <Button onClick={() => setView('pronunciation')} className="w-full" variant="secondary">
                      Open Full Pronunciation Guide
                  </Button>
              </GlassCard>
           )}

           {/* 2. Variations (Alternatives) */}
           <GlassCard className="p-4 sm:p-6">
               <SectionHeader title="Variations" icon={Shuffle} />
               <p className="text-xs text-gray-400 mb-3 font-medium">ALTERNATIVE TRANSLATIONS</p>
               <div className="flex flex-wrap gap-2">
                  {(result.translations?.alternatives || []).map((alt: string, i: number) => (
                     <div key={i} className="px-3 py-2 sm:px-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-gray-700 dark:text-gray-200 text-sm border border-blue-100 dark:border-blue-800/30 flex items-center gap-2 max-w-full">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0"></div>
                        <span className="truncate">{alt}</span>
                     </div>
                  ))}
                  {(!result.translations?.alternatives || result.translations.alternatives.length === 0) && (
                      <span className="text-sm text-gray-400 italic">No alternatives available</span>
                  )}
               </div>
           </GlassCard>

           {/* 3. Vocabulary Builder */}
           {result.word_analysis && result.word_analysis.length > 0 && (
              <GlassCard className="p-4 sm:p-5">
                 <SectionHeader title="Vocabulary Builder" icon={BookOpen} />
                 <p className="text-xs text-gray-400 mb-4 font-medium uppercase">Word-by-Word Breakdown</p>
                 <div className="space-y-3">
                    {result.word_analysis.map((word: WordAnalysis, i: number) => (
                       <div key={i} className="flex items-start gap-3 sm:gap-4 p-3 rounded-xl bg-gray-50/50 dark:bg-white/5 border border-transparent hover:border-gray-100 dark:hover:border-white/10 transition-colors w-full">
                          <div className="min-w-[70px] sm:min-w-[80px]">
                             <span className="text-base font-bold text-gray-800 dark:text-gray-100 block break-words">{word.source_word}</span>
                             <span className="text-[10px] text-gray-400 uppercase tracking-wider">{word.part_of_speech}</span>
                          </div>
                          <div className="text-gray-400 pt-1 flex-shrink-0">
                             <ArrowRight size={16} />
                          </div>
                          <div className="flex-1 min-w-0">
                             <div className="flex items-center justify-between mb-1 gap-2">
                                <span className="text-lg font-medium text-blue-600 dark:text-blue-400 break-words">{word.target_word}</span>
                                <button onClick={() => handleSpeak(word.target_word)} className="text-gray-400 hover:text-blue-500 flex-shrink-0"><Volume2 size={16}/></button>
                             </div>
                             {word.alternative_meanings && word.alternative_meanings.length > 0 && (
                                <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                                   Also: {word.alternative_meanings.join(', ')}
                                </p>
                             )}
                          </div>
                       </div>
                    ))}
                 </div>
              </GlassCard>
           )}

           {/* 4. Synonyms */}
           {hasSynonyms && (
              <GlassCard className="p-4 sm:p-6">
                 <SectionHeader title="Synonyms" icon={Copy} colorClass="text-green-600 dark:text-green-400" />
                 <div className="space-y-3">
                    {result.word_analysis.filter(w => w.alternative_meanings?.length > 0).map((word: WordAnalysis, i: number) => (
                       <div key={i} className="bg-green-50/50 dark:bg-green-900/10 p-3 rounded-xl border border-green-100 dark:border-green-800/30">
                          <div className="flex items-center gap-2 mb-2">
                             <span className="font-bold text-gray-800 dark:text-gray-100">{word.target_word}</span>
                             <span className="text-xs text-gray-400">({word.source_word})</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                             {word.alternative_meanings.map((syn, idx) => (
                                <span key={idx} className="px-2 py-1 bg-white dark:bg-black/20 text-green-700 dark:text-green-300 rounded-md text-xs font-medium border border-green-200 dark:border-green-800/20">
                                   {syn}
                                </span>
                             ))}
                          </div>
                       </div>
                    ))}
                 </div>
              </GlassCard>
           )}

           {/* 5. Antonyms */}
           {hasAntonyms && (
              <GlassCard className="p-4 sm:p-6">
                 <SectionHeader title="Antonyms" icon={XCircle} colorClass="text-red-500 dark:text-red-400" />
                 <div className="space-y-3">
                    {result.word_analysis.filter(w => w.antonyms?.length > 0).map((word: WordAnalysis, i: number) => (
                       <div key={i} className="bg-red-50/50 dark:bg-red-900/10 p-3 rounded-xl border border-red-100 dark:border-red-800/30">
                          <div className="flex items-center gap-2 mb-2">
                             <span className="font-bold text-gray-800 dark:text-gray-100">{word.target_word}</span>
                             <span className="text-xs text-gray-400">({word.source_word})</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                             {word.antonyms.map((ant, idx) => (
                                <span key={idx} className="px-2 py-1 bg-white dark:bg-black/20 text-red-700 dark:text-red-300 rounded-md text-xs font-medium border border-red-200 dark:border-red-800/20">
                                   {ant}
                                </span>
                             ))}
                          </div>
                       </div>
                    ))}
                 </div>
              </GlassCard>
           )}

           {/* 6. Cultural Context */}
           {result.cultural_notes && (
              <GlassCard className="p-4 sm:p-6 bg-gradient-to-br from-purple-50 to-white dark:from-purple-900/10 dark:to-gray-800/60">
                  <SectionHeader title="Cultural Context" icon={Globe} colorClass="text-purple-600 dark:text-purple-400" />
                  <div className="p-4 rounded-xl text-sm text-gray-700 dark:text-gray-200 leading-relaxed border border-purple-100 dark:border-purple-800/30 bg-white/50 dark:bg-black/10 break-words">
                     {result.cultural_notes}
                  </div>
              </GlassCard>
           )}

           {/* 7. AI Insights (Tone & Confidence) */}
           <GlassCard className="p-4 sm:p-5 space-y-4">
               <SectionHeader title="AI Insights" icon={Sparkles} />
               <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-50 dark:bg-gray-800/50 p-3 rounded-xl text-center">
                     <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Tone</p>
                     <p className="font-semibold text-gray-800 dark:text-white capitalize text-sm">{result.tone_detected || 'Neutral'}</p>
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-800/50 p-3 rounded-xl text-center">
                     <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Confidence</p>
                     <div className="flex items-center justify-center gap-1">
                        <div className={`w-2 h-2 rounded-full ${result.cultural_notes?.includes('Offline') ? 'bg-yellow-500' : 'bg-green-500'}`}></div>
                        <p className="font-semibold text-gray-800 dark:text-white text-sm">{result.confidence || 'High'}</p>
                     </div>
                  </div>
               </div>
           </GlassCard>

           {/* 8. Smart Improvements */}
           {result.improvements && result.improvements.length > 0 && (
              <GlassCard className="p-4 sm:p-5">
                 <SectionHeader title="Smart Improvements" icon={Wrench} colorClass="text-orange-500" />
                 <div className="space-y-3">
                    {result.improvements.map((imp: any, i: number) => (
                       <div key={i} className="text-sm border-l-2 border-orange-300 pl-3 py-1">
                          <p className="font-medium text-gray-800 dark:text-gray-200 mb-1 break-words">{imp.suggestion}</p>
                          <p className="text-xs text-gray-500 break-words">{imp.reason}</p>
                       </div>
                    ))}
                 </div>
              </GlassCard>
           )}
        </div>
      )}
    </div>
  );
}

// --- Main App ---
const App = () => {
  const [view, setView] = useState<ViewMode>('home');
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('es');
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>(MOCK_HISTORY);
  const [favorites, setFavorites] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Voice Input State
  const [isListening, setIsListening] = useState(false);

  // Settings
  const [settings, setSettings] = useState<AppSettings>({
    darkMode: false,
    autoDetect: true,
    showPronunciation: true,
    glassmorphismLevel: 'medium',
    defaultSourceLang: 'auto',
    defaultTargetLang: 'es',
    translationSpeed: 'Balanced',
    fontSize: 'Medium',
    animations: true,
    aiMode: true,
    smartSuggestions: true,
    grammarCheck: true,
    showSynonyms: true,
    showAntonyms: true,
    showExamples: true
  });

  // --- Initial Setup ---
  useEffect(() => {
    // 1. App Launch Handling
    CapacitorApp.addListener('appUrlOpen', data => {
      if(data.url.includes('text=')) {
        const text = decodeURIComponent(data.url.split('text=')[1]);
        setInputText(text);
      }
    });

    // 2. Status Bar Setup
    const setupStatusBar = async () => {
        try {
            await StatusBar.setStyle({ style: settings.darkMode ? Style.Dark : Style.Light });
        } catch(e) { /* Web fallback */ }
    };
    setupStatusBar();

    // 3. Load Storage
    const loadData = async () => {
       const savedHistory = localStorage.getItem('translationHistory');
       if (savedHistory) setHistory(JSON.parse(savedHistory));
       
       const savedSettings = localStorage.getItem('appSettings');
       if (savedSettings) setSettings(JSON.parse(savedSettings));
       
       const savedFavs = localStorage.getItem('favorites');
       if (savedFavs) setFavorites(JSON.parse(savedFavs));
    };
    loadData();
  }, []);

  useEffect(() => {
    localStorage.setItem('translationHistory', JSON.stringify(history));
    localStorage.setItem('appSettings', JSON.stringify(settings));
    localStorage.setItem('favorites', JSON.stringify(favorites));
  }, [history, settings, favorites]);

  useEffect(() => {
    if (settings.darkMode) {
        document.documentElement.classList.add('dark');
        StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    } else {
        document.documentElement.classList.remove('dark');
        StatusBar.setStyle({ style: Style.Light }).catch(() => {});
    }
  }, [settings.darkMode]);

  // Handlers
  const handleTranslate = async (textOverride?: string, imageBase64?: string) => {
    const text = textOverride ?? inputText;
    if (!text && !imageBase64) return;
    
    setIsLoading(true);
    setResult(null);

    try {
      // Check offline
      let res: TranslationResult;
      if (!navigator.onLine) {
         res = await OfflineService.translateOffline(text, targetLang, sourceLang);
      } else {
         res = await translateText(text, targetLang, sourceLang, imageBase64);
      }
      
      setResult(res);
      await Haptics.notification({ type: NotificationType.Success });
      
      const newItem: HistoryItem = {
        id: Date.now().toString(),
        sourceText: text,
        targetText: res.translations.primary,
        sourceLang: res.detected_language || sourceLang,
        targetLang: res.target_language || targetLang,
        timestamp: Date.now(),
        result: res
      };
      setHistory(prev => [newItem, ...prev]);
    } catch (e) {
      console.error(e);
      await Haptics.notification({ type: NotificationType.Error });
      alert("Translation failed");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleVoiceInput = async () => {
    await Haptics.impact({ style: ImpactStyle.Medium });
    
    if (isListening) {
      // STOP RECORDING
      try {
        const result = await VoiceRecorder.stopRecording();
        setIsListening(false);
        if (result.value.recordDataBase64) {
           setIsLoading(true);
           // Send to API
           try {
             const transcript = await transcribeAudioFallback(result.value.recordDataBase64);
             setInputText(prev => prev + (prev ? ' ' : '') + transcript);
           } catch(e) {
             alert("Speech recognition failed.");
           } finally {
             setIsLoading(false);
           }
        }
      } catch(e) {
        console.error(e);
        setIsListening(false);
      }
    } else {
      // START RECORDING
      try {
        const permission = await VoiceRecorder.requestAudioRecordingPermission();
        if (permission.value) {
           await VoiceRecorder.startRecording();
           setIsListening(true);
        } else {
           alert("Microphone permission required.");
        }
      } catch(e) {
        console.error("Voice recorder error", e);
        // Fallback for Web/Dev environment where VoiceRecorder might not work
        alert("Voice recording unavailable on this device/browser.");
      }
    }
  };

  const handleCameraCapture = async () => {
    try {
      const image = await Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.Base64
      });
      
      if (image.base64String) {
        handleTranslate("", image.base64String);
      }
    } catch(e) {
      console.error("Camera cancelled or failed", e);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Keep web file upload as fallback or option
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        handleTranslate("", base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSpeak = async (text: string) => {
    await TextToSpeech.speak({
      text: text,
      lang: targetLang,
      rate: 1.0,
    });
  };

  const toggleFavorite = async (id: string) => {
    await Haptics.impact({ style: ImpactStyle.Light });
    if (favorites.includes(id)) setFavorites(prev => prev.filter(f => f !== id));
    else setFavorites(prev => [...prev, id]);
  };

  return (
    <div className={`min-h-screen w-full overflow-x-hidden transition-colors duration-300 ${settings.darkMode ? 'dark bg-gray-900 text-white' : 'bg-gray-50 text-gray-900'}`}>
       <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
          <div className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] rounded-full bg-blue-400/20 blur-3xl mix-blend-multiply filter opacity-50 animate-blob"></div>
          <div className="absolute top-[20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-purple-400/20 blur-3xl mix-blend-multiply filter opacity-50 animate-blob animation-delay-2000"></div>
          <div className="absolute bottom-[-10%] right-[20%] w-[600px] h-[600px] rounded-full bg-pink-400/20 blur-3xl mix-blend-multiply filter opacity-50 animate-blob animation-delay-4000"></div>
       </div>

       <header className="relative z-30 px-4 py-4 flex items-center justify-between pt-safe-top w-full">
          <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors">
             <Menu size={24} className="text-gray-700 dark:text-white" />
          </button>
          <div className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600 truncate">TranslateAI</div>
          <div className="w-10"></div>
       </header>

       <Sidebar isSidebarOpen={isSidebarOpen} setSidebarOpen={setSidebarOpen} view={view} setView={setView} />

       <main className="relative z-10 px-4 pb-24 pt-2 min-h-[calc(100vh-80px)] pb-safe-bottom w-full max-w-full overflow-hidden">
          {view === 'home' && (
             <HomeView 
               inputText={inputText}
               setInputText={setInputText}
               result={result}
               targetLang={targetLang}
               setTargetLang={setTargetLang}
               sourceLang={sourceLang}
               setSourceLang={setSourceLang}
               isLoading={isLoading}
               handleTranslate={() => handleTranslate()}
               handleVoiceInput={toggleVoiceInput}
               handleImageUpload={handleImageUpload}
               fileInputRef={fileInputRef}
               handleSpeak={handleSpeak}
               toggleFavorite={toggleFavorite}
               settings={settings}
               setView={setView}
               isListening={isListening}
             />
          )}
          {view === 'pronunciation' && result && <PronunciationView result={result} setView={setView} />}
          {view === 'practice' && <PracticeModeView setView={setView} />}
          {view === 'downloads' && <DownloadLanguagesView setView={setView} />}
          {view === 'settings' && <SettingsView settings={settings} setSettings={setSettings} setView={setView} setHistory={setHistory} />}
          {view === 'about' && <AboutView setView={setView} />}
          {view === 'learning' && <LearningHubView setView={setView} />}
          {view === 'history' && (
             <div className="w-full max-w-3xl mx-auto animate-fade-in pb-10">
                <div className="flex items-center gap-3 mb-6">
                   <Button variant="ghost" onClick={() => setView('home')} className="p-0 hover:bg-transparent"><ChevronLeft size={24} /></Button>
                   <h2 className="text-3xl font-bold">History</h2>
                </div>
                {history.length === 0 ? <div className="text-center text-gray-400 py-10">No history yet.</div> : (
                   <div className="space-y-4">
                      {history.map(item => (
                         <GlassCard key={item.id} className="p-4" onClick={() => { setResult(item.result); setInputText(item.sourceText); setView('home'); }}>
                            <div className="flex justify-between items-start mb-2">
                               <div className="text-xs font-bold text-gray-400 uppercase">{item.sourceLang} → {item.targetLang}</div>
                               <span className="text-xs text-gray-400">{new Date(item.timestamp).toLocaleDateString()}</span>
                            </div>
                            <div className="font-medium text-lg mb-1 break-words">{item.sourceText}</div>
                            <div className="text-blue-600 dark:text-blue-400 break-words">{item.targetText}</div>
                         </GlassCard>
                      ))}
                   </div>
                )}
             </div>
          )}
          {view === 'favorites' && (
             <div className="w-full max-w-3xl mx-auto animate-fade-in pb-10">
                <div className="flex items-center gap-3 mb-6">
                   <Button variant="ghost" onClick={() => setView('home')} className="p-0 hover:bg-transparent"><ChevronLeft size={24} /></Button>
                   <h2 className="text-3xl font-bold">Favorites</h2>
                </div>
                {favorites.length === 0 ? <div className="text-center text-gray-400 py-10">No favorites saved.</div> : (
                   <div className="space-y-4">
                      {history.filter(h => favorites.includes(h.id)).map(item => (
                         <GlassCard key={item.id} className="p-4" onClick={() => { setResult(item.result); setInputText(item.sourceText); setView('home'); }}>
                            <div className="flex justify-between items-start mb-2">
                               <div className="text-xs font-bold text-gray-400 uppercase">{item.sourceLang} → {item.targetLang}</div>
                               <Star size={16} className="text-yellow-500 fill-yellow-500" />
                            </div>
                            <div className="font-medium text-lg mb-1 break-words">{item.sourceText}</div>
                            <div className="text-blue-600 dark:text-blue-400 break-words">{item.targetText}</div>
                         </GlassCard>
                      ))}
                   </div>
                )}
             </div>
          )}
       </main>

       <DraggableFloatingBar 
          onHome={() => setView('home')}
          onVoice={toggleVoiceInput}
          onCamera={handleCameraCapture}
          onFile={() => fileInputRef.current?.click()}
          onHistory={() => setView('history')}
          isListening={isListening}
       />
    </div>
  );
};

export default App;