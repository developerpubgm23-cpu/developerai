import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  MessageSquare, 
  Image as ImageIcon, 
  Code, 
  Globe, 
  BarChart2, 
  Video, 
  Music, 
  Languages,
  ChevronLeft,
  ChevronRight,
  Menu,
  Sparkles,
  Bot,
  LogIn,
  Layers,
  FileSearch,
  Paintbrush,
  CreditCard,
  User as UserIcon,
  LogOut,
  Send as LucideSend,
  Settings,
  Moon,
  HelpCircle,
  Book,
  Users,
  Home,
  Link,
  ChevronRight as ChevronRightIcon
} from 'lucide-react';
import { ViewType } from '../types';
import { BackgroundGradientAnimation } from './BackgroundGradientAnimation';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import ZetAILogo from './ZetAILogo';

import { auth } from '../lib/firebase';
import { signOut } from 'firebase/auth';

const PRELOADED_VIDEOS = [
  {
    id: 'space',
    name: 'Kosmik Tumanlik',
    url: 'https://assets.mixkit.co/videos/preview/mixkit-nebula-in-outer-space-42616-large.mp4',
    thumbnail: 'bg-indigo-950',
  },
  {
    id: 'rain',
    name: 'Shinam Yomg\'ir',
    url: 'https://assets.mixkit.co/videos/preview/mixkit-rain-drops-on-a-window-at-night-42603-large.mp4',
    thumbnail: 'bg-slate-900',
  },
  {
    id: 'cyber',
    name: 'Kiberpank neon',
    url: 'https://assets.mixkit.co/videos/preview/mixkit-cyberpunk-city-street-with-neon-lights-at-night-42618-large.mp4',
    thumbnail: 'bg-zinc-900',
  },
  {
    id: 'liquid',
    name: 'Suyuq gradient',
    url: 'https://assets.mixkit.co/videos/preview/mixkit-liquid-gradient-smooth-loop-animation-43301-large.mp4',
    thumbnail: 'bg-purple-900',
  },
  {
    id: 'sea',
    name: 'Orasta Dengiz',
    url: 'https://assets.mixkit.co/videos/preview/mixkit-sea-waves-with-foam-42607-large.mp4',
    thumbnail: 'bg-blue-950',
  },
];

interface LayoutProps {
  children: React.ReactNode;
  activeView: ViewType;
  onViewChange: (view: ViewType) => void;
  user?: any;
}

export default function Layout({ children, activeView, onViewChange, user }: LayoutProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMuvofiqOpen, setIsMuvofiqOpen] = useState(false);
  const [isLanguageOpen, setIsLanguageOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState<'uz' | 'en' | 'ru'>(() => {
    return (localStorage.getItem('dev_ai_lang') as any) || 'uz';
  });

  const handleLangChange = (lang: 'uz' | 'en' | 'ru') => {
    setCurrentLang(lang);
    localStorage.setItem('dev_ai_lang', lang);
    window.dispatchEvent(new Event('dev_ai_lang_changed'));
  };
  const [recentChats, setRecentChats] = useState<any[]>([]);
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>(() => {
    return (localStorage.getItem('theme') as any) || 'light';
  });

  const [bgType, setBgType] = useState<'gradient' | 'video'>(() => {
    return (localStorage.getItem('dev_ai_bg_type') as 'gradient' | 'video') || 'gradient';
  });
  const [bgVideoUrl, setBgVideoUrl] = useState<string>(() => {
    return localStorage.getItem('dev_ai_bg_video_url') || 'https://assets.mixkit.co/videos/preview/mixkit-nebula-in-outer-space-42616-large.mp4';
  });
  const [bgVideoBlur, setBgVideoBlur] = useState<number>(() => {
    const val = localStorage.getItem('dev_ai_bg_video_blur');
    return val !== null ? parseInt(val) : 8;
  });
  const [bgVideoOpacity, setBgVideoOpacity] = useState<number>(() => {
    const val = localStorage.getItem('dev_ai_bg_video_opacity');
    return val !== null ? parseInt(val) : 35;
  });
  const [customVideoUrlText, setCustomVideoUrlText] = useState('');
  const [showCustomUrlInput, setShowCustomUrlInput] = useState(false);

  const handleBgTypeChange = (type: 'gradient' | 'video') => {
    setBgType(type);
    localStorage.setItem('dev_ai_bg_type', type);
  };

  const handleBgVideoUrlChange = (url: string) => {
    setBgVideoUrl(url);
    localStorage.setItem('dev_ai_bg_video_url', url);
  };

  const handleBgVideoBlurChange = (blur: number) => {
    setBgVideoBlur(blur);
    localStorage.setItem('dev_ai_bg_video_blur', blur.toString());
  };

  const handleBgVideoOpacityChange = (opacity: number) => {
    setBgVideoOpacity(opacity);
    localStorage.setItem('dev_ai_bg_video_opacity', opacity.toString());
  };

  const loadRecentChats = () => {
    const saved = localStorage.getItem('dev_ai_conversations');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setRecentChats(parsed);
      } catch (e) {
        console.error('Error loading sidebar chat logs:', e);
      }
    } else {
      setRecentChats([]);
    }
  };

  React.useEffect(() => {
    loadRecentChats();
    const handleUpdate = () => {
      loadRecentChats();
    };
    window.addEventListener('dev_ai_conversations_updated', handleUpdate);
    return () => {
      window.removeEventListener('dev_ai_conversations_updated', handleUpdate);
    };
  }, []);

  // Sync theme with document element on mount and state change
  React.useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const handleSelectChat = (chat: any) => {
    localStorage.setItem('dev_ai_active_conv_id_' + chat.type, chat.id);
    onViewChange(chat.type as ViewType);
    // Dispatch custom event to notify listeners asynchronously to prevent React state clashing in renders
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('dev_ai_conv_changed', {
        detail: { id: chat.id, type: chat.type, messages: chat.messages }
      }));
    }, 0);
  };

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    const root = window.document.documentElement;
    if (newTheme === 'dark' || (newTheme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  };

  const toggleUserMenu = () => {
    setIsUserMenuOpen(!isUserMenuOpen);
    setIsMuvofiqOpen(false); // close submenu as well
  };

  const menuItems = [
    { id: 'chat', label: currentLang === 'en' ? 'Home' : currentLang === 'ru' ? 'Главная' : 'Bosh sahifa', icon: Home },
    { id: 'browser', label: currentLang === 'en' ? 'Browser' : currentLang === 'ru' ? 'Браузер' : 'Brauzer', icon: Globe },
    { 
      id: 'connectors', 
      label: currentLang === 'en' ? 'Connectors' : currentLang === 'ru' ? 'Коннекторы' : 'Connectors', 
      icon: Link, 
      onClick: () => {
        localStorage.setItem('profile_active_tab', 'connectors');
        window.dispatchEvent(new Event('profile_active_tab_changed'));
        onViewChange('profile');
      }
    },
    { id: 'code', label: currentLang === 'en' ? 'Code' : currentLang === 'ru' ? 'Код' : 'Kod', icon: Code },
    { id: 'video', label: currentLang === 'en' ? 'Make video' : currentLang === 'ru' ? 'Создать видео' : 'Video yaratish', icon: Video },
    { id: 'pricing', label: currentLang === 'en' ? 'Subscription' : currentLang === 'ru' ? 'Подписка' : 'Obuna', icon: CreditCard },
  ];

  return (
    <div className="flex h-screen w-full bg-transparent overflow-hidden">
      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: activeView === 'profile' ? 0 : (isCollapsed ? 84 : 280) }}
        className={`relative flex flex-col glass-dark h-full z-50 overflow-hidden bg-white shadow-sm ${activeView === 'profile' ? 'border-r-0' : 'border-r border-gray-100'}`}
      >
        {/* Header */}
        <div className="flex h-14 items-center px-6 shrink-0 justify-between border-b border-gray-50 bg-gray-50/20">
          <div className="flex items-center gap-2 overflow-hidden">
            <ZetAILogo size={28} showText={!isCollapsed} />
          </div>
          <button 
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-gray-100 text-gray-400 transition-colors"
          >
            {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-3 flex flex-col min-h-0 overflow-hidden select-none">
          <div className="space-y-0.5 shrink-0">
            {menuItems.map((item) => {
              const isActive = item.id === 'connectors'
                ? (activeView === 'profile' && localStorage.getItem('profile_active_tab') === 'connectors')
                : (activeView === item.id);

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.onClick) {
                      item.onClick();
                    } else {
                      onViewChange(item.id as ViewType);
                    }
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 transition-all duration-150 group ${
                    isActive 
                      ? 'bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 shadow-sm border border-blue-100/30 dark:border-blue-900/30' 
                      : 'text-gray-500 hover:bg-gray-50 dark:hover:bg-zinc-800/40 hover:text-gray-900 dark:hover:text-zinc-100'
                  }`}
                  title={isCollapsed ? item.label : ''}
                >
                  <item.icon size={13} className={isActive ? 'text-blue-600 dark:text-blue-400' : 'group-hover:scale-105 transition-transform text-gray-400'} />
                  {!isCollapsed && (
                    <span className="font-bold text-[11px] whitespace-nowrap tracking-wide">
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Suxbatlar Tarixi Section below menus */}
          {!isCollapsed && (
            <div className="pt-3.5 border-t border-gray-100/80 dark:border-zinc-800/80 mt-3 flex-1 flex flex-col min-h-0">
              <h4 className="px-2 pb-1.5 text-[9px] font-black uppercase tracking-[0.15em] text-gray-400 dark:text-zinc-500 opacity-90 flex items-center gap-1 select-none">
                <MessageSquare size={11} className="text-gray-400" />
                {currentLang === 'en' ? 'Chat history' : currentLang === 'ru' ? 'История чатов' : 'Suhbatlar tarixi'}
              </h4>
              <div className="flex-1 overflow-y-auto space-y-0.5 px-0.5 scrollbar-hide">
                {recentChats.length > 0 ? (
                  recentChats.slice(0, 15).map((chat) => (
                    <button
                      key={chat.id}
                      onClick={() => handleSelectChat(chat)}
                      className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[11px] text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800/40 hover:text-gray-900 dark:hover:text-zinc-150 truncate transition-all duration-150"
                      title={chat.title}
                    >
                      <span className="shrink-0 text-[7.5px] font-mono tracking-tighter bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-500 dark:text-zinc-400 px-1 py-0.5 rounded uppercase font-bold transform select-none">
                        {chat.type === 'chat' ? 'CHAT' : chat.type === 'code' ? 'KOD' : chat.type === 'code-edit' ? 'TUZ' : 'TAHL'}
                      </span>
                      <span className="truncate flex-1 font-semibold">{chat.title}</span>
                    </button>
                  ))
                ) : (
                  <div className="px-2 py-4 text-center text-[11px] text-gray-400 dark:text-zinc-505 italic">
                    {currentLang === 'en' ? 'No chats available' : currentLang === 'ru' ? 'История пуста' : 'Suhbatlar mavjud emas'}
                  </div>
                )}
              </div>
            </div>
          )}
        </nav>

        {/* Bottom Actions */}
        <div className="p-4 space-y-2 border-t border-gray-100">
           {user && (
             <div className="relative">
               <div 
                 onClick={toggleUserMenu}
                 className={`flex items-center gap-3 p-2 rounded-xl border border-gray-50 bg-white hover:bg-gray-50 transition-colors cursor-pointer group ${isCollapsed ? 'justify-center' : ''}`}
               >
                 <Avatar className="h-9 w-9 ring-2 ring-blue-50 group-hover:ring-blue-100 transition-all">
                   {user.photoURL ? (
                     <AvatarImage src={user.photoURL} alt={user.displayName || 'User'} />
                   ) : (
                    <AvatarFallback className="bg-blue-600 text-white font-bold text-xs uppercase">
                      {(user.displayName || user.email || 'U')[0]}
                    </AvatarFallback>
                   )}
                 </Avatar>
                 {!isCollapsed && (
                   <div className="flex-1 min-w-0 pr-2">
                     <p className="text-sm font-bold text-gray-900 truncate">{user.displayName || user.email?.split('@')[0]}</p>
                     <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
                   </div>
                 )}
               </div>

               {/* Dropdown Menu */}
               <AnimatePresence>
                 {isUserMenuOpen && (
                   <>
                     {/* Backdrop to close menu */}
                     <div 
                       className="fixed inset-0 z-40" 
                       onClick={() => setIsUserMenuOpen(false)}
                     />
                     
                     <motion.div
                       initial={{ opacity: 0, scale: 0.95, y: isCollapsed ? 0 : 10 }}
                       animate={{ opacity: 1, scale: 1, y: 0 }}
                       exit={{ opacity: 0, scale: 0.95, y: 10 }}
                       className={`absolute ${isCollapsed ? 'left-full ml-4 bottom-0' : 'bottom-full mb-3 left-0 right-0'} z-50 bg-white rounded-2xl shadow-2xl border border-gray-100 py-2 min-w-[240px]`}
                     >
                       {/* User Header in Menu (Optional version matching image) */}
                       <div className="px-4 py-3 border-b border-gray-50 mb-1">
                         <div className="flex items-center gap-3">
                           <Avatar className="h-10 w-10">
                             {user.photoURL ? (
                               <AvatarImage src={user.photoURL} alt={user.displayName || 'User'} />
                             ) : (
                              <AvatarFallback className="bg-blue-100 text-blue-700 font-bold">
                                {(user.displayName || user.email || 'U')[0]}
                              </AvatarFallback>
                             )}
                           </Avatar>
                           <div className="flex-1 min-w-0">
                             <p className="text-sm font-bold text-gray-900 truncate">{user.displayName || user.email?.split('@')[0]}</p>
                             <p className="text-[11px] text-gray-400 truncate">{user.email}</p>
                           </div>
                         </div>
                       </div>

                        <div className="px-1.5 space-y-0.5">
                          <button 
                            onClick={() => {
                              onViewChange('profile');
                              setIsUserMenuOpen(false);
                            }}
                            className={`flex w-full items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors ${activeView === 'profile' ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                          >
                            <UserIcon size={18} className={activeView === 'profile' ? 'text-blue-600' : 'text-gray-400'} />
                            <span className="flex-1 text-left">{currentLang === 'en' ? 'Profile' : currentLang === 'ru' ? 'Профиль' : 'Profil'}</span>
                          </button>
                          <button 
                            onClick={() => {
                              onViewChange('profile');
                              setIsUserMenuOpen(false);
                            }}
                            className="flex w-full items-center gap-3 px-3 py-2 rounded-xl text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
                          >
                            <Settings size={18} className="text-gray-400" />
                            <span className="flex-1 text-left">{currentLang === 'en' ? 'Settings' : currentLang === 'ru' ? 'Настройки' : 'Sozlamalar'}</span>
                            <span className="text-[10px] text-gray-300 font-medium">Ctrl .</span>
                          </button>
                        </div>

                        <div className="my-1 border-t border-gray-50 mx-1.5" />

                        <div className="px-1.5 space-y-0.5 relative">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsMuvofiqOpen(!isMuvofiqOpen);
                            }}
                            className={`flex w-full items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors ${isMuvofiqOpen ? 'bg-blue-50 text-blue-700 font-bold' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                          >
                            <Moon size={18} className={isMuvofiqOpen ? 'text-blue-600' : 'text-gray-400'} />
                            <span className="flex-1 text-left">{currentLang === 'en' ? 'Appearance' : currentLang === 'ru' ? 'Оформление' : 'Muvofiq ko\'rinish'}</span>
                            <ChevronRightIcon size={14} className={`text-gray-400 transition-transform duration-200 ${isMuvofiqOpen ? 'rotate-90 text-blue-600' : ''}`} />
                          </button>

                          {/* Embedded vertical accordion to prevent visual clipping */}
                          <AnimatePresence>
                            {isMuvofiqOpen && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden bg-gray-50/80 rounded-xl border border-gray-100/50 p-3 my-1 space-y-3.5 text-left"
                              >
                                <div className="space-y-4">
                                  {/* Background block */}
                                  <div className="space-y-2.5">
                                    <h4 className="text-[10px] font-extrabold text-gray-400 dark:text-zinc-550 uppercase tracking-widest">{currentLang === 'en' ? 'Background Aspect' : currentLang === 'ru' ? 'Фоновое оформление' : 'Muvofiq Fon'}</h4>
                                    <div className="grid grid-cols-2 gap-1 p-0.5 bg-gray-150/40 dark:bg-zinc-900 rounded-lg border border-gray-200/40 dark:border-zinc-800">
                                      <button
                                        type="button"
                                        onClick={() => handleBgTypeChange('gradient')}
                                        className={`py-1 px-2 rounded-md text-[10px] font-bold transition-all text-center ${
                                          bgType === 'gradient'
                                            ? 'bg-white dark:bg-zinc-800 text-blue-600 dark:text-zinc-100 shadow-sm'
                                            : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200'
                                        }`}
                                      >
                                        Gradient
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleBgTypeChange('video')}
                                        className={`py-1 px-2 rounded-md text-[10px] font-bold transition-all text-center ${
                                          bgType === 'video'
                                            ? 'bg-white dark:bg-zinc-800 text-blue-600 dark:text-zinc-100 shadow-sm'
                                            : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200'
                                        }`}
                                      >
                                        Video (MP4)
                                      </button>
                                    </div>

                                    {bgType === 'gradient' && (
                                      <div className="flex gap-2">
                                        <div className="relative group cursor-pointer border border-blue-500 rounded-lg p-0.5 shadow-sm">
                                          <div className="w-12 h-6 bg-gradient-to-tr from-pink-400 via-sky-300 to-indigo-500 rounded" />
                                        </div>
                                        <span className="text-[10px] text-gray-450 dark:text-zinc-450 font-medium self-center">{currentLang === 'en' ? 'Active animated gradient' : currentLang === 'ru' ? 'Активный анимированный градиент' : 'Faol animatsiyali gradient'}</span>
                                      </div>
                                    )}

                                    {bgType === 'video' && (
                                      <div className="space-y-2.5 pt-0.5">
                                        {/* Video picker dots/circles */}
                                        <div className="grid grid-cols-5 gap-1">
                                          {PRELOADED_VIDEOS.map((vid) => {
                                            const isSelected = bgVideoUrl === vid.url;
                                            return (
                                              <button
                                                key={vid.id}
                                                type="button"
                                                onClick={() => handleBgVideoUrlChange(vid.url)}
                                                className={`h-7 rounded transition-all border ${
                                                  isSelected
                                                    ? 'border-blue-500 dark:border-blue-400 ring-1 ring-blue-500/25 shadow-sm'
                                                    : 'border-transparent hover:border-gray-300 dark:hover:border-zinc-700'
                                                } ${vid.thumbnail} flex items-center justify-center`}
                                                title={vid.name}
                                              >
                                                {isSelected && <span className="text-white text-[9px] font-bold">✓</span>}
                                              </button>
                                            );
                                          })}
                                        </div>

                                        {/* Custom video link box */}
                                        <div className="space-y-1">
                                          {!showCustomUrlInput ? (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setShowCustomUrlInput(true);
                                                setCustomVideoUrlText(bgVideoUrl);
                                              }}
                                              className="w-full text-left py-1 px-2 border border-dashed border-gray-200 dark:border-zinc-800 rounded hover:border-blue-500 hover:bg-white dark:hover:bg-zinc-900/40 text-[9px] font-bold text-gray-500 dark:text-zinc-400 hover:text-blue-600 transition-all flex items-center justify-between"
                                            >
                                              <span>{currentLang === 'en' ? 'Your video (.mp4)' : currentLang === 'ru' ? 'Свое видео (.mp4)' : "O'z videongiz (.mp4)"}</span>
                                              <span className="text-[8px] underline uppercase">{currentLang === 'en' ? 'Enter' : currentLang === 'ru' ? 'Ввод' : 'Kiritish'}</span>
                                            </button>
                                          ) : (
                                            <div className="space-y-1.5 bg-white dark:bg-zinc-900 border border-gray-200/50 dark:border-zinc-800 p-1.5 rounded">
                                              <input
                                                type="text"
                                                placeholder="Direct .mp4 URL (e.g. https://...)"
                                                value={customVideoUrlText}
                                                onChange={(e) => setCustomVideoUrlText(e.target.value)}
                                                className="w-full px-1.5 py-1 bg-gray-50 dark:bg-zinc-950 border border-gray-200 dark:border-zinc-800 text-[9px] rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                                              />
                                              <div className="flex justify-end gap-1.5 pt-0.5">
                                                <button
                                                  type="button"
                                                  onClick={() => setShowCustomUrlInput(false)}
                                                  className="px-1.5 py-0.5 text-[8px] font-medium text-gray-500"
                                                >
                                                  {currentLang === 'en' ? 'Close' : currentLang === 'ru' ? 'Закрыть' : 'Yopish'}
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    if (customVideoUrlText.trim()) {
                                                      handleBgVideoUrlChange(customVideoUrlText.trim());
                                                    }
                                                    setShowCustomUrlInput(false);
                                                  }}
                                                  className="px-1.5 py-0.5 text-[8px] font-bold bg-blue-500 text-white rounded hover:bg-blue-600"
                                                >
                                                  {currentLang === 'en' ? 'Save' : currentLang === 'ru' ? 'Сохранить' : 'Saqlash'}
                                                </button>
                                              </div>
                                            </div>
                                          )}
                                        </div>

                                        {/* Blur amount */}
                                        <div className="space-y-1">
                                          <div className="flex justify-between items-center text-[9px] font-bold text-gray-400 dark:text-zinc-500">
                                            <span>{currentLang === 'en' ? 'BLUR' : currentLang === 'ru' ? 'РАЗМЫТИЕ' : 'XIRALASHTIRISH'} (Blur)</span>
                                            <span className="font-mono text-gray-600 dark:text-zinc-300">{bgVideoBlur}px</span>
                                          </div>
                                          <div className="flex gap-1">
                                            {[0, 4, 8, 12, 16].map((b) => (
                                              <button
                                                key={b}
                                                type="button"
                                                onClick={() => handleBgVideoBlurChange(b)}
                                                className={`flex-1 py-0.5 border text-[9px] font-bold rounded transition-colors ${
                                                  bgVideoBlur === b
                                                    ? 'bg-blue-50 border-blue-200 text-blue-600 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-100 shadow-sm'
                                                    : 'bg-transparent border-gray-100/60 dark:border-zinc-850 hover:bg-white text-gray-400 hover:text-gray-600 dark:text-zinc-500 dark:hover:text-zinc-300'
                                                }`}
                                              >
                                                {b === 0 ? (currentLang === 'en' ? 'None' : currentLang === 'ru' ? 'Нет' : 'Yo\'q') : `${b}px`}
                                              </button>
                                            ))}
                                          </div>
                                        </div>

                                        {/* Opacity amount */}
                                        <div className="space-y-1">
                                          <div className="flex justify-between items-center text-[9px] font-bold text-gray-400 dark:text-zinc-500">
                                            <span>{currentLang === 'en' ? 'OPACITY' : currentLang === 'ru' ? 'ЯРКОСТЬ' : 'YORQINLIK'} (Opacity)</span>
                                            <span className="font-mono text-gray-600 dark:text-zinc-300">{bgVideoOpacity}%</span>
                                          </div>
                                          <div className="flex gap-1">
                                            {[10, 20, 35, 50, 75].map((op) => (
                                              <button
                                                key={op}
                                                type="button"
                                                onClick={() => handleBgVideoOpacityChange(op)}
                                                className={`flex-1 py-0.5 border text-[9px] font-bold rounded transition-colors ${
                                                  bgVideoOpacity === op
                                                    ? 'bg-blue-50 border-blue-200 text-blue-600 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-100 shadow-sm'
                                                    : 'bg-transparent border-gray-100/60 dark:border-zinc-850 hover:bg-white text-gray-400 hover:text-gray-600 dark:text-zinc-500 dark:hover:text-zinc-300'
                                                }`}
                                              >
                                                {op}%
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>

                                  <div className="border-t border-gray-200/55" />

                                  {/* Theme list */}
                                  <div className="space-y-1">
                                    <h4 className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-1.5">
                                      {currentLang === 'en' ? 'Theme' : currentLang === 'ru' ? 'Тема оформления' : 'Mavzu (Theme)'}
                                    </h4>
                                    
                                    <button 
                                      onClick={() => handleThemeChange('light')}
                                      className={`w-full flex items-center justify-between px-2 py-1.5 text-xs rounded-lg transition-colors ${theme === 'light' ? 'bg-white text-blue-600 font-bold shadow-sm' : 'text-gray-600 hover:bg-white/50'}`}
                                    >
                                      <span>{currentLang === 'en' ? 'Light' : currentLang === 'ru' ? 'Светлая' : "Yorug' (Light)"}</span>
                                      {theme === 'light' && <span className="text-blue-600 text-xs font-bold">✓</span>}
                                    </button>

                                    <button 
                                      onClick={() => handleThemeChange('dark')}
                                      className={`w-full flex items-center justify-between px-2 py-1.5 text-xs rounded-lg transition-colors ${theme === 'dark' ? 'bg-white text-blue-600 font-bold shadow-sm' : 'text-gray-600 hover:bg-white/50'}`}
                                    >
                                      <span>{currentLang === 'en' ? 'Dark' : currentLang === 'ru' ? 'Темная' : "Tungi (Dark)"}</span>
                                      {theme === 'dark' && <span className="text-blue-600 text-xs font-bold">✓</span>}
                                    </button>

                                    <button 
                                      onClick={() => handleThemeChange('system')}
                                      className={`w-full flex items-center justify-between px-2 py-1.5 text-xs rounded-lg transition-colors ${theme === 'system' ? 'bg-white text-blue-600 font-bold shadow-sm' : 'text-gray-600 hover:bg-white/50'}`}
                                    >
                                      <span>{currentLang === 'en' ? 'System' : currentLang === 'ru' ? 'Системная' : "Tizim (System)"}</span>
                                      {theme === 'system' && <span className="text-blue-600 text-xs font-bold">✓</span>}
                                    </button>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* Language selector option */}
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsLanguageOpen(!isLanguageOpen);
                            }}
                            className={`flex w-full items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors ${isLanguageOpen ? 'bg-blue-50 text-blue-700 font-bold' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                          >
                            <Languages size={18} className={isLanguageOpen ? 'text-blue-600' : 'text-gray-400'} />
                            <span className="flex-1 text-left">{currentLang === 'en' ? 'System language' : currentLang === 'ru' ? 'Язык системы' : 'Tizim tili'}</span>
                            <span className="text-[10px] text-gray-500 font-mono font-black uppercase bg-gray-100 border border-gray-200 px-1.5 py-0.5 rounded shrink-0 select-none">
                              {currentLang}
                            </span>
                            <ChevronRightIcon size={14} className={`text-gray-400 transition-transform duration-200 ${isLanguageOpen ? 'rotate-90 text-blue-600' : ''}`} />
                          </button>

                          <AnimatePresence>
                            {isLanguageOpen && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden bg-gray-50/80 rounded-xl border border-gray-100/50 p-3 my-1 space-y-2 text-left"
                              >
                                <div className="space-y-1">
                                  <button 
                                    onClick={() => handleLangChange('uz')}
                                    className={`w-full flex items-center justify-between px-2 py-1.5 text-xs rounded-lg transition-colors ${currentLang === 'uz' ? 'bg-white text-blue-600 font-bold shadow-sm border border-blue-100/30' : 'text-gray-600 hover:bg-white/50'}`}
                                  >
                                    <span className="flex items-center gap-1.5">🇺🇿 <span>O'zbekcha</span></span>
                                    {currentLang === 'uz' && <span className="text-blue-600 text-xs font-bold">✓</span>}
                                  </button>
                                  <button 
                                    onClick={() => handleLangChange('en')}
                                    className={`w-full flex items-center justify-between px-2 py-1.5 text-xs rounded-lg transition-colors ${currentLang === 'en' ? 'bg-white text-blue-600 font-bold shadow-sm border border-blue-100/30' : 'text-gray-600 hover:bg-white/50'}`}
                                  >
                                    <span className="flex items-center gap-1.5">🇺🇸 <span>English</span></span>
                                    {currentLang === 'en' && <span className="text-blue-600 text-xs font-bold">✓</span>}
                                  </button>
                                  <button 
                                    onClick={() => handleLangChange('ru')}
                                    className={`w-full flex items-center justify-between px-2 py-1.5 text-xs rounded-lg transition-colors ${currentLang === 'ru' ? 'bg-white text-blue-600 font-bold shadow-sm border border-blue-100/30' : 'text-gray-600 hover:bg-white/50'}`}
                                  >
                                    <span className="flex items-center gap-1.5">🇷🇺 <span>Русский</span></span>
                                    {currentLang === 'ru' && <span className="text-blue-600 text-xs font-bold">✓</span>}
                                  </button>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                        
                        <div className="px-1.5 space-y-0.5">
                          <button className="flex w-full items-center gap-3 px-3 py-2 rounded-xl text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors">
                            <HelpCircle size={18} className="text-gray-400" />
                            <span className="flex-1 text-left">{currentLang === 'en' ? 'Help' : currentLang === 'ru' ? 'Помощь' : 'Yordam'}</span>
                            <ChevronRightIcon size={14} className="text-gray-300" />
                          </button>
                        </div>

                       <div className="my-1 border-t border-gray-50 mx-1.5" />

                       <div className="px-1.5">
                         <button 
                           onClick={() => signOut(auth)}
                           className="flex w-full items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-red-500 hover:bg-red-50 transition-colors font-medium"
                         >
                           <LogOut size={18} />
                           <span className="flex-1 text-left">{currentLang === 'en' ? 'Sign out' : currentLang === 'ru' ? 'Выйти' : 'Chiqish'}</span>
                         </button>
                       </div>
                     </motion.div>
                   </>
                 )}
               </AnimatePresence>
             </div>
           )}
           {!isCollapsed && !user && (
             <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 px-4 py-3 text-white transition-all hover:bg-gray-800 shadow-md">
               <LogIn size={18} />
               <span className="text-sm font-bold">{currentLang === 'en' ? 'Sign in' : currentLang === 'ru' ? 'Войти' : 'Kirish'}</span>
             </button>
           )}
           {isCollapsed && (
             <button className="flex h-12 w-full items-center justify-center rounded-xl bg-gray-900 text-white hover:bg-gray-800 shadow-lg">
               <LogIn size={20} />
             </button>
           )}
           <a 
            href="https://t.me/developerairobot" 
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center gap-3 rounded-xl border border-gray-200 px-4 py-2.5 text-gray-500 transition-all hover:bg-gray-50 hover:text-gray-900 ${isCollapsed ? 'justify-center px-0' : ''}`}
          >
            <LucideSend size={18} />
            {!isCollapsed && <span className="text-xs font-bold uppercase tracking-widest">Telegram Bot</span>}
          </a>
        </div>
      </motion.aside>

      {/* Main Content Area */}
      <main className="relative flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-[#030303]">
        {bgType === 'gradient' ? (
          <BackgroundGradientAnimation />
        ) : (
          <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none z-0 bg-zinc-950">
            {/* Elegant glass blur and opacity overlay */}
            <div className="absolute inset-0 bg-white/75 dark:bg-[#09090b]/86 z-10 transition-all duration-500 backdrop-blur-[0.5px]" />
            <video
              key={bgVideoUrl}
              src={bgVideoUrl}
              autoPlay
              muted
              loop
              playsInline
              className="absolute inset-0 w-full h-full object-cover transition-all duration-700"
              style={{
                filter: `blur(${bgVideoBlur}px)`,
                opacity: bgVideoOpacity / 100,
              }}
            />
          </div>
        )}
        <div className="relative z-10 flex-1 flex flex-col h-full">
          {children}
        </div>
      </main>
    </div>
  );
}
