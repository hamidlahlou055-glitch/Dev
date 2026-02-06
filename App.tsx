
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { DAYS, DAILY_SUBJECTS, WEEKLY_SUBJECTS, LEVELS, INITIAL_HOMEWORK, LEVEL_THEMES } from './constants';
import { WeeklyHomework, Day, DailySubject, WeeklySubject, Subject, ParentNotice } from './types';
import { refineHomeworkWithAI, generateNoticeBody } from './services/geminiService';
import { firebaseConfig } from './firebaseConfig';
import { 
  Loader2, Wand2, Calendar, BookOpen, 
  Bold, Italic, Underline, 
  FileText, CheckCircle2, Image as ImageIcon,
  Save, Plus, Archive, ChevronRight,
  Home, Clock, Search, Trash2, Download, Eye, X, Filter, Target, Type as TypeIcon,
  Settings, Sparkles, RefreshCw, AlertTriangle, Users, GraduationCap, UserCircle, StickyNote, ArrowRight, Copy, Bell, 
  AlignJustify, Maximize2, Minimize2, Upload, LogOut, Mail, Lock, UserPlus, LogIn, ShieldCheck
} from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

// Firebase Imports
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { 
  getDatabase, 
  ref as dbRef, 
  set, 
  get, 
  onValue 
} from 'firebase/database';

const LOGO_URL = "https://i.imgur.com/qTJxsI6.png";
const FALLBACK_LOGO = "https://api.dicebear.com/7.x/initials/svg?seed=GSB";

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);

const getFormattedWeekRange = (dateInput: string): string => {
  if (!dateInput) return "";
  const date = new Date(dateInput);
  const day = date.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMonday);
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);

  const monthOptions: Intl.DateTimeFormatOptions = { month: 'long' };
  const mDay = monday.getDate();
  const fDay = friday.getDate();
  const mMonth = monday.toLocaleDateString('fr-FR', monthOptions);
  const fMonth = friday.toLocaleDateString('fr-FR', monthOptions);

  if (mMonth !== fMonth) return `Du ${mDay} ${mMonth} au ${fDay} ${fMonth}`;
  return `Du ${mDay} au ${fDay} ${mMonth.charAt(0).toUpperCase() + mMonth.slice(1)}`;
};

/**
 * COMPOSANT RICHEDITOR
 */
const RichEditor = React.forwardRef(({ 
  value, 
  onChange, 
  placeholder, 
  isArabic = false,
  fontSize = 16,
  onFontSizeChange,
  className = "" 
}: { 
  value: string, 
  onChange: (val: string) => void, 
  placeholder: string,
  isArabic?: boolean,
  fontSize?: number,
  onFontSizeChange?: (size: number) => void,
  className?: string
}, ref) => {
  const localRef = useRef<HTMLDivElement>(null);
  const isFocused = useRef(false);

  React.useImperativeHandle(ref, () => ({
    focus: () => localRef.current?.focus()
  }));

  useEffect(() => {
    if (localRef.current && !isFocused.current) {
      if (localRef.current.innerHTML !== value) {
        localRef.current.innerHTML = value || '';
      }
    }
  }, [value]);

  const handleInput = useCallback(() => {
    if (localRef.current) {
      const content = localRef.current.innerHTML;
      if (content !== value) {
        onChange(content);
      }
    }
  }, [onChange, value]);

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
    handleInput();
  };

  const execCommand = (command: string, cmdValue?: string) => {
    document.execCommand(command, false, cmdValue);
    handleInput();
  };

  return (
    <div className={`relative flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden transition-all focus-within:ring-2 focus-within:ring-sky-500/20 focus-within:border-sky-300 ${className}`}>
      <div className="flex items-center gap-1 p-1.5 bg-slate-50 border-b border-slate-100 overflow-x-auto no-scrollbar">
        <button onMouseDown={(e) => { e.preventDefault(); execCommand('bold'); }} className="p-1.5 hover:bg-white hover:shadow-sm rounded-lg transition-all text-slate-500 hover:text-sky-600"><Bold className="w-3.5 h-3.5" /></button>
        <button onMouseDown={(e) => { e.preventDefault(); execCommand('italic'); }} className="p-1.5 hover:bg-white hover:shadow-sm rounded-lg transition-all text-slate-500 hover:text-sky-600"><Italic className="w-3.5 h-3.5" /></button>
        <button onMouseDown={(e) => { e.preventDefault(); execCommand('underline'); }} className="p-1.5 hover:bg-white hover:shadow-sm rounded-lg transition-all text-slate-500 hover:text-sky-600"><Underline className="w-3.5 h-3.5" /></button>
        <div className="w-px h-4 bg-slate-200 mx-1"></div>
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md px-1 ml-1 group focus-within:border-sky-400">
          <TypeIcon className="w-3 h-3 text-slate-400" />
          <input type="number" value={fontSize} onChange={(e) => onFontSizeChange?.(parseInt(e.target.value) || 16)} className="w-8 bg-transparent text-[10px] font-bold text-slate-600 outline-none p-0.5 text-center" min="8" max="40" />
        </div>
      </div>
      <div
        ref={localRef}
        contentEditable
        onInput={handleInput}
        onPaste={handlePaste}
        onFocus={() => { isFocused.current = true; }}
        onBlur={() => { isFocused.current = false; handleInput(); }}
        className={`p-4 min-h-[100px] outline-none text-slate-700 font-medium ${isArabic ? 'arabic-text' : ''}`}
        style={{ direction: isArabic ? 'rtl' : 'ltr', textAlign: isArabic ? 'right' : 'left', fontSize: `${fontSize}px` }}
      />
      {!value && !isFocused.current && (
        <div className={`absolute top-[52px] ${isArabic ? 'right-4' : 'left-4'} pointer-events-none text-slate-300 text-sm italic`} style={{ fontSize: `${fontSize}px` }}>
          {placeholder}
        </div>
      )}
    </div>
  );
});

const PrintableHomeworkTable = React.forwardRef<HTMLDivElement, { homework: WeeklyHomework }>(({ homework }, ref) => {
  const currentLevelTheme = LEVEL_THEMES[homework.level] || LEVEL_THEMES['CP'];
  return (
    <div ref={ref} className="bg-white p-2 w-[1100px] border border-slate-100 overflow-hidden mb-10" style={{ aspectRatio: '210 / 148', position: 'absolute', left: '-9999px', top: '-9999px', zIndex: -100 }}>
      <div className="p-6 text-white flex justify-between items-center rounded-t-sm" style={{ backgroundColor: currentLevelTheme.main }}>
         <div className="flex items-center gap-4">
            <div className="bg-white p-1 rounded-lg w-14 h-14 flex items-center justify-center overflow-hidden">
               <img src={LOGO_URL} alt="Logo" className="w-12 h-12 object-contain" crossOrigin="anonymous" onError={(e) => (e.currentTarget.src = FALLBACK_LOGO)} />
            </div>
            <div className="font-black italic text-2xl uppercase tracking-tighter">PLANNING DEVOIRS</div>
         </div>
         <div className="flex gap-4 items-center">
            <span className="bg-white/20 px-4 py-1.5 rounded-full text-sm font-black uppercase">{homework.level}</span>
            <span className="font-bold text-sky-50 text-sm uppercase">{homework.weekRange}</span>
         </div>
      </div>
      
      <table className="w-full h-[calc(100%-210px)] border-collapse table-fixed">
        <thead>
          <tr className="bg-slate-100 text-slate-500 font-black uppercase italic text-[12px]">
            <th className="p-3 border border-slate-200 w-[12%]"> JOUR </th>
            <th className="p-3 border border-slate-200 w-[28%] text-left"> FRANÇAIS </th>
            <th className="p-3 border border-slate-200 w-[28%] text-right"> ARABE </th>
            <th className="p-3 border border-slate-200 w-[16%]"> ANGLAIS </th>
            <th className="p-3 border border-slate-200 w-[16%]"> MATHS </th>
          </tr>
        </thead>
        <tbody>
          {DAYS.map((day, idx) => (
            <tr key={day} className="h-1/5">
              <td className="p-2 border border-slate-200 font-black text-center uppercase italic text-[12px]" style={{ backgroundColor: currentLevelTheme.light, color: currentLevelTheme.main }}>{day}</td>
              <td className="p-2 border border-slate-200 align-top text-slate-700">
                <div className="leading-tight font-bold italic" style={{ fontSize: `${homework.settings.fontSizes['Français']}px` }} dangerouslySetInnerHTML={{ __html: homework.daily[day]['Français'] || "—" }} />
              </td>
              <td className="p-2 border border-slate-200 align-top text-slate-700 arabic-text text-right" dir="rtl">
                <div className="leading-relaxed font-bold" style={{ fontSize: `${homework.settings.fontSizes['Arabe']}px` }} dangerouslySetInnerHTML={{ __html: homework.daily[day]['Arabe'] || "—" }} />
              </td>
              {idx === 0 && <td rowSpan={5} className="p-2 border border-slate-200 align-middle text-center bg-slate-50/50"><div className="font-black uppercase italic" style={{ fontSize: `${homework.settings.fontSizes['Anglais']}px` }} dangerouslySetInnerHTML={{ __html: homework.weekly['Anglais'] || "..." }} /></td>}
              {idx === 0 && <td rowSpan={5} className="p-2 border border-slate-200 align-middle text-center bg-slate-50/50"><div className="font-black uppercase italic" style={{ fontSize: `${homework.settings.fontSizes['Maths']}px` }} dangerouslySetInnerHTML={{ __html: homework.weekly['Maths'] || "..." }} /></td>}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-8 flex justify-end px-12">
        <div className="text-right w-64">
          <p className="text-[10px] font-black uppercase text-slate-400 mb-8 tracking-widest italic">Visa de la direction</p>
          <div className="w-full border-b border-slate-200"></div>
        </div>
      </div>
    </div>
  );
});

const PrintableNotice = React.forwardRef<HTMLDivElement, { notice: ParentNotice }>(({ notice }, ref) => {
  const isC = notice.isCondensed;
  return (
    <div ref={ref} className={`bg-white ${isC ? 'p-6' : 'p-12'} w-[800px] border border-slate-200 flex flex-col`} style={{ aspectRatio: '1/1.41', position: 'absolute', left: '-9999px', top: '-9999px', zIndex: -100 }}>
       <div className={`flex flex-col items-center ${isC ? 'mb-4 gap-1' : 'mb-16 gap-4'}`}>
          <img src={LOGO_URL} alt="GSB" className={`${isC ? 'w-12 h-12' : 'w-20 h-20'} object-contain`} crossOrigin="anonymous" onError={e => e.currentTarget.src = FALLBACK_LOGO} />
          <h1 className={`${isC ? 'text-xs' : 'text-xl'} font-black uppercase tracking-widest text-slate-800`}>GROUPE SCOLAIRE BOUSTANE ALOULOUME</h1>
          <div className={`h-1 bg-slate-800 rounded-full ${isC ? 'w-12' : 'w-24'}`}></div>
       </div>
       
       <div className={`${isC ? 'mb-4' : 'mb-12'}`}>
          <div className={`flex justify-between items-end ${isC ? 'mb-2' : 'mb-8'}`}>
             <span className="text-[10px] font-black uppercase text-slate-400 italic">Notice Officielle</span>
             <span className="text-sm font-bold text-slate-600">Le : {notice.date}</span>
          </div>
          <h2 className={`${isC ? 'text-lg' : 'text-2xl'} font-black uppercase mb-2 border-l-4 border-slate-800 pl-4`}>Objet : {notice.object}</h2>
       </div>

       <div className={`flex-1 text-slate-700 leading-relaxed ${isC ? 'text-sm' : 'text-lg'} text-justify whitespace-pre-wrap font-medium`}>
          {notice.body}
       </div>

       <div className={`${isC ? 'mt-8 pt-4' : 'mt-24 pt-12'} border-t border-slate-100 flex justify-between`}>
          <div className="w-48">
             <p className="text-[10px] font-black uppercase text-slate-400 mb-8 tracking-widest italic">Visa Parents</p>
             <div className="w-full border-b border-slate-200"></div>
          </div>
          <div className="w-48 text-right">
             <p className="text-[10px] font-black uppercase text-slate-400 mb-8 tracking-widest italic">La Direction</p>
             <div className="w-full border-b border-slate-200"></div>
          </div>
       </div>
    </div>
  );
});

type AppView = 'home' | 'archives' | 'settings' | 'teacher' | 'parent' | 'notice-generator';

const App: React.FC = () => {
  // Auth State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataSyncing, setDataSyncing] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authError, setAuthError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Verrou de synchronisation pour éviter d'écraser les données cloud avec l'état initial vide
  const isFetched = useRef(false);

  // App UI State
  const [activeView, setActiveView] = useState<AppView>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isArchiveConfirmOpen, setIsArchiveConfirmOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isAIConfirmOpen, setIsAIConfirmOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isRefining, setIsRefining] = useState(false);

  const [homework, setHomework] = useState<WeeklyHomework>(() => {
    const saved = localStorage.getItem('homework_gsb_v1');
    return saved ? JSON.parse(saved) : INITIAL_HOMEWORK;
  });
  
  const [history, setHistory] = useState<WeeklyHomework[]>(() => {
    const saved = localStorage.getItem('history_gsb_v1');
    return saved ? JSON.parse(saved) : [];
  });

  const [currentNotice, setCurrentNotice] = useState<ParentNotice>({
    id: 'notice-1',
    object: '',
    body: '',
    date: new Date().toLocaleDateString('fr-FR'),
    isCondensed: false
  });

  const filteredHistory = useMemo(() => {
    if (!searchQuery) return history;
    const lowerQuery = searchQuery.toLowerCase();
    return history.filter(item => 
      item.level.toLowerCase().includes(lowerQuery) || 
      item.weekRange.toLowerCase().includes(lowerQuery)
    );
  }, [history, searchQuery]);

  const tableRef = useRef<HTMLDivElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const hiddenTableRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const editorRefs = useRef<Record<string, any>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Monitor Auth Changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthLoading(false);
      if (!user) {
        isFetched.current = false;
      }
    });
    return unsubscribe;
  }, []);

  // Fetch Data from RTDB on Login (Restauration automatique)
  useEffect(() => {
    if (currentUser) {
      setDataSyncing(true);
      const userRef = dbRef(database, `users/${currentUser.uid}`);
      get(userRef).then((snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.val();
          if (data.homework) setHomework(data.homework);
          if (data.history) setHistory(data.history || []);
        }
        isFetched.current = true; // IMPORTANT : Marquer comme chargé APRES avoir mis à jour le state
        setDataSyncing(false);
      }).catch((err) => {
        console.error("Error fetching data:", err);
        isFetched.current = true; // Autoriser quand même la synchro si erreur
        setDataSyncing(false);
      });
    }
  }, [currentUser]);

  // Sync state to RTDB & LocalStorage
  // Sauvegarde persistante même après modification du code ou reconnexion
  useEffect(() => {
    // On ne sauvegarde dans le Cloud QUE si on a bien fini la récupération initiale
    if (currentUser && isFetched.current) {
      set(dbRef(database, `users/${currentUser.uid}/homework`), homework);
      set(dbRef(database, `users/${currentUser.uid}/history`), history);
    }
    // Le localStorage sert de cache ultra-rapide et de sauvegarde de secours
    localStorage.setItem('homework_gsb_v1', JSON.stringify(homework));
    localStorage.setItem('history_gsb_v1', JSON.stringify(history));
  }, [homework, history, currentUser]);

  // Auth Actions
  const handleAuthAction = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (authMode === 'signin') {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
    } catch (err: any) {
      setAuthError(err.message || 'Une erreur est survenue.');
    } finally {
      setAuthLoading(false);
    }
  };

  const executeSignOut = async () => {
    try {
      // Pas de suppression du localStorage ici pour garder les données en local au cas où
      await signOut(auth);
      setIsLogoutModalOpen(false);
      isFetched.current = false;
      // Remise à zéro de l'interface sans vider le stockage
      setHomework(INITIAL_HOMEWORK);
      setHistory([]);
    } catch (err) {
      console.error("Erreur de déconnexion", err);
    }
  };

  const requestSaveToHistory = useCallback(() => {
    if (!homework.level || !homework.weekRange) {
      alert("Veuillez d'abord compléter le niveau et la date de la semaine.");
      return;
    }
    setIsArchiveConfirmOpen(true);
  }, [homework.level, homework.weekRange]);

  const executeSaveToHistory = useCallback(() => {
    const existingIndex = history.findIndex(h => h.weekRange === homework.weekRange && h.level === homework.level);
    if (existingIndex > -1) {
      const newHistory = [...history];
      const updatedEntry = { ...homework, id: history[existingIndex].id };
      newHistory[existingIndex] = updatedEntry;
      setHistory(newHistory);
      setHomework(updatedEntry);
    } else {
      const newEntry = { ...homework, id: Date.now().toString() };
      setHistory(prev => [newEntry, ...prev]);
      setHomework(newEntry);
    }
    setIsArchiveConfirmOpen(false);
    setIsSaveModalOpen(true);
  }, [homework, history]);

  const deleteFromHistory = (id: string) => {
    if (confirm("Supprimer définitivement cette archive ?")) {
      setHistory(prev => prev.filter(h => h.id !== id));
      if (homework.id === id) setHomework({ ...INITIAL_HOMEWORK, id: Date.now().toString() });
    }
  };

  const resetForm = useCallback(() => {
    setHomework(prev => ({ ...INITIAL_HOMEWORK, id: Date.now().toString(), level: prev.level }));
    setIsResetModalOpen(false);
  }, []);

  const clearFieldAndFocus = useCallback((type: 'daily' | 'weekly', firstArg: string, secondArg?: string) => {
    if (type === 'daily') {
      const day = firstArg as Day;
      const sub = secondArg as DailySubject;
      setHomework(prev => ({
        ...prev,
        daily: { ...prev.daily, [day]: { ...prev.daily[day], [sub]: '' } }
      }));
      editorRefs.current[`${day}-${sub}`]?.focus();
    } else {
      const sub = firstArg as WeeklySubject;
      setHomework(prev => ({ ...prev, weekly: { ...prev.weekly, [sub]: '' } }));
      editorRefs.current[sub]?.focus();
    }
  }, []);

  const exportSinglePDF = async (item: WeeklyHomework) => {
    setIsExporting(true);
    try {
      const element = activeView === 'home' ? tableRef.current : hiddenTableRefs.current[item.id];
      if (!element) throw new Error("Element non trouvé");
      const canvas = await html2canvas(element, { scale: 2, useCORS: true });
      const imgData = canvas.toDataURL('image/jpeg', 0.85);
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 148);
      pdf.save(`Devoirs_${item.level}_${item.weekRange.replace(/ /g, '_')}.pdf`);
    } catch (err) { alert("Erreur export PDF"); } finally { setIsExporting(false); }
  };

  const exportSingleJPG = async (item: WeeklyHomework) => {
    setIsExporting(true);
    try {
      const element = activeView === 'home' ? tableRef.current : hiddenTableRefs.current[item.id];
      if (!element) throw new Error("Element non trouvé");
      const canvas = await html2canvas(element, { scale: 3, useCORS: true });
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/jpeg', 0.9);
      link.download = `Devoirs_${item.level}_${item.weekRange.replace(/ /g, '_')}.jpg`;
      link.click();
    } catch (err) { alert("Erreur export JPG"); } finally { setIsExporting(false); }
  };

  const handleAIRefine = async () => {
    setIsAIConfirmOpen(false);
    if (isRefining) return;
    setIsRefining(true);
    try {
      const refined = await refineHomeworkWithAI(homework);
      setHomework(refined);
    } catch (error) { console.error(error); } finally { setIsRefining(false); }
  };

  const handleGenerateNotice = async () => {
    if (!currentNotice.object) return alert("Veuillez saisir l'objet de l'avis.");
    setIsRefining(true);
    try {
      const body = await generateNoticeBody(currentNotice.object, currentNotice.isCondensed);
      setCurrentNotice(prev => ({ ...prev, body }));
    } catch (err) { console.error(err); } finally { setIsRefining(false); }
  };

  const exportNoticePDF = async () => {
    setIsExporting(true);
    try {
      if (!noticeRef.current) return;
      const canvas = await html2canvas(noticeRef.current, { scale: 2, useCORS: true });
      const imgData = canvas.toDataURL('image/jpeg', 0.9);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
      pdf.save(`Avis_Parents_${currentNotice.object.replace(/ /g, '_')}.pdf`);
    } catch (err) { console.error(err); } finally { setIsExporting(false); }
  };

  // Fix: Missing handleImportBackup function to process historical data from local JSON files
  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.history && Array.isArray(json.history)) {
          setHistory(json.history);
          alert("Importation réussie !");
        } else {
          alert("Format de fichier invalide.");
        }
      } catch (err) {
        alert("Erreur lors de la lecture du fichier.");
      }
    };
    reader.readAsText(file);
    // Reset file input
    e.target.value = '';
  };

  const currentLevelTheme = LEVEL_THEMES[homework.level] || LEVEL_THEMES['CP'];

  // --- RENDER FUNCTIONS FOR SECTIONS ---

  const renderNoticeGenerator = () => (
    <section className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="bg-white gsb-shadow rounded-[2rem] p-8 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="bg-slate-800 p-4 rounded-2xl"><Bell className="w-6 h-6 text-white" /></div>
          <div>
            <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">Générateur d'Avis Parents</h2>
            <p className="text-sm text-slate-400 italic">Créez des avis officiels institutionnels</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
           <button onClick={() => setCurrentNotice(prev => ({ ...prev, isCondensed: !prev.isCondensed }))} className={`px-6 py-3 rounded-xl font-bold text-xs uppercase flex items-center gap-2 transition-all ${currentNotice.isCondensed ? 'bg-sky-500 text-white shadow-lg' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
              {currentNotice.isCondensed ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              {currentNotice.isCondensed ? 'Mode Condensé Actif' : 'Activer Mode Condensé'}
           </button>
           <button onClick={() => setActiveView('teacher')} className="px-6 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold text-xs uppercase flex items-center gap-2 hover:bg-slate-200 transition-colors">Retour</button>
        </div>
      </header>

      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 lg:col-span-5 space-y-6">
          <div className="bg-white p-10 rounded-[2.5rem] gsb-shadow border border-slate-50 space-y-8">
            <div className="space-y-3"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Objet de l'avis</label><input type="text" value={currentNotice.object} onChange={e => setCurrentNotice(prev => ({ ...prev, object: e.target.value }))} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 font-bold outline-none focus:ring-2 focus:ring-slate-500/20" placeholder="Ex: Réunion trimestrielle, Sortie scolaire..." /></div>
            <div className="space-y-3"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Corps du message</label><textarea rows={8} value={currentNotice.body} onChange={e => setCurrentNotice(prev => ({ ...prev, body: e.target.value }))} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 font-medium outline-none focus:ring-2 focus:ring-slate-500/20 text-slate-700 leading-relaxed" placeholder="Contenu de l'avis..." /></div>
            <div className="flex gap-4">
              <button onClick={handleGenerateNotice} disabled={isRefining} className="flex-1 py-4 bg-emerald-500 text-white rounded-2xl font-black uppercase text-xs flex items-center justify-center gap-3 shadow-lg shadow-emerald-100 transition-all hover:bg-emerald-600">{isRefining ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />} Rédiger avec IA</button>
              <button onClick={exportNoticePDF} className="flex-1 py-4 bg-slate-800 text-white rounded-2xl font-black uppercase text-xs flex items-center justify-center gap-3 shadow-lg shadow-slate-200"><Download className="w-5 h-5" /> Télécharger</button>
            </div>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-7 space-y-6">
           <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest text-center">Aperçu du document final</h3>
           <div className="flex justify-center bg-slate-200/50 p-6 md:p-12 rounded-[3rem] border-2 border-dashed border-slate-300">
              <div className="bg-white w-full max-w-[500px] shadow-2xl p-8 flex flex-col" style={{ aspectRatio: '1/1.41' }}>
                 <div className="flex flex-col items-center mb-8 gap-2"><img src={LOGO_URL} alt="GSB" className="w-10 h-10 object-contain" /><h1 className="text-[8px] font-black uppercase tracking-widest text-slate-800 text-center">GROUPE SCOLAIRE BOUSTANE ALOULOUME</h1><div className="w-8 h-0.5 bg-slate-800 rounded-full"></div></div>
                 <div className="mb-4"><h2 className="text-xs font-black uppercase border-l-2 border-slate-800 pl-2">Objet : {currentNotice.object || "..."}</h2></div>
                 <div className="flex-1 text-slate-700 leading-relaxed text-[10px] text-justify whitespace-pre-wrap">{currentNotice.body || "Le texte de votre avis apparaîtra ici..."}</div>
                 <div className="mt-12 flex justify-between"><div className="w-20 border-t border-slate-200 pt-1"><p className="text-[6px] font-black uppercase text-slate-400">Visa Parents</p></div><div className="w-20 border-t border-slate-200 pt-1 text-right"><p className="text-[6px] font-black uppercase text-slate-400">La Direction</p></div></div>
              </div>
           </div>
        </div>
      </div>
      <PrintableNotice notice={currentNotice} ref={noticeRef} />
    </section>
  );

  const renderTeacherDashboard = () => (
    <section className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="bg-white gsb-shadow rounded-[2rem] p-8 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="bg-sky-600 p-4 rounded-2xl"><GraduationCap className="w-6 h-6 text-white" /></div>
          <div><h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">Tableau de bord Enseignant</h2><p className="text-sm text-slate-400 italic">Gérez vos classes et vos préparations</p></div>
        </div>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div onClick={() => setActiveView('home')} className="bg-white p-10 rounded-[2.5rem] gsb-shadow border border-slate-50 hover:border-sky-200 transition-all cursor-pointer group">
          <div className="w-16 h-16 bg-sky-50 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform"><Plus className="w-8 h-8 text-sky-500" /></div>
          <h3 className="text-xl font-black text-slate-800 uppercase mb-2">Nouveau Devoir</h3>
          <p className="text-slate-400 text-sm mb-6">Préparez le planning de la semaine.</p>
          <div className="flex items-center gap-2 text-sky-500 font-bold text-sm">Commencer <ArrowRight className="w-4 h-4" /></div>
        </div>
        <div onClick={() => setActiveView('notice-generator')} className="bg-white p-10 rounded-[2.5rem] gsb-shadow border border-slate-50 hover:border-emerald-200 transition-all cursor-pointer group">
          <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform"><Bell className="w-8 h-8 text-emerald-500" /></div>
          <h3 className="text-xl font-black text-slate-800 uppercase mb-2">Générer un Avis</h3>
          <p className="text-slate-400 text-sm mb-6">Note aux parents ou communication officielle.</p>
          <div className="flex items-center gap-2 text-emerald-500 font-bold text-sm">Rédiger <ArrowRight className="w-4 h-4" /></div>
        </div>
      </div>
    </section>
  );

  const renderParentSpace = () => (
    <section className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="bg-white gsb-shadow rounded-[2rem] p-8 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="bg-emerald-600 p-4 rounded-2xl"><UserCircle className="w-6 h-6 text-white" /></div>
          <div><h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">Espace Parents</h2><p className="text-sm text-slate-400 italic">Consultez les devoirs de votre enfant</p></div>
        </div>
      </header>
      <div className="bg-white p-10 rounded-[2.5rem] gsb-shadow border border-slate-50 space-y-6">
        <h3 className="text-xl font-black text-slate-800 uppercase">Devoirs Actuels</h3>
        <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-4"><Calendar className="w-8 h-8 text-sky-500" /><div><p className="text-xs font-black text-slate-400 uppercase tracking-widest italic">Semaine</p><h4 className="font-bold text-slate-800">{homework.weekRange || "Non définie"}</h4></div></div>
          <button onClick={() => setActiveView('home')} className="px-6 py-3 bg-white border border-slate-200 rounded-xl font-bold text-xs uppercase hover:bg-slate-100 transition-colors">Visualiser</button>
        </div>
      </div>
    </section>
  );

  const renderSettings = () => (
    <section className="space-y-8 animate-in fade-in duration-500 max-w-4xl mx-auto">
      <header className="bg-white gsb-shadow rounded-[2rem] p-8 flex items-center gap-6"><div className="bg-slate-800 p-4 rounded-2xl"><Settings className="w-6 h-6 text-white" /></div><div><h2 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">SYSTÈME & MAINTENANCE</h2><p className="text-sm text-slate-400 italic">Gestion de l'application</p></div></header>
      <div className="bg-white gsb-shadow rounded-[2.5rem] p-10 space-y-10">
        <div className="space-y-4">
          <h3 className="text-lg font-black text-slate-800 uppercase flex items-center gap-3"><Save className="w-5 h-5 text-sky-500" /> Backup Local</h3>
          <p className="text-slate-400 text-sm">Sauvegardez ou restaurez vos archives au format JSON.</p>
          <div className="flex gap-4">
            <button onClick={() => { const blob = new Blob([JSON.stringify({ history })], { type: 'application/json' }); const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'gsb_backup.json'; link.click(); }} className="px-8 py-4 bg-sky-500 text-white rounded-2xl font-black uppercase text-xs flex items-center gap-3 shadow-lg shadow-sky-100 transition-all active:scale-95"><Download className="w-4 h-4" /> Exporter Données</button>
            <button onClick={() => fileInputRef.current?.click()} className="px-8 py-4 bg-white border-2 border-sky-500 text-sky-500 rounded-2xl font-black uppercase text-xs flex items-center gap-3 hover:bg-sky-50 transition-all active:scale-95"><Upload className="w-4 h-4" /> Importer Données</button>
            <input type="file" ref={fileInputRef} onChange={handleImportBackup} accept=".json" className="hidden" />
          </div>
        </div>
        <div className="pt-10 border-t border-slate-100 space-y-4">
          <h3 className="text-lg font-black text-red-500 uppercase flex items-center gap-3"><AlertTriangle className="w-5 h-5" /> Danger</h3>
          <p className="text-slate-400 text-sm italic">Effacer toutes les archives stockées dans le navigateur.</p>
          <button onClick={() => confirm("Réinitialiser toutes les données ? Cette action est irréversible.") && (localStorage.clear(), window.location.reload())} className="px-8 py-4 bg-red-50 text-red-500 border border-red-100 rounded-2xl font-black uppercase text-xs flex items-center gap-3 hover:bg-red-500 hover:text-white transition-all"><Trash2 className="w-4 h-4" /> Reset Complet</button>
        </div>
      </div>
    </section>
  );

  // Auth Screen Render
  if (authLoading && !currentUser) {
    return (
      <div className="min-h-screen bg-[#f3f7fa] flex flex-col items-center justify-center p-6 gap-6">
        <div className="bg-white p-2 rounded-3xl shadow-xl animate-pulse">
           <img src={LOGO_URL} alt="GSB" className="w-24 h-24 object-contain" />
        </div>
        <div className="flex flex-col items-center gap-2">
           <Loader2 className="w-8 h-8 text-sky-500 animate-spin" />
           <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest italic">Initialisation sécurisée...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#f3f7fa] flex items-center justify-center p-6 relative overflow-hidden">
        {/* Background Decorations */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-sky-100 rounded-full blur-3xl opacity-50"></div>
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-emerald-100 rounded-full blur-3xl opacity-50"></div>
        
        <div className="w-full max-w-md gsb-glass rounded-[3rem] p-10 md:p-12 gsb-shadow relative z-10 border border-white/40">
           <div className="flex flex-col items-center mb-10">
              <div className="bg-white p-2 rounded-2xl shadow-lg w-20 h-20 flex items-center justify-center mb-6">
                <img src={LOGO_URL} alt="GSB" className="w-full h-full object-contain" />
              </div>
              <h1 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">PORTAIL ENSEIGNANT</h1>
              <p className="text-slate-400 text-xs font-bold uppercase tracking-widest italic mt-1">Accès Sécurisé GSB</p>
           </div>

           <form onSubmit={handleAuthAction} className="space-y-6">
              <div className="space-y-2">
                 <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-2 flex items-center gap-2">
                   <Mail className="w-3 h-3" /> Email Académique
                 </label>
                 <input 
                   type="email" 
                   required
                   value={email}
                   onChange={e => setEmail(e.target.value)}
                   className="w-full bg-white/50 border border-slate-100 rounded-2xl px-6 py-4 font-bold outline-none focus:ring-4 focus:ring-sky-500/10 transition-all"
                   placeholder="nom.prenom@gsb.ma" 
                 />
              </div>

              <div className="space-y-2">
                 <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-2 flex items-center gap-2">
                   <Lock className="w-3 h-3" /> Mot de passe
                 </label>
                 <input 
                   type="password" 
                   required
                   value={password}
                   onChange={e => setPassword(e.target.value)}
                   className="w-full bg-white/50 border border-slate-100 rounded-2xl px-6 py-4 font-bold outline-none focus:ring-4 focus:ring-sky-500/10 transition-all"
                   placeholder="••••••••" 
                 />
              </div>

              {authError && (
                <div className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-center gap-3 text-red-500 text-xs font-bold">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <p>{authError}</p>
                </div>
              )}

              <button 
                type="submit" 
                disabled={authLoading}
                className="w-full py-5 bg-sky-500 text-white rounded-2xl font-black uppercase text-xs flex items-center justify-center gap-3 shadow-xl shadow-sky-200 hover:bg-sky-600 transition-all active:scale-95 disabled:opacity-50"
              >
                {authLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (authMode === 'signin' ? <LogIn className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />)}
                {authMode === 'signin' ? 'Se Connecter' : "Créer un Compte"}
              </button>
           </form>

           <div className="mt-8 pt-8 border-t border-slate-100 text-center">
              <p className="text-slate-400 text-xs font-medium mb-3">
                {authMode === 'signin' ? "Nouveau sur le portail ?" : "Vous avez déjà un compte ?"}
              </p>
              <button 
                onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')}
                className="text-sky-500 font-black uppercase text-[10px] tracking-widest hover:underline"
              >
                {authMode === 'signin' ? 'Demander un accès (Sign Up)' : 'Retour à la connexion'}
              </button>
           </div>
        </div>
      </div>
    );
  }

  // Main App Render (Authenticated)
  return (
    <div className="flex min-h-screen overflow-x-hidden animate-in fade-in duration-700">
      <aside className="w-72 bg-[#0097e6] fixed h-full flex flex-col p-6 gap-8 z-50">
        <div className="flex flex-col items-center gap-2 mb-4">
          <div className="bg-white p-1 rounded-2xl shadow-lg w-20 h-20 flex items-center justify-center overflow-hidden"><img src={LOGO_URL} alt="GSB" className="w-full h-full object-contain" /></div>
          <h1 className="text-white font-black text-xl tracking-tight text-center uppercase">GSB PORTAIL</h1>
          <div className="flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full mt-2">
             <ShieldCheck className="w-3 h-3 text-sky-200" />
             <span className="text-[8px] font-black uppercase text-sky-100 tracking-tighter truncate max-w-[150px]">{currentUser.email}</span>
          </div>
        </div>
        <nav className="flex flex-col gap-1 flex-1">
          <div onClick={() => setActiveView('home')} className={`flex items-center gap-4 px-4 py-3 cursor-pointer transition-all ${activeView === 'home' ? 'gsb-sidebar-active text-white' : 'text-sky-100 hover:bg-white/10 rounded-xl'}`}><Home className="w-5 h-5" /><span className="text-sm font-bold uppercase">Saisie</span></div>
          <div onClick={() => setActiveView('archives')} className={`flex items-center gap-4 px-4 py-3 cursor-pointer transition-all ${activeView === 'archives' ? 'gsb-sidebar-active text-white' : 'text-sky-100 hover:bg-white/10 rounded-xl'}`}><Archive className="w-5 h-5" /><span className="text-sm font-bold uppercase">Archives</span></div>
          <div onClick={() => setActiveView('settings')} className={`flex items-center gap-4 px-4 py-3 cursor-pointer transition-all ${activeView === 'settings' ? 'gsb-sidebar-active text-white' : 'text-sky-100 hover:bg-white/10 rounded-xl'}`}><Settings className="w-5 h-5" /><span className="text-sm font-bold uppercase">Système</span></div>
          <div className="mt-8 mb-2 px-4"><span className="text-[10px] font-black uppercase text-sky-200/50 tracking-widest italic">Espaces dédiés</span></div>
          <div onClick={() => setActiveView('teacher')} className={`flex items-center gap-4 px-4 py-3 cursor-pointer transition-all ${['teacher', 'notice-generator'].includes(activeView) ? 'gsb-sidebar-active text-white' : 'text-sky-100 hover:bg-white/10 rounded-xl'}`}><GraduationCap className="w-5 h-5" /><span className="text-sm font-bold uppercase">Enseignant</span></div>
          <div onClick={() => setActiveView('parent')} className={`flex items-center gap-4 px-4 py-3 cursor-pointer transition-all ${activeView === 'parent' ? 'gsb-sidebar-active text-white' : 'text-sky-100 hover:bg-white/10 rounded-xl'}`}><UserCircle className="w-5 h-5" /><span className="text-sm font-bold uppercase">Parents</span></div>
        </nav>
        <button 
          onClick={() => setIsLogoutModalOpen(true)}
          className="mt-auto flex items-center gap-4 px-4 py-4 text-sky-100 hover:bg-red-500 rounded-2xl transition-all group"
        >
          <LogOut className="w-5 h-5 group-hover:scale-110 transition-transform" />
          <span className="text-sm font-bold uppercase">Déconnexion</span>
        </button>
      </aside>

      <main className="flex-1 ml-72 p-8 lg:p-12 space-y-10 relative bg-[#f3f7fa]">
        {/* Sync Status Overlay */}
        {dataSyncing && (
          <div className="fixed top-6 right-6 z-[200] bg-white/80 backdrop-blur-md px-6 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-sky-100 animate-in slide-in-from-right-4">
            <Loader2 className="w-4 h-4 text-sky-500 animate-spin" />
            <span className="text-[10px] font-black text-sky-600 uppercase tracking-widest italic">Synchronisation Cloud...</span>
          </div>
        )}

        {/* --- DYNAMIC CONFIRMATION MODALS --- */}
        
        {/* Modal: Logout (Professional Replacement) */}
        {isLogoutModalOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-[2rem] w-full max-w-sm p-10 relative overflow-hidden shadow-2xl">
              <div className="absolute top-0 left-0 w-full h-1.5 bg-red-500"></div>
              <div className="flex flex-col items-center text-center space-y-6">
                <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center text-red-500"><LogOut className="w-8 h-8" /></div>
                <div className="space-y-2"><h3 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">Déconnexion</h3><p className="text-slate-500 text-sm leading-relaxed">Souhaitez-vous vraiment quitter votre session sécurisée ?</p></div>
                <div className="w-full grid grid-cols-2 gap-4"><button onClick={() => setIsLogoutModalOpen(false)} className="py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase text-xs hover:bg-slate-200 transition-colors">Rester</button><button onClick={executeSignOut} className="py-4 bg-red-500 text-white rounded-2xl font-black uppercase text-xs shadow-lg shadow-red-100 hover:bg-red-600 transition-colors">Quitter</button></div>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Archive Confirm */}
        {isArchiveConfirmOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-[2rem] w-full max-w-sm p-10 relative overflow-hidden shadow-2xl">
              <div className="absolute top-0 left-0 w-full h-1.5 bg-sky-500"></div>
              <div className="flex flex-col items-center text-center space-y-6">
                <div className="w-16 h-16 bg-sky-50 rounded-full flex items-center justify-center text-sky-500"><Archive className="w-8 h-8" /></div>
                <div className="space-y-2"><h3 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">Archiver ?</h3><p className="text-slate-500 text-sm leading-relaxed">Le planning actuel sera enregistré dans votre historique cloud.</p></div>
                <div className="w-full grid grid-cols-2 gap-4"><button onClick={() => setIsArchiveConfirmOpen(false)} className="py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase text-xs">Annuler</button><button onClick={executeSaveToHistory} className="py-4 bg-sky-500 text-white rounded-2xl font-black uppercase text-xs shadow-lg shadow-sky-100">Confirmer</button></div>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Reset Confirm */}
        {isResetModalOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-[2rem] w-full max-w-sm p-10 relative overflow-hidden shadow-2xl">
              <div className="absolute top-0 left-0 w-full h-1.5 bg-amber-500"></div>
              <div className="flex flex-col items-center text-center space-y-6">
                <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center text-amber-500"><RefreshCw className="w-8 h-8" /></div>
                <div className="space-y-2"><h3 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">Tout vider ?</h3><p className="text-slate-500 text-sm leading-relaxed">Toutes les données de saisie non sauvegardées seront perdues.</p></div>
                <div className="w-full grid grid-cols-2 gap-4"><button onClick={() => setIsResetModalOpen(false)} className="py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase text-xs">Garder</button><button onClick={resetForm} className="py-4 bg-amber-500 text-white rounded-2xl font-black uppercase text-xs shadow-lg shadow-amber-100">Vider</button></div>
              </div>
            </div>
          </div>
        )}

        {/* Modal: AI Correction Confirm */}
        {isAIConfirmOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-[2rem] w-full max-w-sm p-10 relative overflow-hidden shadow-2xl">
              <div className="absolute top-0 left-0 w-full h-1.5 bg-emerald-500"></div>
              <div className="flex flex-col items-center text-center space-y-6">
                <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500"><Sparkles className="w-8 h-8" /></div>
                <div className="space-y-2"><h3 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">Optimisation IA</h3><p className="text-slate-500 text-sm leading-relaxed">L'IA va corriger les fautes sans modifier le sens de vos phrases.</p></div>
                <div className="w-full grid grid-cols-2 gap-4"><button onClick={() => setIsAIConfirmOpen(false)} className="py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase text-xs">Annuler</button><button onClick={handleAIRefine} className="py-4 bg-emerald-500 text-white rounded-2xl font-black uppercase text-xs shadow-lg shadow-emerald-100">Lancer</button></div>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Success Save Notification */}
        {isSaveModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-slate-900/70 backdrop-blur-md animate-in fade-in duration-300">
            <div className="bg-white rounded-[3rem] w-full max-w-xl p-12 relative overflow-hidden shadow-2xl border border-white/20">
               <div className="absolute top-0 left-0 w-full h-2 bg-emerald-500"></div>
               <button onClick={() => setIsSaveModalOpen(false)} className="absolute top-6 right-6 p-2 text-slate-300 hover:text-slate-600 transition-colors"><X className="w-6 h-6" /></button>
               <div className="flex flex-col items-center text-center space-y-8">
                 <div className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-500 animate-bounce"><CheckCircle2 className="w-12 h-12" /></div>
                 <h3 className="text-3xl font-black text-slate-800 uppercase tracking-tighter">PLANNING ARCHIVÉ !</h3>
                 <div className="w-full grid grid-cols-2 gap-6">
                   <button onClick={() => exportSingleJPG(homework)} className="flex flex-col items-center gap-3 p-8 bg-slate-50 hover:bg-emerald-50 rounded-[2rem] border border-slate-100 transition-all group active:scale-95"><ImageIcon className="w-8 h-8 text-emerald-500 group-hover:scale-110 transition-transform" /><span className="text-[10px] font-black uppercase text-slate-400">Image JPG HD</span></button>
                   <button onClick={() => exportSinglePDF(homework)} className="flex flex-col items-center gap-3 p-8 bg-slate-50 hover:bg-sky-50 rounded-[2rem] border border-slate-100 transition-all group active:scale-95"><FileText className="w-8 h-8 text-sky-500 group-hover:scale-110 transition-transform" /><span className="text-[10px] font-black uppercase text-slate-400">Document PDF</span></button>
                 </div>
                 <button onClick={() => { resetForm(); setIsSaveModalOpen(false); }} className="w-full py-5 bg-slate-800 text-white rounded-2xl font-black uppercase text-xs flex items-center justify-center gap-3 shadow-xl shadow-slate-200 hover:bg-black transition-all"><Plus className="w-5 h-5" /> Nouveau Planning</button>
               </div>
            </div>
          </div>
        )}

        {/* Home View */}
        {activeView === 'home' && (
          <>
            <header className="bg-white gsb-shadow rounded-[2rem] p-8 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-6"><div className="bg-sky-500 p-4 rounded-2xl shadow-lg shadow-sky-100"><Plus className="w-6 h-6 text-white" /></div><div><h2 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">SAISIE SEMAINE</h2><p className="text-sm text-slate-400 italic">Préparez les devoirs du lundi au vendredi</p></div></div>
              <div className="flex gap-4 w-full md:w-auto"><button onClick={requestSaveToHistory} className="flex-1 md:flex-none px-8 py-4 bg-sky-500 text-white rounded-2xl font-black uppercase text-xs flex items-center justify-center gap-3 shadow-lg shadow-sky-100 transition-all hover:bg-sky-600 active:scale-95"><Save className="w-5 h-5" /> Sauver & Archiver</button><button onClick={() => setIsResetModalOpen(true)} className="flex-1 md:flex-none px-8 py-4 bg-slate-100 text-slate-400 rounded-2xl font-black uppercase text-xs flex items-center justify-center gap-3 hover:text-red-500 transition-colors"><RefreshCw className="w-5 h-5" /> Vider</button></div>
            </header>
            
            <div className="grid grid-cols-12 gap-8">
              <div className="col-span-12 lg:col-span-8 space-y-8">
                {/* Configuration: Level & Week */}
                <div className="bg-white gsb-shadow rounded-[2.5rem] p-10 space-y-8">
                  <div className="space-y-4"><h3 className="text-xs font-black text-sky-500 uppercase flex items-center gap-2 tracking-widest"><Filter className="w-3 h-3" /> Sélection du Niveau</h3><div className="flex gap-2 flex-wrap">{LEVELS.map(lvl => <button key={lvl} onClick={() => setHomework(prev => ({...prev, level: lvl}))} className={`px-6 py-3 rounded-2xl font-black transition-all ${homework.level === lvl ? 'text-white shadow-xl scale-105' : 'bg-slate-50 text-slate-300'}`} style={{ backgroundColor: homework.level === lvl ? LEVEL_THEMES[lvl].main : undefined }}>{lvl}</button>)}</div></div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-slate-100"><div className="space-y-3"><label className="text-[10px) font-black text-slate-400 uppercase tracking-widest italic">Date de début (Lundi)</label><input type="date" onChange={(e) => setHomework(prev => ({...prev, weekRange: getFormattedWeekRange(e.target.value)}))} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 font-bold outline-none focus:ring-2 focus:ring-sky-500/20" /></div><div className="space-y-3"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest italic">Période calculée</label><div className="bg-emerald-50 border border-emerald-100 px-6 py-4 rounded-2xl text-emerald-600 font-black italic">{homework.weekRange || "Non définie"}</div></div></div>
                </div>

                {/* Saisie Journalière */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {DAYS.map(day => (
                    <div key={day} className="bg-white gsb-shadow rounded-[2.5rem] p-8 space-y-6">
                      <div className="flex justify-between items-center pb-4 border-b border-slate-50"><span className="font-black text-xl uppercase italic tracking-tighter" style={{ color: currentLevelTheme.main }}>{day}</span><Clock className="w-4 h-4 text-slate-200" /></div>
                      {DAILY_SUBJECTS.map(sub => (
                        <div key={`${day}-${sub}`} className="space-y-2 group">
                          <div className="flex justify-between items-center"><label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">{sub}</label><button onClick={() => clearFieldAndFocus('daily', day, sub)} className="p-1 text-slate-200 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 className="w-3 h-3" /></button></div>
                          <RichEditor ref={el => { if (el) editorRefs.current[`${day}-${sub}`] = el; }} value={homework.daily[day][sub]} onChange={val => setHomework(prev => ({...prev, daily: {...prev.daily, [day]: {...prev.daily[day], [sub]: val}}}))} placeholder={`${sub}...`} isArabic={sub === 'Arabe'} fontSize={homework.settings.fontSizes[sub]} onFontSizeChange={size => setHomework(prev => ({...prev, settings: {...prev.settings, fontSizes: {...prev.settings.fontSizes, [sub]: size}}}))} />
                        </div>
                      ))}
                    </div>
                  ))}
                  
                  {/* Saisie Hebdomadaire */}
                  <div className="bg-white gsb-shadow rounded-[2.5rem] p-8 space-y-6">
                    <div className="flex justify-between items-center pb-4 border-b border-slate-50"><span className="font-black text-xl uppercase italic tracking-tighter" style={{ color: currentLevelTheme.main }}>Hebdomadaire</span><Target className="w-4 h-4 text-slate-200" /></div>
                    {WEEKLY_SUBJECTS.map(sub => (
                      <div key={sub} className="space-y-2 group">
                        <div className="flex justify-between items-center"><label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">{sub}</label><button onClick={() => clearFieldAndFocus('weekly', sub)} className="p-1 text-slate-200 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 className="w-3 h-3" /></button></div>
                        <RichEditor ref={el => { if (el) editorRefs.current[sub] = el; }} value={homework.weekly[sub]} onChange={val => setHomework(prev => ({...prev, weekly: {...prev.weekly, [sub]: val}}))} placeholder={`${sub}...`} fontSize={homework.settings.fontSizes[sub]} onFontSizeChange={size => setHomework(prev => ({...prev, settings: {...prev.settings, fontSizes: {...prev.settings.fontSizes, [sub]: size}}}))} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Barre Latérale d'Actions */}
              <div className="col-span-12 lg:col-span-4 space-y-6">
                <div className="bg-white gsb-shadow rounded-[2.5rem] p-8 space-y-4 sticky top-8">
                  <h3 className="text-[10px] font-black uppercase text-slate-400 text-center tracking-widest mb-4">Pilotage Rapide</h3>
                  <button 
                    onClick={() => setIsAIConfirmOpen(true)} 
                    disabled={isRefining} 
                    className="w-full py-4 bg-emerald-500 text-white rounded-2xl font-black uppercase text-xs flex items-center justify-center gap-3 shadow-lg shadow-emerald-100 transition-all active:scale-95 disabled:opacity-50 hover:bg-emerald-600"
                  >
                    {isRefining ? <Loader2 className="w-5 h-5 animate-spin" /> : <Wand2 className="w-5 h-5" />} 
                    {isRefining ? "Analyse en cours..." : "Corriger (IA)"}
                  </button>
                  <div className="h-px bg-slate-50 my-2"></div>
                  <button onClick={() => exportSingleJPG(homework)} className="w-full py-4 bg-white border border-slate-100 text-slate-600 rounded-2xl font-black uppercase text-xs flex items-center justify-center gap-3 hover:bg-slate-50 transition-all active:scale-95 shadow-sm">
                    <ImageIcon className="w-5 h-5 text-emerald-500" /> Image JPG HD
                  </button>
                  <button onClick={() => exportSinglePDF(homework)} className="w-full py-4 bg-white border border-slate-100 text-slate-600 rounded-2xl font-black uppercase text-xs flex items-center justify-center gap-3 hover:bg-slate-50 transition-all active:scale-95 shadow-sm">
                    <Download className="w-5 h-5 text-sky-500" /> PDF A5 Imprimable
                  </button>
                </div>
              </div>
            </div>

            {/* Aperçu Final de la Table */}
            <section className="space-y-6 pt-10 border-t border-slate-200">
              <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tighter flex items-center gap-3"><Eye className="w-6 h-6 text-sky-500" /> APERÇU DE LA FICHE</h2>
              <div className="flex justify-center">
                <div ref={tableRef} className="bg-white p-2 w-full max-w-[1100px] gsb-shadow rounded-sm overflow-hidden" style={{ aspectRatio: '210 / 148' }}>
                  {/* Contenu de la table de planning */}
                  <div className="p-6 text-white flex justify-between items-center" style={{ backgroundColor: currentLevelTheme.main }}>
                    <div className="flex items-center gap-4">
                      <div className="bg-white p-1 rounded-lg w-14 h-14 flex items-center justify-center overflow-hidden">
                        <img src={LOGO_URL} alt="Logo" className="w-12 h-12 object-contain" crossOrigin="anonymous" onError={e => e.currentTarget.src = FALLBACK_LOGO} />
                      </div>
                      <div className="font-black italic text-2xl uppercase tracking-tighter">PLANNING DEVOIRS</div>
                    </div>
                    <div className="flex gap-4 items-center">
                      <span className="bg-white/20 px-4 py-1.5 rounded-full text-sm font-black uppercase">{homework.level}</span>
                      <span className="font-bold text-sky-50 text-sm uppercase">{homework.weekRange}</span>
                    </div>
                  </div>
                  <table className="w-full h-[calc(100%-210px)] border-collapse table-fixed">
                    <thead>
                      <tr className="bg-slate-100 text-slate-500 font-black uppercase italic text-[12px]">
                        <th className="p-3 border border-slate-200 w-[12%]"> JOUR </th>
                        <th className="p-3 border border-slate-200 w-[28%] text-left"> FRANÇAIS </th>
                        <th className="p-3 border border-slate-200 w-[28%] text-right"> ARABE </th>
                        <th className="p-3 border border-slate-200 w-[16%]"> ANGLAIS </th>
                        <th className="p-3 border border-slate-200 w-[16%]"> MATHS </th>
                      </tr>
                    </thead>
                    <tbody>
                      {DAYS.map((day, idx) => (
                        <tr key={day} className="h-1/5">
                          <td className="p-2 border border-slate-200 font-black text-center uppercase italic text-[12px]" style={{ backgroundColor: currentLevelTheme.light, color: currentLevelTheme.main }}>{day}</td>
                          <td className="p-4 border border-slate-200 align-top text-slate-700 font-bold italic leading-tight" style={{ fontSize: `${homework.settings.fontSizes['Français']}px` }} dangerouslySetInnerHTML={{ __html: homework.daily[day]['Français'] || "—" }} />
                          <td className="p-4 border border-slate-200 align-top text-slate-700 arabic-text text-right font-bold leading-relaxed" dir="rtl" style={{ fontSize: `${homework.settings.fontSizes['Arabe']}px` }} dangerouslySetInnerHTML={{ __html: homework.daily[day]['Arabe'] || "—" }} />
                          {idx === 0 && (<td rowSpan={5} className="p-4 border border-slate-200 align-middle text-center bg-slate-50/50 font-black uppercase italic" style={{ fontSize: `${homework.settings.fontSizes['Anglais']}px` }} dangerouslySetInnerHTML={{ __html: homework.weekly['Anglais'] || "..." }} />)}
                          {idx === 0 && (<td rowSpan={5} className="p-4 border border-slate-200 align-middle text-center bg-slate-50/50 font-black uppercase italic" style={{ fontSize: `${homework.settings.fontSizes['Maths']}px` }} dangerouslySetInnerHTML={{ __html: homework.weekly['Maths'] || "..." }} />)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="mt-8 flex justify-end px-12">
                    <div className="text-right w-64">
                      <p className="text-[10px] font-black uppercase text-slate-400 mb-8 tracking-widest italic">Visa de la direction</p>
                      <div className="w-full border-b border-slate-200"></div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* --- ARCHIVES VIEW --- */}
        {activeView === 'archives' && (
          <section className="space-y-8 animate-in fade-in duration-500">
            <header className="bg-white gsb-shadow rounded-[2rem] p-8 flex items-center justify-between">
              <div className="flex items-center gap-6">
                <div className="bg-amber-500 p-4 rounded-2xl"><Archive className="w-6 h-6 text-white" /></div>
                <div>
                  <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">ARCHIVES GLOBALES</h2>
                  <p className="text-sm text-slate-400 italic">Historique synchronisé dans le Cloud</p>
                </div>
              </div>
              <div className="relative w-96">
                <Search className="w-5 h-5 absolute left-5 top-1/2 -translate-y-1/2 text-slate-300" />
                <input type="text" placeholder="Filtrer par niveau ou période..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-14 pr-6 py-4 outline-none focus:ring-2 focus:ring-amber-500/20 transition-all font-medium" />
              </div>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredHistory.length > 0 ? filteredHistory.map(item => (
                <div key={item.id} className="bg-white gsb-shadow rounded-[2rem] overflow-hidden border border-slate-50 p-6 space-y-4 cursor-pointer hover:scale-[1.02] active:scale-[0.98] transition-all group" onClick={() => { setHomework(item); setActiveView('home'); }}>
                  <div className="flex justify-between items-center">
                    <span className="px-4 py-1.5 rounded-full text-[10px] font-black uppercase text-white shadow-sm" style={{ backgroundColor: LEVEL_THEMES[item.level]?.main }}>{item.level}</span>
                    <button onClick={(e) => { e.stopPropagation(); deleteFromHistory(item.id); }} className="p-2 bg-red-50 text-red-400 rounded-xl hover:bg-red-500 hover:text-white transition-all opacity-0 group-hover:opacity-100"><Trash2 className="w-4 h-4" /></button>
                  </div>
                  <h4 className="font-black text-slate-800 text-lg leading-tight">{item.weekRange}</h4>
                  <div className="flex items-center gap-2 text-slate-400 text-[10px] font-bold uppercase tracking-widest"><Clock className="w-3 h-3" /> Mis à jour le {new Date(parseInt(item.id)).toLocaleDateString()}</div>
                </div>
              )) : (
                <div className="col-span-full py-20 bg-slate-50 rounded-[3rem] border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 gap-4">
                  <Archive className="w-12 h-12 opacity-20" />
                  <p className="font-black uppercase text-[10px] tracking-widest italic">Aucune archive disponible</p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Other Sections */}
        {activeView === 'settings' && renderSettings()}
        {activeView === 'teacher' && renderTeacherDashboard()}
        {activeView === 'parent' && renderParentSpace()}
        {activeView === 'notice-generator' && renderNoticeGenerator()}

        {/* Global Print Targets (Hidden) */}
        <div style={{ position: 'absolute', top: '-9999px', left: '-9999px' }}>
           {history.map(item => <PrintableHomeworkTable key={item.id} homework={item} ref={el => { if (el) hiddenTableRefs.current[item.id] = el; }} />)}
           <PrintableHomeworkTable homework={homework} ref={tableRef} />
        </div>
      </main>
    </div>
  );
};

export default App;
