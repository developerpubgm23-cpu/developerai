import React, { useState } from 'react';
import { useLanguage } from '../lib/useLanguage';
import { motion } from 'motion/react';
import { 
  Users, 
  CreditCard, 
  Cloud, 
  Globe, 
  Lock, 
  GitBranch, 
  Smartphone, 
  User, 
  Brain, 
  Wrench,
  ChevronLeft,
  ExternalLink,
  Camera,
  Trash2,
  AlertCircle,
  Search,
  Download,
  Link,
  UserPlus,
  ChevronDown,
  Check,
  MoreHorizontal,
  Grid,
  Plus,
  X,
  ChevronUp,
  Settings,
  Apple,
  Laptop,
  Monitor,
  Star,
  ArrowRight
} from 'lucide-react';
import { ViewType } from '../types';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: 'Owner' | 'Admin' | 'Member' | 'Viewer' | 'Billing';
  joinedDate: string;
  juneUsage: string;
  totalUsage: string;
  creditLimit?: string;
  status: 'active' | 'invited' | 'pending';
}

interface ProfileViewProps {
  user: any;
  onViewChange: (view: ViewType) => void;
}

export default function ProfileView({ user, onViewChange }: ProfileViewProps) {
  const currentLang = useLanguage();
  const [activeTab, setActiveTabInternal] = useState(() => {
    return localStorage.getItem('profile_active_tab') || 'workspace';
  });

  const [userPlan, setUserPlan] = useState(() => {
    return localStorage.getItem('dev_ai_user_plan') || 'Free';
  });

  const [connectorSearch, setConnectorSearch] = useState('');
  const [selectedConnectorCat, setSelectedConnectorCat] = useState('All');
  const [domains, setDomains] = useState<string[]>(() => {
    const saved = localStorage.getItem('dev_ai_domains');
    return saved ? JSON.parse(saved) : ['workspace.zetai.uz'];
  });
  const [newDomain, setNewDomain] = useState('');
  const [addDomainError, setAddDomainError] = useState('');

  const setActiveTab = (tab: string) => {
    setActiveTabInternal(tab);
    localStorage.setItem('profile_active_tab', tab);
  };

  React.useEffect(() => {
    const checkTab = () => {
      const stored = localStorage.getItem('profile_active_tab') || 'workspace';
      if (stored !== activeTab) {
        setActiveTabInternal(stored);
      }
      const savedPlan = localStorage.getItem('dev_ai_user_plan') || 'Free';
      setUserPlan(savedPlan);
    };
    checkTab();
    window.addEventListener('storage', checkTab);
    // Custom event for same-window updates
    window.addEventListener('profile_active_tab_changed', checkTab);
    return () => {
      window.removeEventListener('storage', checkTab);
      window.removeEventListener('profile_active_tab_changed', checkTab);
    };
  }, [activeTab]);
  const [workspaceName, setWorkspaceName] = useState(`${user?.displayName || 'User'}'s Workspace`);
  const [handle, setHandle] = useState('');

  // Devices & apps state
  const [connectedDevices, setConnectedDevices] = useState(() => {
    let os = "Desktop Moslama";
    let browser = "Chrome";
    let isMacOrApple = false;
    
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent;
      if (ua.includes("Macintosh") || ua.includes("Mac OS X")) {
        os = "macOS Catalina (Apple)";
        isMacOrApple = true;
      } else if (ua.includes("Windows")) {
        os = "Windows 11 PC";
      } else if (ua.includes("Linux") && !ua.includes("Android")) {
        os = "Linux PC";
      } else if (ua.includes("Android")) {
        os = "Android Device";
      } else if (ua.includes("iPhone") || ua.includes("iPad")) {
        os = "Apple iPhone";
        isMacOrApple = true;
      }

      if (ua.includes("Chrome")) {
        browser = "Chrome Browser";
      } else if (ua.includes("Safari") && !ua.includes("Chrome")) {
        browser = "Safari Browser";
      } else if (ua.includes("Firefox")) {
        browser = "Firefox Browser";
      } else if (ua.includes("Edg")) {
        browser = "Edge Browser";
      }
    }

    return [
      {
        id: 'd-current-1',
        name: os,
        browser: browser,
        ip: '188.113.193.18',
        location: "O'zbekiston",
        status: "Moslama faol (Joriy seans)",
        isCurrent: true,
        iconType: isMacOrApple ? 'apple' : 'pc'
      },
      {
        id: 'd-oth-2',
        name: 'iPhone 15 Pro Max',
        browser: 'Telegram Webview',
        ip: '188.113.193.18',
        location: "Samarqand, O'zbekiston",
        status: "Faol (3 soat oldin)",
        isCurrent: false,
        iconType: 'apple'
      },
      {
        id: 'd-oth-3',
        name: 'Windows Workstation',
        browser: 'Edge Desktop',
        ip: '84.54.91.201',
        location: "Toshkent, O'zbekiston",
        status: "Faol (Kecha faol bo'lgan)",
        isCurrent: false,
        iconType: 'pc'
      }
    ];
  });

  const handleDisconnectDevice = (id: string) => {
    setConnectedDevices(prev => prev.filter(d => d.id !== id));
  };

  // Team states
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(() => {
    const saved = localStorage.getItem('dev_ai_team_members_list_v2');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return [
      {
        id: '1',
        name: `${user?.displayName || 'Iskandar'} (you)`,
        email: user?.email || 'developerpubg23@gmail.com',
        role: 'Owner',
        joinedDate: 'May 28, 2026',
        juneUsage: '10 credits',
        totalUsage: '20 credits',
        status: 'active'
      }
    ];
  });

  const saveTeamMembers = (list: TeamMember[]) => {
    setTeamMembers(list);
    localStorage.setItem('dev_ai_team_members_list_v2', JSON.stringify(list));
  };

  const [activeSubTab, setActiveSubTab] = useState<'All' | 'Invitations' | 'Collaborators' | 'Requests'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [inviteLinkCopied, setInviteLinkCopied] = useState(false);
  
  // Modal states for Inviting
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [newInviteName, setNewInviteName] = useState('');
  const [newInviteEmail, setNewInviteEmail] = useState('');
  const [newInviteRole, setNewInviteRole] = useState<'Owner' | 'Admin' | 'Member' | 'Viewer' | 'Billing'>('Member');
  const [newInviteLimit, setNewInviteLimit] = useState('');

  // Dropdown states for actions
  const [activeDropdownMemberId, setActiveDropdownMemberId] = useState<string | null>(null);

  // Edit credit limit
  const [editingLimitMemberId, setEditingLimitMemberId] = useState<string | null>(null);
  const [temporaryLimitVal, setTemporaryLimitVal] = useState('');

  const [gitToken, setGitToken] = useState(() => localStorage.getItem('dev_ai_github_pat') || '');
  const [gitRepo, setGitRepo] = useState('developerai-programm/developerai');
  const [gitExportType, setGitExportType] = useState<'code' | 'chats'>('code');
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState<{ success: boolean; message: string; repoUrl?: string } | null>(null);

  // Skills states & interfaces
  interface WorkspaceSkill {
    id: string;
    name: string;
    description: string;
    instructions: string;
    createdAt: string;
  }

  const [skills, setSkills] = useState<WorkspaceSkill[]>(() => {
    const saved = localStorage.getItem('dev_ai_skills_list');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return [
      {
        id: 'default-1',
        name: 'Clean Code Generator',
        description: 'Auto-formats and structures files with TypeScript best practices.',
        instructions: 'Focus on absolute type safety, modular structures, and clean variable names without using any any types.',
        createdAt: '06/13/2026'
      }
    ];
  });

  const saveSkills = (list: WorkspaceSkill[]) => {
    setSkills(list);
    localStorage.setItem('dev_ai_skills_list', JSON.stringify(list));
  };

  const [showAddSkillForm, setShowAddSkillForm] = useState(false);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillDesc, setNewSkillDesc] = useState('');
  const [newSkillInstructions, setNewSkillInstructions] = useState('');
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);

  const handleSaveSkill = () => {
    if (!newSkillName.trim() || !newSkillInstructions.trim()) {
      alert("Iltimos, skill nomi va instruksiyalarini kiritib chiqing!");
      return;
    }

    if (editingSkillId) {
      const updated = skills.map(skill => {
        if (skill.id === editingSkillId) {
          return {
            ...skill,
            name: newSkillName.trim(),
            description: newSkillDesc.trim(),
            instructions: newSkillInstructions.trim(),
          };
        }
        return skill;
      });
      saveSkills(updated);
      setEditingSkillId(null);
    } else {
      const newSkill: WorkspaceSkill = {
        id: Math.random().toString(36).substring(2, 9),
        name: newSkillName.trim(),
        description: newSkillDesc.trim(),
        instructions: newSkillInstructions.trim(),
        createdAt: new Date().toLocaleDateString(),
      };
      saveSkills([...skills, newSkill]);
    }

    setNewSkillName('');
    setNewSkillDesc('');
    setNewSkillInstructions('');
    setShowAddSkillForm(false);
  };

  const handleStartEditSkill = (skill: WorkspaceSkill) => {
    setEditingSkillId(skill.id);
    setNewSkillName(skill.name);
    setNewSkillDesc(skill.description);
    setNewSkillInstructions(skill.instructions);
    setShowAddSkillForm(true);
  };

  const handleDeleteSkill = (id: string) => {
    if (confirm("Ushbu skillni o'chirishga ishonchingiz komilmi?")) {
      const filtered = skills.filter(skill => skill.id !== id);
      saveSkills(filtered);
    }
  };

  const handleGitExport = async () => {
    if (!gitToken) {
      alert("Iltimos, GitHub Personal Access Token (PAT) kiriting.");
      return;
    }
    if (!gitRepo || !gitRepo.includes('/')) {
      alert("Repository formatini to'g'ri kiriting (Masalan: owner/repo).");
      return;
    }

    setIsExporting(true);
    setExportResult(null);

    // Save token for future ease of use
    localStorage.setItem('dev_ai_github_pat', gitToken);

    let chats: any[] = [];
    if (gitExportType === 'chats') {
      const saved = localStorage.getItem('dev_ai_conversations');
      if (saved) {
        try {
          chats = JSON.parse(saved);
        } catch (e) {
          console.error("Error parsing chats:", e);
        }
      }
    }

    try {
      const response = await globalThis.fetch('/api/github/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          token: gitToken,
          repo: gitRepo,
          type: gitExportType,
          chats: chats
        })
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setExportResult({
          success: true,
          message: data.message,
          repoUrl: data.repoUrl
        });
      } else {
        setExportResult({
          success: false,
          message: data.error || data.message || "GitHub-ga eksport qilishda xatolik yuz berdi."
        });
      }
    } catch (err: any) {
      setExportResult({
        success: false,
        message: err.message || "Tarmog'ingizda yoki backend-da xatolik yuz berdi."
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportMembersList = () => {
    const headers = ["ID", "Name", "Email", "Role", "Joined Date", "June Code Activity", "Total Usage", "Status"];
    const rows = teamMembers.map(m => [
      m.id, 
      `"${m.name.replace(/"/g, '""')}"`, 
      m.email, 
      m.role, 
      m.joinedDate, 
      m.juneUsage, 
      m.totalUsage, 
      m.status
    ]);
    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `workspace_team_members_${workspaceName.toLowerCase().replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyInviteLink = () => {
    const inviteUrl = `${window.location.origin}/join-workspace?workspace=${encodeURIComponent(workspaceName)}&inviter=${encodeURIComponent(user?.displayName || 'User')}`;
    navigator.clipboard.writeText(inviteUrl);
    setInviteLinkCopied(true);
    setTimeout(() => {
      setInviteLinkCopied(false);
    }, 2000);
  };

  const [connectors, setConnectors] = useState(() => {
    return [
      { id: 'github', name: 'GitHub', type: 'workspace', desc: 'Repozitoriyalar boshqaruvi va kod eksporti', isConnected: !!localStorage.getItem('dev_ai_github_pat'), keyName: 'dev_ai_github_pat', placeholder: 'ghp_xxxxxxxxxxxxxx' },
      { id: 'gmail', name: 'Gmail', type: 'workspace', desc: 'Email xabarlarni tahlil qilish va yuborish', isConnected: !!localStorage.getItem('connector_gmail_key'), keyName: 'connector_gmail_key', placeholder: 'Google OAuth yoki App Password' },
      { id: 'instagram', name: 'Instagram', type: 'workspace', desc: 'Post yuklash va sahifa statistikasini kuzatish', isConnected: !!localStorage.getItem('connector_instagram_key'), keyName: 'connector_instagram_key', placeholder: 'Instagram Graph API Token' },
      { id: 'outlook_mail', name: 'Outlook Mail', type: 'workspace', desc: 'Microsoft Outlook pochtasi integratsiyasi', isConnected: !!localStorage.getItem('connector_outlook_mail_key'), keyName: 'connector_outlook_mail_key', placeholder: 'Microsoft Access Token' },
      { id: 'outlook_calendar', name: 'Outlook Calendar', type: 'workspace', desc: 'Tadbirlarni rejalashtirish va boshqarish', isConnected: !!localStorage.getItem('connector_outlook_calendar_key'), keyName: 'connector_outlook_calendar_key', placeholder: 'Microsoft Access Token' },
      { id: 'google_calendar', name: 'Google Calendar', type: 'workspace', desc: 'Taqvim va uchrashuvlarni avtomatlashtirish', isConnected: !!localStorage.getItem('connector_google_calendar_key'), keyName: 'connector_google_calendar_key', placeholder: 'Google Calendar API Key / OAuth' },
      { id: 'google_drive', name: 'Google Drive', type: 'workspace', desc: 'Fayllarni yuklash va bulutli saqlash', isConnected: !!localStorage.getItem('connector_google_drive_key'), keyName: 'connector_google_drive_key', placeholder: 'Google Drive API Key / OAuth' },
      { id: 'canva', name: 'Canva', type: 'workspace', desc: 'Dizaynlarni yuklash va tahrirlash', isConnected: !!localStorage.getItem('connector_canva_key'), keyName: 'connector_canva_key', placeholder: 'Canva Dev Client Token' },
      { id: 'apify', name: 'Apify', type: 'workspace', desc: 'Web scraping va internetdan ma\'lumot yig\'ish', isConnected: !!localStorage.getItem('connector_apify_key'), keyName: 'connector_apify_key', placeholder: 'Apify Personal API Token (ap_xxx)' },
      
      // Custom APIs
      { id: 'elevenlabs', name: 'Elevenlabs', type: 'custom_api', desc: 'Ovoz sintez qilish va matndan audio yaratish', isConnected: !!localStorage.getItem('connector_elevenlabs_key'), keyName: 'connector_elevenlabs_key', placeholder: 'Elevenlabs API Key' },
      { id: 'openai', name: 'OpenAI (GPT-4o)', type: 'custom_api', desc: 'OpenAI GPT-4o va boshqa modellardan foydalanish', isConnected: !!localStorage.getItem('connector_openai_key'), keyName: 'connector_openai_key', placeholder: 'sk-proj-xxxxxxxxxxxxxxxx' },
      { id: 'openrouter', name: 'OpenRouter', type: 'custom_api', desc: 'DeepSeek, Llama va yuzlab modellarga kirish', isConnected: !!localStorage.getItem('connector_openrouter_key'), keyName: 'connector_openrouter_key', placeholder: 'sk-or-v1-xxxxxxxxxxxxxxxxx' },
      { id: 'grok', name: 'xAI Grok', type: 'custom_api', desc: 'xAI Grok qidiruv va fikrlash modeli', isConnected: !!localStorage.getItem('connector_grok_key'), keyName: 'connector_grok_key', placeholder: 'xai-xxxxxxxxxxxxxxxxx' },
      { id: 'cloudflare', name: 'Cloudflare AI', type: 'custom_api', desc: 'Cloudflare Workers AI modellari tarmoqlari', isConnected: !!localStorage.getItem('connector_cloudflare_key'), keyName: 'connector_cloudflare_key', placeholder: 'Cloudflare API Token / Account ID' },
      { id: 'gemini', name: 'Google Gemini', type: 'custom_api', desc: 'Gemini 1.5 Pro, Flash va Google Flash 2.0', isConnected: !!localStorage.getItem('connector_gemini_key'), keyName: 'connector_gemini_key', placeholder: 'AIzaSyxxxxxxxxxxxxxxxxx' },
      { id: 'anthropic', name: 'Anthropic Claude', type: 'custom_api', desc: 'Claude 3.5 Sonnet va Opus modellari unumdorligi', isConnected: !!localStorage.getItem('connector_anthropic_key'), keyName: 'connector_anthropic_key', placeholder: 'sk-ant-xxx-xxxxxxxxxx' },
      { id: 'kling', name: 'Kling AI (Video)', type: 'custom_api', desc: 'Fotorealistik AI video generatori', isConnected: !!localStorage.getItem('connector_kling_key'), keyName: 'connector_kling_key', placeholder: 'Kling AI Secret API Key' },
      { id: 'supabase', name: 'Supabase API', type: 'custom_api', desc: 'Eshittirish va PostgreSQL bulutli ma\'lumotlar bazasi', isConnected: !!localStorage.getItem('connector_supabase_key'), keyName: 'connector_supabase_key', placeholder: 'Supabase API Key & Project URL' },
      { id: 'firebase', name: 'Firebase API', type: 'custom_api', desc: 'Firestore va Authentication tizimi integratsiyasi', isConnected: !!localStorage.getItem('connector_firebase_key'), keyName: 'connector_firebase_key', placeholder: 'Firebase Config JSON / API Key' },
    ];
  });

  const [browserAccess, setBrowserAccess] = useState(() => {
    return localStorage.getItem('connector_browser_control') === 'true';
  });

  const handleBrowserAccessToggle = (checked: boolean) => {
    setBrowserAccess(checked);
    localStorage.setItem('connector_browser_control', String(checked));
  };

  const [editingConnectorId, setEditingConnectorId] = useState<string | null>(null);
  const [tempKeyVal, setTempKeyVal] = useState('');

  const startEditingKey = (id: string, currentVal: string) => {
    setEditingConnectorId(id);
    setTempKeyVal(currentVal);
  };

  const saveConnectorKey = (id: string, keyName: string) => {
    if (tempKeyVal.trim()) {
      localStorage.setItem(keyName, tempKeyVal.trim());
      setConnectors(prev => prev.map(c => c.id === id ? { ...c, isConnected: true } : c));
    } else {
      localStorage.removeItem(keyName);
      setConnectors(prev => prev.map(c => c.id === id ? { ...c, isConnected: false } : c));
    }
    setEditingConnectorId(null);
    setTempKeyVal('');
  };

  const removeConnector = (id: string, keyName: string) => {
    localStorage.removeItem(keyName);
    setConnectors(prev => prev.map(c => c.id === id ? { ...c, isConnected: false } : c));
    if (editingConnectorId === id) {
      setEditingConnectorId(null);
      setTempKeyVal('');
    }
  };

  const handleAddDomain = () => {
    setAddDomainError('');
    const clean = newDomain.trim().toLowerCase();
    if (!clean) return;
    
    const regex = /^[a-z0-9]+([\-\.]{1}[a-z0-9]+)*\.[a-z]{2,5}$/i;
    if (!regex.test(clean)) {
      setAddDomainError('Iltimos to\'g\'ri domen formatini kiriting (masalan: portfolio.uz)');
      return;
    }
    
    if (domains.includes(clean)) {
      setAddDomainError('Ushbu domen allaqachon qo\'shilgan.');
      return;
    }
    
    const updated = [...domains, clean];
    setDomains(updated);
    localStorage.setItem('dev_ai_domains', JSON.stringify(updated));
    setNewDomain('');
  };

  const handleDeleteDomain = (domain: string) => {
    const updated = domains.filter(d => d !== domain);
    setDomains(updated);
    localStorage.setItem('dev_ai_domains', JSON.stringify(updated));
  };

  const sidebarItems = [
    { id: 'workspace', label: 'Workspace', subLabel: workspaceName || 'My Workspace', icon: Globe, section: 'Workspace' },
    { id: 'team', label: 'Team', icon: Users, section: 'Workspace' },
    { id: 'billing', label: 'Plans & credits', icon: CreditCard, section: 'Workspace' },
    { id: 'domains', label: 'Workspace domains', icon: Globe, section: 'Workspace' },
    { id: 'security', label: 'Privacy & security', icon: Lock, section: 'Workspace' },
    { id: 'git', label: 'Git', icon: GitBranch, section: 'Workspace' },
    { id: 'account', label: user?.displayName || 'User', icon: User, section: 'Account' },
    { id: 'connectors', label: 'Connectors & APIs', icon: Smartphone, section: 'Customize' },
    { id: 'knowledge', label: 'Knowledge', icon: Brain, section: 'Customize' },
    { id: 'skills', label: 'Skills', icon: Wrench, section: 'Customize' },
  ];

  const sections = ['Workspace', 'Account', 'Customize'];

  const handleTONPayment = () => {
    window.location.href = "ton://transfer/UQC4o86OTxG3dgST9Mzgy2sdhG4zovI-ynqkpqhtrIOj2kp3?amount=19272708569";
  };

  const handleCheckoutPayment = async () => {
    try {
      const response = await globalThis.fetch('/api/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          plan: 'Pro',
          isAnnual: true,
          userId: user?.uid || 'user_id'
        })
      });
      const data = await response.json();
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        alert("To'lov tizimida xatolik yuz berdi.");
      }
    } catch (error) {
      console.error('Payment Error:', error);
      alert("Xatolik yuz berdi. Iltimos qayta urinib ko'ring.");
    }
  };

  return (
    <div className="flex h-full bg-white dark:bg-black text-gray-900 dark:text-zinc-100 overflow-hidden font-sans">
      {/* Sidebar */}
      <div className="w-[280px] bg-white dark:bg-black border-r border-gray-100 dark:border-zinc-850 flex flex-col p-4">
        <button 
          onClick={() => onViewChange('chat' as ViewType)}
          className="flex items-center gap-2 text-sm font-medium text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white mb-8 transition-colors group"
        >
          <ChevronLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
          Go back
        </button>

        <div className="space-y-6 overflow-y-auto pr-2 custom-scrollbar">
          {sections.map(sectionName => (
            <div key={sectionName} className="space-y-1">
              <h3 className="px-3 text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-widest mb-2">
                {sectionName}
              </h3>
              {sidebarItems
                .filter(item => item.section === sectionName)
                .map(item => (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all text-sm font-medium group ${
                      activeTab === item.id 
                        ? 'bg-[#f4f4f5] dark:bg-zinc-900 text-gray-900 dark:text-white shadow-sm' 
                        : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-900/60 hover:text-gray-900 dark:hover:text-white'
                    }`}
                  >
                    <div className={`p-1 rounded-md transition-colors ${
                      activeTab === item.id ? 'bg-white dark:bg-zinc-800 text-gray-900 dark:text-white' : 'text-gray-400 dark:text-zinc-500 group-hover:text-gray-600 dark:group-hover:text-zinc-300'
                    }`}>
                      {item.id === 'workspace' ? (
                        <div className="w-5 h-5 rounded-md bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-[10px] text-white">
                          I
                        </div>
                      ) : (
                        <item.icon size={18} />
                      )}
                    </div>
                    <div className="flex-1 text-left">
                      <div className="font-semibold text-xs">{item.label}</div>
                      {item.subLabel && activeTab !== item.id && (
                        <div className="text-[10px] text-gray-400 dark:text-zinc-500 font-normal truncate max-w-[140px]">
                          {item.subLabel}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
            </div>
          ))}
        </div>

      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto transition-all duration-300 p-6 md:p-8 lg:p-12 bg-white dark:bg-black text-gray-900 dark:text-zinc-100">
        <div className={`mx-auto transition-all duration-300 ${activeTab === 'team' ? 'max-w-6xl' : 'max-w-4xl'}`}>
          {activeTab === 'workspace' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Workspace settings</h1>
                  <p className="text-gray-500 dark:text-zinc-400 mt-1">
                    Workspaces allow you to collaborate on projects in real time.
                  </p>
                </div>
              </div>

              <div className="space-y-6">
                {/* Avatar Card */}
                <div className="flex items-center justify-between p-6 bg-white dark:bg-zinc-900/60 border border-gray-100 dark:border-zinc-850 rounded-2xl shadow-sm hover:shadow-md transition-all">
                  <div className="space-y-1">
                    <h3 className="font-bold text-gray-900 dark:text-zinc-100">Avatar</h3>
                    <p className="text-sm text-gray-500 dark:text-zinc-400">Set an avatar for your workspace.</p>
                  </div>
                  <div className="relative group cursor-pointer">
                    <Avatar className="h-16 w-16 text-lg font-bold ring-4 ring-gray-50 dark:ring-zinc-800 group-hover:ring-gray-100 dark:group-hover:ring-zinc-700 transition-all">
                      {user?.photoURL ? (
                        <AvatarImage src={user.photoURL} />
                      ) : (
                        <AvatarFallback className="bg-purple-600 text-white text-xl">
                          I
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <div className="absolute inset-0 bg-black/20 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                      <Camera size={20} />
                    </div>
                  </div>
                </div>

                {/* Name Card */}
                <div className="p-6 bg-white dark:bg-zinc-900/60 border border-gray-100 dark:border-zinc-850 rounded-2xl shadow-sm hover:shadow-md transition-all">
                   <div className="mb-4">
                    <h3 className="font-bold text-gray-900 dark:text-zinc-100">Name</h3>
                    <p className="text-sm text-gray-500 dark:text-zinc-400">Your full workspace name, as visible to others.</p>
                  </div>
                  <div className="space-y-2">
                    <input 
                      type="text"
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      maxLength={50}
                      className="w-full px-4 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-gray-200 dark:border-zinc-800 text-gray-900 dark:text-zinc-150 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all text-sm font-medium"
                    />
                    <div className="flex justify-end">
                      <span className="text-[10px] text-gray-400 dark:text-zinc-500 font-medium">{workspaceName.length} / 50 characters</span>
                    </div>
                  </div>
                </div>

                {/* Handle Card */}
                <div className="p-6 bg-white dark:bg-zinc-900/60 border border-gray-100 dark:border-zinc-850 rounded-2xl shadow-sm hover:shadow-md transition-all">
                   <div className="flex items-center justify-between mb-4">
                    <div className="space-y-1">
                      <h3 className="font-bold text-gray-900 dark:text-zinc-100">Workspace handle</h3>
                      <p className="text-sm text-gray-500 dark:text-zinc-400">Set a handle for the workspace profile page.</p>
                    </div>
                    <button className="px-4 py-2 bg-white dark:bg-zinc-900/40 border border-gray-200 dark:border-zinc-800 text-gray-800 dark:text-zinc-200 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors">
                      Set handle
                    </button>
                  </div>
                </div>

                {/* Credit Limit Card */}
                <div className="p-6 bg-white dark:bg-zinc-900/60 border border-gray-100 dark:border-zinc-850 rounded-2xl shadow-sm hover:shadow-md transition-all">
                   <div className="flex items-center gap-6">
                    <div className="flex-1 space-y-1">
                      <h3 className="font-bold text-gray-900 dark:text-zinc-100">Default monthly member credit limit</h3>
                      <p className="text-sm text-gray-500 dark:text-zinc-400">
                        The default monthly credit limit for members of this workspace. Leave empty to use no limit.
                      </p>
                    </div>
                    <div className="w-1/3">
                      <input 
                        type="text"
                        placeholder="Enter credit limit (optional)"
                        className="w-full px-4 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-gray-200 dark:border-zinc-800 text-gray-900 dark:text-zinc-150 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition-all text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Leave Workspace Card */}
                <div className="p-6 bg-red-50/30 dark:bg-red-950/10 border border-red-100 dark:border-red-900/30 rounded-2xl">
                   <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <h3 className="font-bold text-red-700 dark:text-red-400">Leave workspace</h3>
                      <p className="text-sm text-gray-500 dark:text-zinc-450">
                        You cannot leave your last workspace. Your account must be a member of at least one workspace.
                      </p>
                    </div>
                    <button className="px-6 py-2.5 bg-red-100 dark:bg-red-955/35 text-red-500 dark:text-red-400 rounded-xl text-sm font-bold opacity-50 cursor-not-allowed">
                      Leave workspace
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'team' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6 text-gray-700 dark:text-[#f4f4f5]"
            >
              {/* Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white font-sans">Team</h1>
                  <p className="text-sm text-gray-600 dark:text-zinc-400 mt-1.5 leading-relaxed">
                    Inviting people to <span className="font-semibold text-gray-950 dark:text-white">{workspaceName || "Iskandar's Workspace"}</span> gives access to workspace shared projects and credits. You have <span className="font-medium text-gray-900 dark:text-zinc-100">{teamMembers.filter(m => m.status === 'active').length} builder</span> in this workspace.
                  </p>
                </div>
              </div>

              {/* Subtabs filters row */}
              <div className="flex items-center gap-2 border-b border-zinc-850 pb-4">
                {(['All', 'Invitations', 'Collaborators', 'Requests'] as const).map(tab => {
                  const isActive = activeSubTab === tab;
                  // Count matches
                  let tabCount = 0;
                  if (tab === 'All') tabCount = teamMembers.length;
                  else if (tab === 'Invitations') tabCount = teamMembers.filter(m => m.status === 'invited').length;
                  else if (tab === 'Collaborators') tabCount = teamMembers.filter(m => m.status === 'active').length;
                  else if (tab === 'Requests') tabCount = teamMembers.filter(m => m.status === 'pending').length;

                  return (
                    <button
                      key={tab}
                      onClick={() => {
                        setActiveSubTab(tab);
                        setActiveDropdownMemberId(null);
                      }}
                      className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-all flex items-center gap-1.5 border ${
                        isActive 
                          ? 'bg-[#27272a] border-[#3f3f46] text-white' 
                          : 'bg-transparent border-transparent text-zinc-400 hover:text-zinc-100/90'
                      }`}
                    >
                      {tab}
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${isActive ? 'bg-zinc-700 text-zinc-250' : 'bg-zinc-900/80 text-zinc-500'}`}>
                        {tabCount}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Controls bar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-transparent pt-2">
                {/* Search & role filter */}
                <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                  {/* Search Bar */}
                  <div className="relative flex-1 min-w-[240px] md:flex-initial">
                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      placeholder="Search..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full md:w-64 pl-10 pr-4 py-2 bg-zinc-50 dark:bg-zinc-900 border border-gray-200 dark:border-zinc-850 rounded-xl text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-black/5 dark:focus:ring-white/10 focus:border-zinc-400 dark:focus:border-zinc-700 transition-all font-sans"
                    />
                    {searchQuery && (
                      <button 
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {/* All roles dropdown filter */}
                  <div className="relative">
                    <select
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                      className="appearance-none bg-zinc-50 dark:bg-zinc-900 border border-gray-200 dark:border-zinc-850 text-gray-900 dark:text-white rounded-xl text-sm pl-4 pr-10 py-2 focus:outline-none focus:ring-2 focus:ring-black/5 dark:focus:ring-white/10 focus:border-zinc-450 dark:focus:border-zinc-700 transition-all font-sans cursor-pointer h-[38px] leading-tight"
                    >
                      <option value="All">All roles</option>
                      <option value="Owner">Owners</option>
                      <option value="Admin">Admins</option>
                      <option value="Member">Members</option>
                      <option value="Viewer">Viewers</option>
                      <option value="Billing">Billing</option>
                    </select>
                    <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
                  </div>
                </div>

                {/* Primary & secondary action buttons */}
                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Grid Toggle Box */}
                  <button className="h-[38px] w-[38px] bg-zinc-50 dark:bg-[#121214] border border-gray-200 dark:border-zinc-800 hover:bg-zinc-105 dark:hover:bg-zinc-800 text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white rounded-xl flex items-center justify-center transition-colors" title="Grid layotini almashtirish">
                    <Grid size={16} className="stroke-[2.2]" />
                  </button>

                  {/* Export button */}
                  <button
                    onClick={handleExportMembersList}
                    className="h-[38px] px-4 bg-zinc-50 dark:bg-[#121214] border border-gray-200 dark:border-zinc-800 hover:border-gray-300 dark:hover:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white text-gray-600 dark:text-zinc-300 rounded-xl flex items-center gap-2 text-xs font-bold transition-colors"
                  >
                    <Download size={14} />
                    Export
                  </button>

                  {/* Invite Link button */}
                  <button
                    onClick={handleCopyInviteLink}
                    className={`h-[38px] px-4 border rounded-xl flex items-center gap-2 text-xs font-bold transition-all ${
                      inviteLinkCopied 
                        ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300' 
                        : 'bg-zinc-50 dark:bg-[#121214] border-gray-200 dark:border-zinc-800 hover:border-gray-300 dark:hover:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white text-gray-600 dark:text-zinc-300'
                    }`}
                  >
                    <Link size={14} className={inviteLinkCopied ? 'text-emerald-400' : ''} />
                    {inviteLinkCopied ? "Link copied!" : "Invite link"}
                  </button>

                  {/* Invite members button */}
                  <button
                    onClick={() => setShowInviteModal(true)}
                    className="h-[38px] px-4 bg-zinc-100 hover:bg-white text-black active:scale-[0.98] rounded-xl flex items-center gap-2 text-xs font-extrabold transition-all shadow-md shadow-black/10"
                  >
                    <UserPlus size={14} className="stroke-[2.5]" />
                    Invite members
                  </button>
                </div>
              </div>

              {/* Members table card */}
              <div className="bg-white dark:bg-[#121214]/60 border border-gray-100 dark:border-zinc-800/80 rounded-2xl overflow-hidden shadow-xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-zinc-800/60 bg-gray-50/50 dark:bg-[#0f0f11]/60 text-[11px] font-extrabold text-gray-500 dark:text-zinc-400 uppercase tracking-wider select-none">
                        <th className="px-6 py-4 font-bold">
                          <button className="flex items-center gap-1.5 hover:text-gray-950 dark:hover:text-white transition-colors">
                            Name <ChevronUp size={11} className="text-zinc-500" />
                          </button>
                        </th>
                        <th className="px-6 py-4 font-bold">
                          <button className="flex items-center gap-1.5 hover:text-gray-950 dark:hover:text-white transition-colors">
                            Role <ChevronUp size={11} className="text-zinc-500" />
                          </button>
                        </th>
                        <th className="px-6 py-4 font-bold">
                          <button className="flex items-center gap-1.5 hover:text-gray-950 dark:hover:text-white transition-colors">
                            Joined/Invited <ChevronUp size={11} className="text-zinc-500" />
                          </button>
                        </th>
                        <th className="px-6 py-4 font-bold">
                          <button className="flex items-center gap-1.5 hover:text-gray-950 dark:hover:text-white transition-colors">
                            Jun usage <ChevronUp size={11} className="text-zinc-500" />
                          </button>
                        </th>
                        <th className="px-6 py-4 font-bold">
                          <button className="flex items-center gap-1.5 hover:text-gray-950 dark:hover:text-white transition-colors">
                            Total usage <ChevronUp size={11} className="text-zinc-500" />
                          </button>
                        </th>
                        <th className="px-6 py-4 font-bold">
                          <button className="flex items-center gap-1.5 hover:text-gray-950 dark:hover:text-white transition-colors">
                            Credit limit <ChevronUp size={11} className="text-zinc-500" />
                          </button>
                        </th>
                        <th className="w-12 px-6 py-4"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-zinc-800/50 text-sm">
                      {teamMembers.filter(member => {
                        // 1. Tab filter
                        if (activeSubTab === 'Invitations' && member.status !== 'invited') return false;
                        if (activeSubTab === 'Collaborators' && member.status !== 'active') return false;
                        if (activeSubTab === 'Requests' && member.status !== 'pending') return false;

                        // 2. Search query filter
                        if (searchQuery.trim() !== '') {
                          const q = searchQuery.toLowerCase();
                          const nameMatch = member.name.toLowerCase().includes(q);
                          const emailMatch = member.email.toLowerCase().includes(q);
                          if (!nameMatch && !emailMatch) return false;
                        }

                        // 3. Role filter
                        if (roleFilter !== 'All') {
                          if (member.role.toLowerCase() !== roleFilter.toLowerCase()) return false;
                        }

                        return true;
                      }).length > 0 ? (
                        teamMembers.filter(member => {
                          // 1. Tab filter
                          if (activeSubTab === 'Invitations' && member.status !== 'invited') return false;
                          if (activeSubTab === 'Collaborators' && member.status !== 'active') return false;
                          if (activeSubTab === 'Requests' && member.status !== 'pending') return false;

                          // 2. Search query filter
                          if (searchQuery.trim() !== '') {
                            const q = searchQuery.toLowerCase();
                            const nameMatch = member.name.toLowerCase().includes(q);
                            const emailMatch = member.email.toLowerCase().includes(q);
                            if (!nameMatch && !emailMatch) return false;
                          }

                          // 3. Role filter
                          if (roleFilter !== 'All') {
                            if (member.role.toLowerCase() !== roleFilter.toLowerCase()) return false;
                          }

                          return true;
                        }).map((member) => {
                          const initials = member.name.replace('(you)', '').trim().split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';
                          
                          // Determine dynamic color based on first initial
                          const firstInitial = initials[0] || 'A';
                          let avatarBg = 'bg-indigo-600';
                          if ('ABCDE'.includes(firstInitial)) avatarBg = 'bg-[#8b5cf6]'; // purple
                          else if ('FGHIJ'.includes(firstInitial)) avatarBg = 'bg-[#14b8a6]'; // teal
                          else if ('KLMNO'.includes(firstInitial)) avatarBg = 'bg-[#10b981]'; // emerald
                          else if ('PQRST'.includes(firstInitial)) avatarBg = 'bg-[#f59e0b]'; // amber
                          else if ('UVWXYZ'.includes(firstInitial)) avatarBg = 'bg-[#f43f5e]'; // rose

                          return (
                            <tr key={member.id} className="hover:bg-zinc-100/55 dark:hover:bg-zinc-800/20 transition-colors group">
                              {/* Member info name & email */}
                              <td className="px-6 py-3.5 whitespace-nowrap">
                                <div className="flex items-center gap-3">
                                  {/* Color block avatar */}
                                  <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm text-white ${avatarBg}`}>
                                    {initials}
                                  </div>
                                  <div>
                                    <div className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                      {member.name}
                                      {member.status === 'invited' && (
                                        <span className="text-[10px] bg-amber-500/10 text-amber-500 dark:text-amber-450 border border-amber-550/20 px-1.5 py-0.2 rounded-md font-bold uppercase tracking-wide">Invited</span>
                                      )}
                                      {member.status === 'pending' && (
                                        <span className="text-[10px] bg-rose-500/10 text-rose-500 dark:text-rose-450 border border-rose-550/20 px-1.5 py-0.2 rounded-md font-bold uppercase tracking-wide">Request</span>
                                      )}
                                    </div>
                                    <div className="text-xs text-gray-550 dark:text-zinc-400 mt-0.5">{member.email}</div>
                                  </div>
                                </div>
                              </td>

                              {/* Role */}
                              <td className="px-6 py-3.5 whitespace-nowrap">
                                {member.role === 'Owner' ? (
                                  <span className="text-gray-400 dark:text-zinc-550 font-medium text-xs flex items-center gap-1">
                                    Owner
                                  </span>
                                ) : (
                                  <div className="relative inline-block text-left text-xs">
                                    <select
                                      value={member.role}
                                      onChange={(e) => {
                                        const updated = teamMembers.map(m => m.id === member.id ? { ...m, role: e.target.value as any } : m);
                                        saveTeamMembers(updated);
                                      }}
                                      className="bg-zinc-50 dark:bg-[#18181b] hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-gray-200 dark:border-zinc-800 text-gray-700 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-white rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors focus:ring-1 focus:ring-black/10 dark:focus:ring-white/20 focus:outline-none"
                                    >
                                      <option value="Admin">Admin</option>
                                      <option value="Member">Member</option>
                                      <option value="Viewer">Viewer</option>
                                      <option value="Billing">Billing</option>
                                    </select>
                                  </div>
                                )}
                              </td>

                              {/* Joined Date */}
                              <td className="px-6 py-3.5 whitespace-nowrap text-xs text-gray-500 dark:text-zinc-400 font-medium">
                                {member.joinedDate}
                              </td>

                              {/* June Usage */}
                              <td className="px-6 py-3.5 whitespace-nowrap text-gray-900 dark:text-zinc-150 font-medium text-xs">
                                {member.juneUsage}
                              </td>

                              {/* Total Usage */}
                              <td className="px-6 py-3.5 whitespace-nowrap text-gray-900 dark:text-zinc-150 font-medium text-xs">
                                {member.totalUsage}
                              </td>

                              {/* Credit Limit & edit trigger */}
                              <td className="px-6 py-3.5 whitespace-nowrap text-xs text-gray-500 dark:text-zinc-400">
                                {editingLimitMemberId === member.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="text"
                                      value={temporaryLimitVal}
                                      onChange={(e) => setTemporaryLimitVal(e.target.value)}
                                      placeholder="Ex: 200"
                                      className="w-20 px-2 py-1 bg-zinc-50 dark:bg-zinc-900 border border-gray-300 dark:border-zinc-700 rounded text-xs text-gray-900 dark:text-white focus:outline-none"
                                      autoFocus
                                    />
                                    <button
                                      onClick={() => {
                                        const updated = teamMembers.map(m => {
                                          if (m.id === member.id) {
                                            const limitString = temporaryLimitVal.trim() ? (temporaryLimitVal.toLowerCase().includes('credits') ? temporaryLimitVal.trim() : `${temporaryLimitVal.trim()} credits`) : undefined;
                                            return { ...m, creditLimit: limitString };
                                          }
                                          return m;
                                        });
                                        saveTeamMembers(updated);
                                        setEditingLimitMemberId(null);
                                        setTemporaryLimitVal('');
                                      }}
                                      className="p-1 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-emerald-600 dark:text-emerald-400 rounded transition-colors"
                                      title="Saqlash"
                                    >
                                      <Check size={12} />
                                    </button>
                                    <button
                                      onClick={() => setEditingLimitMemberId(null)}
                                      className="p-1 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-rose-600 dark:text-rose-400 rounded transition-colors"
                                      title="Bekor qilish"
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2 group/limit">
                                    <span>{member.creditLimit || '—'}</span>
                                    {member.role !== 'Owner' && (
                                      <button
                                        onClick={() => {
                                          setEditingLimitMemberId(member.id);
                                          setTemporaryLimitVal(member.creditLimit?.replace(' credits', '') || '');
                                        }}
                                        className="text-zinc-650 hover:text-zinc-300 opacity-0 group-hover/limit:opacity-100 transition-opacity ml-1.5 text-[11px]"
                                        title="Limit o'zgartirish"
                                      >
                                        ✏️
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>

                              {/* Action Menu dropdown trigger */}
                              <td className="px-6 py-3.5 whitespace-nowrap text-right text-xs">
                                {member.role !== 'Owner' && (
                                  <div className="relative inline-block text-left">
                                    <button
                                      onClick={() => {
                                        setActiveDropdownMemberId(activeDropdownMemberId === member.id ? null : member.id);
                                      }}
                                      className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition-colors"
                                      title="Amallar"
                                    >
                                      <MoreHorizontal size={14} />
                                    </button>

                                    {/* Action dropdown absolute overlay */}
                                    {activeDropdownMemberId === member.id && (
                                      <>
                                        <div 
                                          className="fixed inset-0 z-10" 
                                          onClick={() => setActiveDropdownMemberId(null)}
                                        />
                                        <div className="absolute right-0 mt-1 w-44 rounded-xl shadow-xl bg-zinc-900 border border-zinc-800 py-1.5 z-20 text-left">
                                          <button
                                            onClick={() => {
                                              setEditingLimitMemberId(member.id);
                                              setTemporaryLimitVal(member.creditLimit?.replace(' credits', '') || '');
                                              setActiveDropdownMemberId(null);
                                            }}
                                            className="w-full text-left px-3.5 py-2 text-xs text-zinc-200 hover:bg-zinc-800 transition-colors"
                                          >
                                            Limitni o'zgartirish
                                          </button>
                                          
                                          {member.status === 'pending' && (
                                            <button
                                              onClick={() => {
                                                const updated = teamMembers.map(m => m.id === member.id ? { ...m, status: 'active' as const } : m);
                                                saveTeamMembers(updated);
                                                setActiveDropdownMemberId(null);
                                                alert("Foydalanuvchi so'rovi qabul qilindi!");
                                              }}
                                              className="w-full text-left px-3.5 py-2 text-xs text-emerald-400 hover:bg-zinc-800 transition-colors font-bold"
                                            >
                                              Qabul qilish (Approve)
                                            </button>
                                          )}

                                          <div className="my-1 border-t border-zinc-800" />
                                          
                                          <button
                                            onClick={() => {
                                              if (confirm(`Haqiqatdan ham ${member.name}ni jamoda chetlashtirishni xohlaysizmi?`)) {
                                                const updated = teamMembers.filter(m => m.id !== member.id);
                                                saveTeamMembers(updated);
                                                setActiveDropdownMemberId(null);
                                              }
                                            }}
                                            className="w-full text-left px-3.5 py-2 text-xs text-rose-500 hover:bg-rose-950/30 hover:text-rose-400 transition-colors font-semibold"
                                          >
                                            Jamoadan o'chirish
                                          </button>
                                        </div>
                                      </>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={7} className="px-6 py-12 text-center text-zinc-500 text-sm font-medium">
                            Hech qanday a'zo topilmadi. Qidiruv so'rozini yoki filtrlarni tekshirib ko'ring.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Table Footer */}
                <div className="px-6 py-4 border-t border-zinc-800/80 bg-[#0f0f11]/40 flex items-center justify-between text-xs text-zinc-500 font-bold tracking-wide">
                  <span>Showing 1-{
                    teamMembers.filter(member => {
                      if (activeSubTab === 'Invitations' && member.status !== 'invited') return false;
                      if (activeSubTab === 'Collaborators' && member.status !== 'active') return false;
                      if (activeSubTab === 'Requests' && member.status !== 'pending') return false;
                      
                      if (searchQuery.trim() !== '') {
                        const q = searchQuery.toLowerCase();
                        const nameMatch = member.name.toLowerCase().includes(q);
                        const emailMatch = member.email.toLowerCase().includes(q);
                        if (!nameMatch && !emailMatch) return false;
                      }
                      
                      if (roleFilter !== 'All') {
                        if (member.role.toLowerCase() !== roleFilter.toLowerCase()) return false;
                      }
                      return true;
                    }).length
                  } of {
                    teamMembers.filter(member => {
                      if (activeSubTab === 'Invitations' && member.status !== 'invited') return false;
                      if (activeSubTab === 'Collaborators' && member.status !== 'active') return false;
                      if (activeSubTab === 'Requests' && member.status !== 'pending') return false;
                      
                      if (searchQuery.trim() !== '') {
                        const q = searchQuery.toLowerCase();
                        const nameMatch = member.name.toLowerCase().includes(q);
                        const emailMatch = member.email.toLowerCase().includes(q);
                        if (!nameMatch && !emailMatch) return false;
                      }
                      
                      if (roleFilter !== 'All') {
                        if (member.role.toLowerCase() !== roleFilter.toLowerCase()) return false;
                      }
                      return true;
                    }).length
                  }</span>
                  <div className="flex gap-2">
                    <button className="px-3 py-1 border border-zinc-800 rounded bg-zinc-900/40 text-zinc-400 hover:text-white hover:border-zinc-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed" disabled>Orqaga</button>
                    <button className="px-3 py-1 border border-zinc-800 rounded bg-zinc-900/40 text-zinc-400 hover:text-white hover:border-zinc-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed" disabled>Oldinga</button>
                  </div>
                </div>
              </div>

              {/* Modals: Invite Members Modal */}
              {showInviteModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                  {/* Backdrop */}
                  <div 
                    className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                    onClick={() => setShowInviteModal(false)}
                  />
                  
                  {/* Dialog Container */}
                  <div className="relative w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-6 shadow-2xl text-[#f4f4f5] animate-in zoom-in-95 duration-150">
                    <div className="flex items-center justify-between mb-5">
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <UserPlus size={18} className="text-zinc-400" />
                        Jamoaga taklif qilish
                      </h3>
                      <button 
                        onClick={() => setShowInviteModal(false)}
                        className="p-1 hover:bg-zinc-900 rounded-lg text-zinc-400 hover:text-white transition-colors"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    <form 
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!newInviteName.trim() || !newInviteEmail.trim()) {
                          alert("Iltimos, ism va elektron pochtani to'liq kiriting.");
                          return;
                        }
                        
                        const newMember: TeamMember = {
                          id: Date.now().toString(),
                          name: newInviteName.trim(),
                          email: newInviteEmail.trim(),
                          role: newInviteRole,
                          joinedDate: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
                          juneUsage: '0 credits',
                          totalUsage: '0 credits',
                          creditLimit: newInviteLimit ? `${newInviteLimit} credits` : undefined,
                          status: 'invited'
                        };

                        const updated = [...teamMembers, newMember];
                        saveTeamMembers(updated);
                        
                        // Reset
                        setNewInviteName('');
                        setNewInviteEmail('');
                        setNewInviteRole('Member');
                        setNewInviteLimit('');
                        setShowInviteModal(false);
                        setActiveSubTab('Invitations');
                        alert("Suhbatdosh jamoaga taklif qilindi!");
                      }} 
                      className="space-y-4"
                    >
                      {/* Name fields */}
                      <div>
                        <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1.5">Foydalanuvchi ismi</label>
                        <input
                          type="text"
                          placeholder="Foydalanuvchi to'liq ismi"
                          value={newInviteName}
                          onChange={(e) => setNewInviteName(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-[#121214] border border-zinc-800 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-white/10"
                          required
                        />
                      </div>

                      {/* Email field */}
                      <div>
                        <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1.5">E-mail Manzili</label>
                        <input
                          type="email"
                          placeholder="example@corp.com"
                          value={newInviteEmail}
                          onChange={(e) => setNewInviteEmail(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-[#121214] border border-zinc-800 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-white/10"
                          required
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        {/* Role select */}
                        <div>
                          <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1.5">Roli (Workspace Role)</label>
                          <select
                            value={newInviteRole}
                            onChange={(e) => setNewInviteRole(e.target.value as any)}
                            className="w-full px-3 py-2 bg-[#121214] border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/10 cursor-pointer h-[38px] leading-tight"
                          >
                            <option value="Admin">Admin</option>
                            <option value="Member">Member</option>
                            <option value="Viewer">Viewer</option>
                            <option value="Billing">Billing</option>
                          </select>
                        </div>

                        {/* Credit Limit */}
                        <div>
                          <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1.5">Kredit Limiti</label>
                          <input
                            type="number"
                            placeholder="Cheksiz (Unlimited)"
                            value={newInviteLimit}
                            onChange={(e) => setNewInviteLimit(e.target.value)}
                            className="w-full px-3 py-2 bg-[#121214] border border-zinc-800 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-white/10 h-[38px]"
                          />
                        </div>
                      </div>

                      {/* Submit */}
                      <div className="pt-4 flex gap-3 justify-end text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setShowInviteModal(false)}
                          className="px-4 py-2.5 bg-transparent border border-zinc-800 hover:bg-zinc-900 rounded-xl text-zinc-300 hover:text-white transition-colors"
                        >
                          Bekor qilish
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2.5 bg-white hover:bg-zinc-100 text-black rounded-xl transition-all"
                        >
                          Taklifnoma yuborish
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'billing' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Plans & credits</h1>
                <p className="text-gray-500 mt-1">
                  Manage your subscription and billing details.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Checkout.uz Option */}
                <div className="p-8 bg-white border border-gray-100 rounded-3xl shadow-sm hover:shadow-xl transition-all group">
                   <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-6 border border-blue-100 transition-transform group-hover:scale-110">
                    <Globe size={24} />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">Checkout.uz</h3>
                  <p className="text-sm text-gray-500 mb-8 leading-relaxed">
                    Uzbekistan kartalari orqali to'lovlarni amalga oshiring. Xavfsiz va tezkor.
                  </p>
                  <button 
                    onClick={handleCheckoutPayment}
                    className="w-full py-4 bg-gray-900 text-white rounded-2xl font-bold hover:bg-black transition-all shadow-lg shadow-gray-200"
                  >
                    Buy now
                  </button>
                </div>

                {/* TON Option */}
                <div className="p-8 bg-white border border-gray-100 rounded-3xl shadow-sm hover:shadow-xl transition-all group border-blue-100 bg-blue-50/20">
                   <div className="w-12 h-12 bg-blue-600 text-white rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-blue-200 transition-transform group-hover:scale-110">
                    <Smartphone size={24} />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">TON Wallet</h3>
                  <p className="text-sm text-gray-500 mb-8 leading-relaxed">
                    TON cryptocurrency orqali to'lovlarni amalga oshiring. Hech qanday komissiyasiz.
                  </p>
                  <button 
                    onClick={handleTONPayment}
                    className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200"
                  >
                    Pay with TON
                  </button>
                </div>
              </div>

              {/* Security Note */}
              <div className="p-4 bg-gray-50 rounded-2xl flex items-start gap-3 border border-gray-100">
                <AlertCircle size={18} className="text-gray-400 mt-0.5" />
                <p className="text-[12px] text-gray-500 leading-relaxed">
                  To'lovlar Checkout.uz va TON platformalari orqali xavfsiz amalga oshiriladi. 
                  Sizning karta ma'lumotlaringiz bizning serverda saqlanmaydi.
                </p>
              </div>
            </motion.div>
          )}

          {activeTab === 'git' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8 animate-in fade-in"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                    <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                      <GitBranch size={22} className="stroke-[2.5]" />
                    </span>
                    GitHub Eksport & Integratsiya
                  </h1>
                  <p className="text-gray-500 mt-1.5 text-sm">
                    ZetAI loyihangizning barcha kodlarini yoki to'liq chat suhbatlarini bir marta bosish orqali GitHub-ga yuboring.
                  </p>
                </div>
                <a 
                  href="https://github.com/settings/tokens/new?scopes=repo,write:org,admin:org" 
                  target="_blank" 
                  rel="noreferrer"
                  className="inline-flex self-start items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-850 transition-colors bg-blue-50 hover:bg-blue-100/70 px-4 py-2 rounded-xl border border-blue-100"
                >
                  PAT token yaratish (GitHub) <ExternalLink size={12} />
                </a>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Form fields */}
                <div className="lg:col-span-2 space-y-6">
                  {/* PAT key */}
                  <div className="p-6 bg-white border border-gray-100/80 rounded-2xl shadow-sm space-y-4">
                    <div>
                      <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                        1. GitHub Personal Access Token (PAT)
                      </h3>
                      <p className="text-xs text-gray-500 mt-1 lines-relaxed">
                        Kodlarni yuborish uchun faqatgina o'zingizning shaxsiy GitHub tokeningizdan foydalanasiz. Xavfsizlik nuqtai nazaridan token faqat brauzeringizda saqlanadi.
                      </p>
                    </div>

                    <div>
                      <input 
                        type="password"
                        placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxx"
                        value={gitToken}
                        onChange={(e) => setGitToken(e.target.value)}
                        className="w-full px-4 py-3 bg-gray-50 text-gray-900 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-mono placeholder:text-gray-400"
                      />
                    </div>
                  </div>

                  {/* Target Repo */}
                  <div className="p-6 bg-white border border-gray-100/80 rounded-2xl shadow-sm space-y-4">
                    <div>
                      <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        2. Repozitoriya nomi (Repository Path)
                      </h3>
                      <p className="text-xs text-gray-500 mt-1 lines-relaxed">
                        Yuboriladigan repozitoriya manzili. Agar ushbu repozitoriya profilingizda mavjud bo'lmasa, uni <b>avtomatik tarzda public</b> qilib ochib beramiz.
                      </p>
                    </div>

                    <div>
                      <input 
                        type="text"
                        placeholder="Masalan: owner/repo"
                        value={gitRepo}
                        onChange={(e) => setGitRepo(e.target.value)}
                        className="w-full px-4 py-3 bg-gray-50 text-gray-900 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-bold placeholder:text-gray-400"
                      />
                    </div>
                  </div>

                  {/* Type Selection */}
                  <div className="p-6 bg-white border border-gray-100/80 rounded-2xl shadow-sm space-y-4">
                    <div>
                      <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                        3. Yuklanadigan ma'lumot turi
                      </h3>
                      <p className="text-xs text-gray-500 mt-1 lines-relaxed">
                        Loyiha kod fayllarini yoki mavjud bo'lgan barcha suhbatlar tarixini tanlab eksport qilishingiz mumkin.
                      </p>
                    </div>

                    <div className="flex gap-4">
                      <button
                        type="button"
                        onClick={() => setGitExportType('code')}
                        className={`flex-1 flex flex-col items-center justify-center p-5 rounded-2xl border-2 transition-all gap-2 text-center group ${
                          gitExportType === 'code'
                            ? 'border-blue-600 bg-blue-50/40 text-blue-900 shadow-sm'
                            : 'border-gray-100 hover:border-gray-200 text-gray-600 bg-gray-50/20'
                        }`}
                      >
                        <span className="text-2xl">📁</span>
                        <div className="text-xs font-bold">Loyiha kodlari va fayllar</div>
                        <div className="text-[10px] text-gray-400 font-medium">Barcha kodlar, App.tsx, server.ts ...</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setGitExportType('chats')}
                        className={`flex-1 flex flex-col items-center justify-center p-5 rounded-2xl border-2 transition-all gap-2 text-center group ${
                          gitExportType === 'chats'
                            ? 'border-blue-600 bg-blue-50/40 text-blue-900 shadow-sm'
                            : 'border-gray-100 hover:border-gray-200 text-gray-600 bg-gray-50/20'
                        }`}
                      >
                        <span className="text-2xl">💬</span>
                        <div className="text-xs font-bold">Suhbatlar tarixi (Chat logs)</div>
                        <div className="text-[10px] text-gray-400 font-medium">Barcha suhbatlar (.md va .json)</div>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Info and action */}
                <div className="space-y-6">
                  <div className="p-6 bg-[#fbfbfe] border border-blue-50 rounded-2xl space-y-5 shadow-sm">
                    <h4 className="text-[11px] font-extrabold text-blue-900 uppercase tracking-widest flex items-center gap-1.5">
                      ℹ️ Ma'lumot-noma
                    </h4>
                    
                    <ul className="space-y-3 text-xs text-gray-650 leading-relaxed list-disc list-outside pl-4">
                      <li>Barcha operatsiyalar bevosita xavfsiz GitHub REST API protokoli yordamida ishonchli amalga oshiriladi.</li>
                      <li>Berilgan repozitoriya manzili (masalan: <code className="font-mono text-[11px] bg-blue-50 font-bold px-1.5 py-0.5 rounded text-blue-700">{gitRepo}</code>) sizning ruxsatingiz ostida boshqariladi.</li>
                      <li>Dasturning barcha muhim fayllari bitta yaxlit commit bilan silliq joylashtiriladi.</li>
                    </ul>

                    <div className="pt-2">
                      <button
                        onClick={handleGitExport}
                        disabled={isExporting}
                        className={`w-full py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 text-sm transition-all text-white shadow-lg ${
                          isExporting 
                            ? 'bg-blue-400 cursor-not-allowed' 
                            : 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/10 hover:-translate-y-0.5'
                        }`}
                      >
                        {isExporting ? (
                          <>
                            <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                            <span>Yuklanmoqda...</span>
                          </>
                        ) : (
                          <>
                            <GitBranch size={16} />
                            <span>GitHub-ga push qilish</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {exportResult && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className={`p-6 rounded-2xl border text-xs leading-relaxed space-y-4 shadow-sm ${
                        exportResult.success
                          ? 'bg-emerald-50/50 border-emerald-100 text-emerald-950'
                          : 'bg-rose-50/50 border-rose-100 text-rose-950'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-base">{exportResult.success ? '🏆' : '⚠️'}</span>
                        <h4 className="font-black uppercase tracking-wider text-xs">
                          {exportResult.success ? "Muvaffaqiyatli saqlandi" : "Xatolik yuz berdi"}
                        </h4>
                      </div>

                      <p className="font-semibold text-gray-700 leading-relaxed">{exportResult.message}</p>

                      {exportResult.success && exportResult.repoUrl && (
                        <div className="pt-1">
                          <a
                            href={exportResult.repoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm cursor-pointer"
                          >
                            Repozitoriyani ochish (GitHub) <ExternalLink size={12} />
                          </a>
                        </div>
                      )}
                    </motion.div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'connectors' && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6 max-w-5xl text-gray-700 dark:text-[#f4f4f5]"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 dark:border-zinc-800 pb-5">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-xl">
                    <Smartphone size={22} />
                  </div>
                  <div>
                    <h1 className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">Connectors & APIs</h1>
                    <p className="text-xs text-gray-500 dark:text-zinc-400 font-medium">ZetAI ekotizimini tashqi xizmatlar, workspace dasturlari va kastom sun'iy idrok modellari bilan ulash</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400">Sizning tarifingiz:</span>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                    userPlan === 'Enterprise' ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-400 border border-purple-200/50' :
                    userPlan === 'Pro' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400 border border-blue-200/50' :
                    'bg-gray-150 text-gray-650 dark:bg-zinc-800 dark:text-zinc-400 border border-gray-200/40 dark:border-zinc-750/50'
                  }`}>
                    {userPlan} {userPlan === 'Free' ? 'Boshlang\'ich' : ''}
                  </span>
                </div>
              </div>

              {/* Notice for Free Users */}
              {(userPlan !== 'Pro' && userPlan !== 'Enterprise') && (
                <div className="bg-gradient-to-r from-blue-500/10 to-indigo-500/10 border border-blue-500/20 rounded-2xl p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-zinc-100 flex items-center gap-1.5 leading-none">
                      <Star size={14} className="text-yellow-500 fill-yellow-500" />
                      Premium integratsiyalarni ko'rish ruxsati
                    </h3>
                    <p className="text-xs text-gray-650 dark:text-zinc-400 leading-relaxed max-w-2xl">
                      Siz xozirda oddiy (Boshlang'ich) tarifdasiz. Bizda <b>Control Chrome</b> kabi Premium integratsiyalarimiz mavjud bo'lib, ular faqat <b>Pro</b> yoki <b>Enterprise</b> tarifidagi foydalanuvchilarga ko'rinadi va foydalanish imkonini beradi. Ulanish uchun profilingiz tarifini yangilang!
                    </p>
                  </div>
                  <button 
                    onClick={() => setActiveTab('billing')}
                    className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-xl text-xs font-bold transition-all shrink-0 self-center"
                  >
                    Profilni yangilash
                  </button>
                </div>
              )}

              {/* Filters Bar & Search */}
              <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-gray-50 dark:bg-zinc-900/45 border border-gray-100 dark:border-zinc-850 p-4 rounded-2xl">
                <div className="flex flex-wrap gap-1.5 w-full md:w-auto">
                  {['All', 'Workspace', 'Communication', 'Payment', 'Productivity', 'AI Tools', 'Database', 'Infrastructure', 'Design'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedConnectorCat(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        selectedConnectorCat === cat
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800/50'
                      }`}
                    >
                      {cat === 'All' ? 'Barchasi' :
                       cat === 'Workspace' ? 'Workspace' :
                       cat === 'Communication' ? 'Aloqa' :
                       cat === 'Payment' ? 'To\'lovlar' :
                       cat === 'Productivity' ? 'Productivity' :
                       cat === 'AI Tools' ? 'AI & Scraping' :
                       cat === 'Database' ? 'Database' :
                       cat === 'Infrastructure' ? 'Infratuzilma' : 'Dizayn/Boshqa'}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-64 shrink-0">
                  <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Qidirish..."
                    value={connectorSearch}
                    onChange={(e) => setConnectorSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-zinc-900/60 border border-gray-200 dark:border-zinc-800 rounded-lg text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Connector Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(() => {
                  const connectorList = [
                    { name: 'Cloud', category: 'Infrastructure', desc: 'Bulutli xizmatlar, provayderlar va infratuzilmalarni boshqarish integratsiyasi.' },
                    { name: 'Resend', category: 'Communication', desc: 'Tranzaksion va marketing maillarni yuborish xizmati.' },
                    { name: 'Gmail', category: 'Workspace', desc: 'Xatlarni o\'qish, yozish va avtomatlashtirish integratsiyasi.' },
                    { name: 'Google Drive', category: 'Workspace', desc: 'Bulutli fayllarni yuklash, tahrirlash va saqlash.' },
                    { name: 'Telegram', category: 'Communication', desc: 'Telegram guruhlar va botlar uchun xabarlar integratsiyasi.' },
                    { name: 'Stripe', category: 'Payment', desc: 'Xalqaro to\'lovlar va hisob-kitoblarni qabul qilish tizimi.' },
                    { name: 'Paddle', category: 'Payment', desc: 'SaaS mahsulotlari uchun global billing va soliq billingi.' },
                    { name: 'Shopify', category: 'Payment', desc: 'Do\'kon mahsulotlari, buyurtmalar va mijozlar boshqaruvi.' },
                    { name: 'Algolia', category: 'Infrastructure', desc: 'Tezkor va aqlli qidiruv integratsiyasini yo\'lga qo\'yish.' },
                    { name: 'LinkedIn', category: 'Communication', desc: 'Kasbiy ijtimoiy tarmoqda post yozish va profillar tahlili.' },
                    { name: 'Replicate', category: 'AI Tools', desc: 'Ochiq kodli AI modellari va neyrotarmoqlarni ishga tushirish.' },
                    { name: 'Salesforce', category: 'Productivity', desc: 'Sotuvlar, mijozlar va biznes jarayonlarini avtomatlashtirish.' },
                    { name: 'Google Search Console', category: 'AI Tools', desc: 'Sayt qidiruv reytingi va organik trafikni kuzatish.' },
                    { name: 'Firecrawl', category: 'AI Tools', desc: 'Web sahifalarni tahlil qilish va ma\'lumotlarni yig\'ish.' },
                    { name: 'Google Sheets', category: 'Workspace', desc: 'Elektron jadvallar va real-vaqt ma\'lumotlar bazasi.' },
                    { name: 'Google Maps Platform', category: 'Workspace', desc: 'Xaritalar, marshrutlar va joylashuv ma\'lumotlari xizmati.' },
                    { name: 'Google Calendar', category: 'Workspace', desc: 'Taqvim tadbirlarini rejalashtirish va sinxronlash.' },
                    { name: 'Twilio', category: 'Communication', desc: 'SMS xabarlar va ovozli aloqalarni boshqarish.' },
                    { name: 'ElevenLabs', category: 'AI Tools', desc: 'Matnni inson ovoziga o\'xshash audiolarga sintezlash.' },
                    { name: 'Notion', category: 'Productivity', desc: 'Eslatmalar, wiki va loyihalar boshqaruvi tizimi.' },
                    { name: 'Google Docs', category: 'Workspace', desc: 'Hujjatlarni yaratish, o\'qish va hamkorlikda tahrirlash.' },
                    { name: 'Brevo', category: 'Communication', desc: 'SEO va email/SMS marketing kampaniyalarini yuritish.' },
                    { name: 'Airtable', category: 'Database', desc: 'Moslashuvchan va vizual jadvalli ma\'lumotlar jadvallari.' },
                    { name: 'Slack', category: 'Communication', desc: 'Jamoaviy chat va ish oqimlarini avtomatlashtirish.' },
                    { name: 'Microsoft Outlook', category: 'Workspace', desc: 'Outlook pochtasi va boshqa xizmatlari.' },
                    { name: 'HubSpot', category: 'Productivity', desc: 'Marketing va mijozlarga xizmat ko\'rsatish tizimi.' },
                    { name: 'Google Slides', category: 'Workspace', desc: 'Taqdimotlarni avtomatlashtirilgan yaratish.' },
                    { name: 'Microsoft Excel', category: 'Workspace', desc: 'Murakkab jadvallar va hisob-kitoblar tahlili.' },
                    { name: 'Microsoft OneDrive', category: 'Workspace', desc: 'Shaxsiy va korporativ hujjatlarni saqlash.' },
                    { name: 'Perplexity', category: 'AI Tools', desc: 'Kengaytirilgan qidiruv va ma\'lumotlar sintezi modeli.' },
                    { name: 'WordPress', category: 'Infrastructure', desc: 'Sayt maqolalari va kontentni boshqarish tizimi.' },
                    { name: 'Linear', category: 'Productivity', desc: 'Dasturchilar va mahsulot jamoalari uchun topshiriqlar.' },
                    { name: 'Microsoft Teams', category: 'Communication', desc: 'Korporativ aloqa va onlayn uchrashuvlar.' },
                    { name: 'Microsoft Word', category: 'Workspace', desc: 'Hujjatlar yozish va matn tahrirlash tizimi.' },
                    { name: 'Microsoft PowerPoint', category: 'Workspace', desc: 'Biznes va o\'quv taqdimotlari yaratish.' },
                    { name: 'Supabase', category: 'Database', desc: 'PostgreSQL bulutli bazasi va foydalanuvchilar auth tizimi.' },
                    { name: 'Canva', category: 'Design', desc: 'Brend elementlari, dizayn va vizual kontentlar API.' },
                    { name: 'Upwork', category: 'Productivity', desc: 'Masofaviy ishchilar va frilans loyihalar boshqaruvi.' },
                    { name: 'Spotify', category: 'Design', desc: 'Musiqa, pleylistlar va audio kontentlar boshqaruvi.' },
                    { name: 'Microsoft Learn', category: 'Design', desc: 'Kasbiy darsliklar, kurslar va ta\'lim yo\'llari API.' },
                    { name: 'Vercel', category: 'Infrastructure', desc: 'Frontend loyihalarini tezkor joylashtirish va monitoring.' },
                    { name: 'Control Chrome', category: 'Automation', isPremium: true, desc: 'Brauzerni to\'liq nazorat qilish va web-operatsiyalarni avtomatlashtirish.' },
                    { name: 'Apify', category: 'AI Tools', desc: 'Web scraperlar va ma\'lumot yig\'ish mashinalarini boshqarish.' },
                    { name: 'Blender', category: 'Design', desc: '3D modeling, renderlash va animatsiya integratsiyalari.' },
                  ];

                  const eligibleForPremium = userPlan === 'Pro' || userPlan === 'Enterprise';

                  const filtered = connectorList.filter(c => {
                    // Filter Premium connectors out if not Pro/Enterprise
                    if (c.isPremium && !eligibleForPremium) return false;

                    // Filter category
                    if (selectedConnectorCat !== 'All' && c.category !== selectedConnectorCat) return false;

                    // Filter search
                    if (connectorSearch.trim()) {
                      const query = connectorSearch.toLowerCase();
                      return c.name.toLowerCase().includes(query) || c.desc.toLowerCase().includes(query) || c.category.toLowerCase().includes(query);
                    }

                    return true;
                  });

                  if (filtered.length === 0) {
                    return (
                      <div className="col-span-full py-12 text-center text-gray-400 dark:text-zinc-500 font-medium">
                        Hech qanday connector topilmadi.
                      </div>
                    );
                  }

                  return filtered.map((conn) => {
                    return (
                      <div
                        key={conn.name}
                        className="p-5 rounded-2xl border border-gray-100 dark:border-zinc-850 bg-white dark:bg-zinc-900/40 hover:border-gray-200 dark:hover:border-zinc-800 transition-all duration-200 flex flex-col justify-between hover:shadow-sm group relative overflow-hidden text-left"
                      >
                        <div className="space-y-3.5">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-gray-50 dark:bg-zinc-800 flex items-center justify-center border border-gray-100 dark:border-zinc-750 shrink-0 text-gray-700 dark:text-zinc-350">
                                {conn.name === 'Gmail' || conn.name === 'Google Drive' || conn.name === 'Google Sheets' || conn.name === 'Google Calendar' || conn.name === 'Google Docs' || conn.name === 'Google Slides' || conn.name.includes('Google') || conn.name === 'Resend' ? (
                                  <svg viewBox="0 0 24 24" fill="none" className="w-5.5 h-5.5" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
                                  </svg>
                                ) : conn.name === 'Telegram' ? (
                                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5.5 h-5.5 text-[#229ED9]">
                                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1 .22-1.59.15-.15 2.71-2.48 2.76-2.69.01-.03.01-.14-.07-.2-.08-.06-.19-.04-.27-.02-.12.02-1.96 1.25-5.54 3.66-.52.36-1 .53-1.42.52-.47-.01-1.37-.27-2.03-.49-.82-.27-1.47-.41-1.42-.87.03-.24.36-.49.99-.74 3.89-1.69 6.48-2.8 7.78-3.33 3.7-1.52 4.47-1.78 4.97-1.79.11 0 .36.03.52.16.14.12.18.28.2.45-.02.07-.02.15-.02.22z"/>
                                  </svg>
                                ) : conn.name === 'Stripe' || conn.name === 'Paddle' ? (
                                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5.5 h-5.5 text-[#635BFF]">
                                    <path d="M13.962 7.411c0-1.134-.84-1.625-2.227-1.625-1.59 0-3.32.535-4.441 1.157L6 3.864c1.477-.665 3.754-1.154 5.952-1.154 4.195 0 6.643 2.01 6.643 5.433 0 4.192-5.717 4.925-5.717 6.494 0 .584.454.912 1.304.912 1.815 0 3.738-.696 4.98-1.393l1.114 3.056c-1.455.883-4.108 1.488-6.425 1.488-4.303 0-6.852-2.145-6.852-5.462 0-4.332 5.908-5.111 5.908-6.427z"/>
                                  </svg>
                                ) : conn.name === 'Slack' ? (
                                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5.5 h-5.5">
                                    <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523 2.528 2.528 0 0 1-2.522-2.523 2.528 2.528 0 0 1 2.522-2.52h2.52v2.52zm1.261 0a2.528 2.528 0 0 1 2.52-2.52h5.043a2.528 2.528 0 0 1 2.522 2.52v5.042a2.528 2.528 0 0 1-2.522 2.52H8.823a2.528 2.528 0 0 1-2.52-2.52v-5.042z" fill="#36C5F0" />
                                    <path d="M8.823 5.043a2.528 2.528 0 0 1 2.52-2.52 2.528 2.528 0 0 1 2.522 2.52v2.52h-2.522a2.528 2.528 0 0 1-2.52-2.52zm0 1.261a2.528 2.528 0 0 1 2.52 2.52v5.043a2.528 2.528 0 0 1-2.52 2.522H3.78a2.528 2.528 0 0 1-2.52-2.522V8.824a2.528 2.528 0 0 1 2.52-2.52h5.043z" fill="#2EB67D" />
                                    <path d="M18.958 8.824a2.528 2.528 0 0 1 2.522-2.52 2.528 2.528 0 0 1 2.52 2.52a2.528 2.528 0 0 1-2.52 2.52h-2.522V8.824zm-1.261 0a2.528 2.528 0 0 1-2.52 2.52h-5.043a2.528 2.528 0 0 1-2.522-2.52V3.782a2.528 2.528 0 0 1 2.522-2.52h5.043a2.528 2.528 0 0 1 2.52 2.52v5.042z" fill="#ECB22E" />
                                    <path d="M15.177 18.958a2.528 2.528 0 0 1-2.522 2.52 2.528 2.528 0 0 1-2.52-2.52v-2.522h2.52a2.528 2.528 0 0 1 2.522 2.522zm0-1.261a2.528 2.528 0 0 1-2.522-2.52v-5.043a2.528 2.528 0 0 1 2.522-2.52h5.042a2.528 2.528 0 0 1 2.52 2.52v5.043a2.528 2.528 0 0 1-2.52 2.52h-5.042z" fill="#E01E5A" />
                                  </svg>
                                ) : conn.name === 'Shopify' ? (
                                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5.5 h-5.5 text-[#96BF48]">
                                    <path d="M18.3 4.8l-4.1-3.6C13.8.9 13.3.7 12.8.7H8.3C7 .7 5.9 1.7 5.7 3L4.1 14.1c-.1.5.1 1.1.5 1.5l7 6.3c.3.3.7.4 1.1.4.4 0 .8-.2 1.1-.5l6.3-7c.4-.4.5-1 .3-1.5L18.3 4.8z"/>
                                  </svg>
                                ) : conn.name === 'Spotify' ? (
                                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5.5 h-5.5 text-[#1DB954]">
                                    <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.586 14.424c-.18.295-.565.387-.86.207-2.377-1.454-5.37-1.783-8.893-.982-.337.078-.67-.133-.748-.47-.078-.337.13-.67.468-.748 3.845-.877 7.14-.5 9.824 1.144.296.18.387.565.208.86zm1.224-2.72c-.227.368-.712.49-1.08.262-2.72-1.67-6.87-2.155-10.076-1.18-.413.125-.845-.107-.97-.522-.125-.413.11-.844.522-.97 3.666-1.114 8.24-.57 11.34 1.332.368.228.49.712.263 1.08zm.106-2.836C14.49 8.714 8.7 8.523 5.373 9.53a.87.87 0 1 1-.502-1.662c3.83-1.163 10.217-.94 14.17 1.408a.87.87 0 0 1-.486 1.688z"/>
                                  </svg>
                                ) : conn.name === 'Control Chrome' ? (
                                  <span className="text-blue-500 font-extrabold flex items-center justify-center text-lg">🌐</span>
                                ) : (
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5 text-gray-500 dark:text-zinc-400">
                                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" strokeLinecap="round" />
                                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" strokeLinecap="round" />
                                  </svg>
                                )}
                              </div>
                              <div className="text-left font-sans">
                                <h4 className="text-sm font-bold text-gray-950 dark:text-white flex items-center gap-1.5 leading-snug">
                                  {conn.name}
                                  {conn.isPremium && (
                                    <span className="text-[9px] bg-gradient-to-r from-yellow-500 to-amber-600 text-white font-extrabold px-1.5 py-0.5 rounded-full uppercase tracking-wider scale-90 origin-left">
                                      Premium
                                    </span>
                                  )}
                                </h4>
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none">{conn.category}</span>
                              </div>
                            </div>

                            <span className="text-[10px] font-extrabold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-1 rounded-full uppercase tracking-widest border border-blue-100/50 dark:border-blue-900/30">
                              Soon
                            </span>
                          </div>

                          <p className="text-xs text-gray-550 dark:text-zinc-400 leading-relaxed text-left line-clamp-2 h-10 group-hover:text-gray-700 dark:group-hover:text-zinc-300 transition-colors">
                            {conn.desc}
                          </p>
                        </div>

                        <div className="mt-4 pt-3.5 border-t border-gray-50 dark:border-zinc-850/60 flex items-center justify-between text-[11px] font-medium text-gray-400">
                          <span>Ulanish turi: API</span>
                          <span className="text-blue-500 font-bold group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5 pointer-events-none">
                            Tez orada
                            <ArrowRight size={12} />
                          </span>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </motion.div>
          )}

          {activeTab === 'domains' && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6 max-w-5xl text-gray-700 dark:text-[#f4f4f5]"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 dark:border-zinc-850 pb-5">
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white font-sans flex items-center gap-2">
                    <Globe size={22} className="text-blue-600 dark:text-blue-400" />
                    {currentLang === 'en' ? 'Workspace Domains' : currentLang === 'ru' ? 'Домены рабочего пространства' : 'Workspace Domains (Kastom domenlar)'}
                  </h1>
                  <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1">
                    {currentLang === 'en' ? 'Connect and configure your custom domain to your project.' : currentLang === 'ru' ? 'Подключите и настройте свой собственный домен для вашего проекта.' : 'Loyihangizga o\'zingizning shaxsiy domeningizni ulang va sozlang.'}
                  </p>
                </div>
              </div>

              {/* Add Custom Domain card */}
              <div className="bg-white dark:bg-[#121214]/60 border border-gray-100 dark:border-zinc-800/80 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="space-y-1 text-left">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                    {currentLang === 'en' ? 'Add new domain' : currentLang === 'ru' ? 'Добавить новый домен' : 'Yangi domen qo\'shish'}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-zinc-400">
                    {currentLang === 'en' ? 'Enter your custom domain name to link to our services.' : currentLang === 'ru' ? 'Введите имя вашего личного домена для привязки к нашим сервисам.' : 'Bizning xizmatlarga bog\'lash uchun shaxsiy donemingiz nomini kiriting.'}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder={currentLang === 'en' ? 'Example: mydomain.com' : currentLang === 'ru' ? 'Например: mydomain.ru' : 'Masalan: mydomain.uz'}
                      value={newDomain}
                      onChange={(e) => {
                        setNewDomain(e.target.value);
                        if (addDomainError) setAddDomainError('');
                      }}
                      className="w-full h-10 px-3 py-2 text-xs bg-gray-50 dark:bg-zinc-900/60 border border-gray-200 dark:border-zinc-800 rounded-lg text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                    {addDomainError && (
                      <p className="text-[10px] text-red-500 font-bold mt-1 text-left">{addDomainError}</p>
                    )}
                  </div>
                  <button
                    onClick={handleAddDomain}
                    className="h-10 px-5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs transition-all flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {currentLang === 'en' ? 'Add Domain' : currentLang === 'ru' ? 'Добавить домен' : 'Domen qo\'shish'}
                  </button>
                </div>
              </div>

              {/* DNS Instructions card */}
              <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 shadow-2xl text-zinc-100 space-y-5 select-none font-sans text-left">
                <div>
                  <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-1.5">
                    ⚙️ {currentLang === 'en' ? 'DNS Settings Instruction' : currentLang === 'ru' ? 'Инструкция по настройке DNS' : "DNS Sozlamalari ko'rsatmasi"}
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
                    {currentLang === 'en' ? 'Enter the following DNS records through your provider panel (GoDaddy, Cloudflare, etc.) to point your domain to the ZetAI platform:' : currentLang === 'ru' ? 'Введите следующие DNS-записи через панель вашего провайдера (GoDaddy, Cloudflare и т.д.), чтобы направить ваш домен на платформу ZetAI:' : "Domeniningizni ZetAI platformasiga yo'naltirish uchun provayderingiz paneli (GoDaddy, Cloudflare, Reg.ru va h.k.) orqali quyidagi DNS yozuvlarini kiriting:"}
                  </p>
                </div>

                <div className="overflow-x-auto border border-zinc-800/80 rounded-xl bg-zinc-950/20">
                  <table className="w-full text-xs text-left font-mono">
                    <thead className="bg-zinc-900 text-zinc-400 text-[10px] font-black uppercase tracking-wider border-b border-zinc-800/70">
                      <tr>
                        <th className="px-4 py-3">{currentLang === 'en' ? 'Type' : currentLang === 'ru' ? 'Тип' : 'Turi (Type)'}</th>
                        <th className="px-4 py-3">{currentLang === 'en' ? 'Host' : currentLang === 'ru' ? 'Хост' : 'Xost (Host)'}</th>
                        <th className="px-4 py-3">{currentLang === 'en' ? 'Value/IP' : currentLang === 'ru' ? 'Значение/IP' : 'Qiymati (Value/IP)'}</th>
                        <th className="px-4 py-3">TTL</th>
                        <th className="px-4 py-3">{currentLang === 'en' ? 'Status' : currentLang === 'ru' ? 'Статус' : 'Holat'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/50 text-zinc-300">
                      <tr>
                        <td className="px-4 py-3.5 font-bold text-blue-400">A Record</td>
                        <td className="px-4 py-3.5">@</td>
                        <td className="px-4 py-3.5">185.196.220.10</td>
                        <td className="px-4 py-3.5">Auto</td>
                        <td className="px-4 py-3.5 text-emerald-500 font-bold flex items-center gap-1">
                          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          {currentLang === 'en' ? 'Active' : currentLang === 'ru' ? 'Активен' : 'Faol'}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3.5 font-bold text-blue-400">CNAME</td>
                        <td className="px-4 py-3.5">www</td>
                        <td className="px-4 py-3.5">cname.zetai.uz</td>
                        <td className="px-4 py-3.5">Auto</td>
                        <td className="px-4 py-3.5 text-emerald-500 font-bold flex items-center gap-1">
                          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          {currentLang === 'en' ? 'Active' : currentLang === 'ru' ? 'Активен' : 'Faol'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Configured Domains List */}
              <div className="space-y-3 text-left">
                <h3 className="text-xs font-black uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                  {currentLang === 'en' ? 'List of connected domains' : currentLang === 'ru' ? 'Список подключенных доменов' : 'Siz ulagan domenlar ro\'yxati'} ({domains.length})
                </h3>

                <div className="space-y-3">
                  {domains.map((domain) => (
                    <div
                      key={domain}
                      className="flex items-center justify-between p-4 bg-white dark:bg-[#121214]/60 border border-gray-100 dark:border-zinc-800/80 rounded-2xl hover:border-gray-250 dark:hover:border-zinc-700 hover:shadow-sm transition-all text-left"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-100/40 dark:border-blue-900/10">
                          <Globe size={18} />
                        </div>
                        <div className="space-y-0.5">
                          <h4 className="text-sm font-bold text-gray-950 dark:text-white flex items-center gap-2">
                            {domain}
                            <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          </h4>
                          <p className="text-[10px] text-gray-400 flex items-center gap-2">
                            <span className="font-mono text-emerald-600 dark:text-emerald-400">DNS Configured & SSL Active</span>
                            <span>•</span>
                            <span>{currentLang === 'en' ? 'Your domain is active' : currentLang === 'ru' ? 'Ваш домен активен' : 'Sizning domeningiz faol'}</span>
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => handleDeleteDomain(domain)}
                        className="px-3 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/10 rounded-lg transition-all"
                      >
                        {currentLang === 'en' ? 'Disconnect' : currentLang === 'ru' ? 'Отключить' : 'Tizimdan uzish'}
                      </button>
                    </div>
                  ))}

                  {domains.length === 0 && (
                    <div className="py-12 text-center text-gray-400 dark:text-zinc-500 border border-dashed border-gray-200 dark:border-zinc-800 rounded-2xl">
                      {currentLang === 'en' ? 'No connected custom domains found. Enter a new domain above!' : currentLang === 'ru' ? 'Нет подключенных доменов. Введите новый домен выше!' : 'Ulangan kastom domenlar mavjud emas. Yuqoridan yangi domen kiriting!'}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'skills' && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6 max-w-5xl text-gray-700 dark:text-[#f4f4f5]"
            >
              {/* Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white font-sans">Skills</h1>
                  <p className="text-sm text-gray-650 dark:text-zinc-400 mt-1.5 leading-relaxed flex items-center gap-1.5 flex-wrap">
                    <span>Reusable instructions your agents can apply whenever they're at work.</span>
                    <AlertCircle size={14} className="text-gray-400 dark:text-zinc-500 scale-90" />
                  </p>
                </div>
              </div>

              {/* Workspace skills card */}
              <div className="bg-white dark:bg-[#121214]/60 border border-gray-100 dark:border-zinc-800/80 rounded-2xl overflow-hidden shadow-xl p-6 space-y-6">
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-zinc-800/60 pb-5">
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-gray-900 dark:text-white">Workspace skills</h2>
                    <p className="text-xs text-gray-500 dark:text-zinc-400">
                      Shared with every project in this workspace, so the agent can use them anywhere.
                    </p>
                  </div>
                  <button 
                    onClick={() => {
                      setEditingSkillId(null);
                      setNewSkillName('');
                      setNewSkillDesc('');
                      setNewSkillInstructions('');
                      setShowAddSkillForm(!showAddSkillForm);
                    }}
                    className="h-9 px-4 bg-[#121214] hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white rounded-xl flex items-center gap-1.5 text-xs font-bold transition-all"
                  >
                    <Plus size={14} />
                    <span>Add</span>
                    <ChevronDown size={12} className="opacity-70" />
                  </button>
                </div>

                {/* Add / Edit Skill Inline Form */}
                {showAddSkillForm && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="bg-zinc-50 dark:bg-zinc-900/40 border border-gray-200 dark:border-zinc-800 rounded-xl p-4 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
                        {editingSkillId ? 'Edit Skill' : 'Create a New Skill'}
                      </h3>
                      <button 
                        onClick={() => setShowAddSkillForm(false)}
                        className="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200"
                      >
                        <X size={16} />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-gray-600 dark:text-zinc-400">Skill Name</label>
                        <input 
                          type="text"
                          placeholder="e.g. Python Expert"
                          value={newSkillName}
                          onChange={e => setNewSkillName(e.target.value)}
                          className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-gray-200 dark:border-zinc-800 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-gray-600 dark:text-zinc-400">Short Description</label>
                        <input 
                          type="text"
                          placeholder="e.g. Generates production-ready FastAPI apps"
                          value={newSkillDesc}
                          onChange={e => setNewSkillDesc(e.target.value)}
                          className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-gray-200 dark:border-zinc-800 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-gray-600 dark:text-zinc-400">Instruction Prompt (Rules for the AI)</label>
                      <textarea 
                        rows={4}
                        placeholder="Write dynamic instructions, constraints, and instructions for how the AI should apply this skill..."
                        value={newSkillInstructions}
                        onChange={e => setNewSkillInstructions(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-zinc-950 border border-gray-200 dark:border-zinc-800 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-purple-500 font-mono text-xs"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        onClick={() => setShowAddSkillForm(false)}
                        className="px-4 py-2 text-xs font-semibold text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-850 rounded-lg transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSaveSkill}
                        className="px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                      >
                        {editingSkillId ? 'Save Changes' : 'Create Skill'}
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* Body elements */}
                {skills.length === 0 ? (
                  <div className="border border-dashed border-gray-200 dark:border-zinc-800 rounded-xl py-12 flex flex-col items-center justify-center text-center">
                    <p className="text-sm text-gray-500 dark:text-zinc-400 font-medium">No skills found.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {skills.map(skill => (
                      <div 
                        key={skill.id}
                        className="flex items-start justify-between p-4 border border-gray-105 dark:border-zinc-800/80 rounded-xl hover:border-gray-300 dark:hover:border-zinc-700 hover:bg-gray-50/50 dark:hover:bg-zinc-900/10 transition-all"
                      >
                        <div className="space-y-1 flex-1 min-w-0 pr-4">
                          <h3 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                            <span>{skill.name}</span>
                            <span className="text-[9px] px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 rounded-full font-bold">Active</span>
                          </h3>
                          {skill.description && (
                            <p className="text-xs text-gray-500 dark:text-zinc-400">{skill.description}</p>
                          )}
                          <div className="mt-2.5 p-2 bg-gray-50 dark:bg-zinc-900/60 rounded border border-gray-100 dark:border-zinc-850 text-[11px] font-mono text-gray-650 dark:text-zinc-300 max-h-24 overflow-y-auto whitespace-pre-wrap text-left">
                            {skill.instructions}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleStartEditSkill(skill)}
                            className="p-1.5 hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white rounded-lg transition-colors"
                            title="Edit"
                          >
                            <Settings size={14} className="stroke-[2.2]" />
                          </button>
                          <button
                            onClick={() => handleDeleteSkill(skill.id)}
                            className="p-1.5 hover:bg-red-50 dark:hover:bg-red-950/20 text-gray-405 hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={14} className="stroke-[2.2]" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
                  </motion.div>
          )}

          {activeTab !== 'workspace' && activeTab !== 'team' && activeTab !== 'billing' && activeTab !== 'git' && activeTab !== 'connectors' && activeTab !== 'skills' && activeTab !== 'domains' && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                <AlertCircle size={32} className="text-gray-300" />
              </div>
              <h2 className="text-xl font-bold text-gray-900">Ushbu bo'lim tez orada ochiladi</h2>
              <p className="text-gray-500 mt-2 max-w-sm">
                Siz tanlagan "{sidebarItems.find(i => i.id === activeTab)?.label}" bo'limi ustida ish ketmoqda.
              </p>
              <button 
                onClick={() => setActiveTab('workspace')}
                className="mt-6 px-6 py-2 bg-white border border-gray-200 rounded-xl text-sm font-bold hover:bg-gray-50 transition-colors"
              >
                Orqaga (Workspace)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
