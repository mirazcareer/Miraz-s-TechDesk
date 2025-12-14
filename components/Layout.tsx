import React, { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  FileText, 
  Briefcase, 
  MessageSquare, 
  Clock, 
  Cpu, 
  Menu, 
  X,
  List,
  GitCommit,
  Languages,
  Mic,
  Activity,
  History,
  FileSearch,
  BarChart3,
  Layers,
  Database,
  FileStack,
  Share2,
  Workflow,
  Table,
  Code,
  CalendarDays,
  ShieldAlert,
  Repeat,
  Users,
  FileWarning,
  FileSignature,
  Flag,
  Target,
  Coins,
  Sun,
  Moon,
  ChevronRight
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  // Default to light theme
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') as 'light' | 'dark' || 'light';
    }
    return 'light';
  });
  
  const location = useLocation();

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const mainNavItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Business Analysis', path: '/ba', icon: FileText },
    { name: 'Project Management', path: '/pm', icon: Briefcase },
    { name: 'CV Review', path: '/cv-review', icon: FileSearch },
    { name: 'Proposal Review', path: '/proposal-review', icon: FileSignature },
    { name: 'Meeting Minutes', path: '/comms', icon: MessageSquare },
    { name: 'History', path: '/history', icon: Clock },
  ];

  const getSubMenuItems = () => {
    const path = location.pathname;
    const search = location.search;

    if (path === '/' || path === '') {
      return [
        { name: 'Overview', path: '/', icon: Activity },
      ];
    }
    if (path.startsWith('/ba')) {
      return [
        { name: 'Full Project Analysis', path: '/ba?mode=ComprehensiveReport', icon: FileStack },
        { name: 'User Stories', path: '/ba?mode=UserStories', icon: List },
        { name: 'BDD Scenarios', path: '/ba?mode=BDD', icon: Code },
        { name: 'BRD Draft', path: '/ba?mode=BRD', icon: FileText },
        { name: 'SRS Document', path: '/ba?mode=SRS', icon: Layers },
        { name: 'Traceability Matrix', path: '/ba?mode=RTM', icon: Table },
        { name: 'Data Dictionary', path: '/ba?mode=DataDictionary', icon: Database },
        { name: 'ERD Diagram', path: '/ba?mode=ERD', icon: Database },
        { name: 'DFD Diagram', path: '/ba?mode=DFD', icon: Share2 },
        { name: 'Sequence Diagram', path: '/ba?mode=SequenceDiagram', icon: Workflow },
        { name: 'Process Flow', path: '/ba?mode=ProcessFlow', icon: GitCommit },
        { name: 'Gap Analysis', path: '/ba?mode=GapAnalysis', icon: Activity },
        { name: 'Feature List', path: '/ba?mode=FeatureList', icon: List },
      ];
    }
    if (path.startsWith('/pm')) {
      return [
        { name: 'Project Charter', path: '/pm?mode=ProjectCharter', icon: Flag },
        { name: 'Scrum Plan', path: '/pm?mode=ScrumPlan', icon: Target },
        { name: 'Project Breakdown (WBS)', path: '/pm?mode=ProjectBreakdown', icon: Layers },
        { name: 'Cost & Budget', path: '/pm?mode=CostEstimation', icon: Coins },
        { name: 'Visual Gantt Chart', path: '/pm?mode=GanttChart', icon: CalendarDays },
        { name: 'RAID Log', path: '/pm?mode=RAIDLog', icon: ShieldAlert },
        { name: 'Agile Retrospective', path: '/pm?mode=Retrospective', icon: Repeat },
        { name: 'RACI Matrix', path: '/pm?mode=RACI', icon: Users },
        { name: 'Change Request (CR)', path: '/pm?mode=ChangeRequest', icon: FileWarning },
        { name: 'Status Report', path: '/pm?mode=StatusReport', icon: Activity },
      ];
    }
    if (path.startsWith('/cv-review')) {
      return [
        { name: 'Analytics Report', path: '/cv-review', icon: BarChart3 },
      ];
    }
    if (path.startsWith('/proposal-review')) {
      return [
        { name: 'Proposal Analytics', path: '/proposal-review', icon: BarChart3 },
      ];
    }
    if (path.startsWith('/comms')) {
      return [
        { name: 'Meeting Minutes', path: '/comms?mode=MeetingMinutes', icon: Mic },
        { name: 'Translator', path: '/comms?mode=Translator', icon: Languages },
      ];
    }
    if (path.startsWith('/history')) {
      return [
        { name: 'Timeline', path: '/history', icon: History },
      ];
    }
    return [];
  };

  const subMenuItems = getSubMenuItems();
  const currentSectionName = mainNavItems.find(item => 
    item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
  )?.name || 'Menu';

  return (
    <div className="flex flex-col h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-sans overflow-hidden transition-colors duration-300">
      {/* Top Header */}
      <header className="h-16 bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-6 z-30 shrink-0 shadow-sm dark:shadow-none transition-colors duration-300">
        <div className="flex items-center space-x-3 w-auto md:w-64">
           <div className="p-1.5 bg-indigo-600 rounded-lg shadow-lg shadow-indigo-500/20">
            <Cpu size={20} className="text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">AI Analyst & Coordinator</span>
        </div>

        {/* Desktop Main Nav - Integrated into Header for cleaner look */}
        <nav className="hidden md:flex items-center space-x-1 flex-1 px-8 justify-start overflow-x-auto no-scrollbar">
           {mainNavItems.map((item) => (
             <NavLink
               key={item.path}
               to={item.path}
               className={({ isActive }) =>
                 `flex items-center space-x-2 px-3 py-2 rounded-lg text-xs font-semibold transition-all duration-200 whitespace-nowrap ${
                   isActive
                     ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white ring-1 ring-slate-200 dark:ring-slate-700'
                     : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/50'
                 }`
               }
             >
               {({ isActive }) => (
                 <>
                   <item.icon size={16} className={isActive ? "text-indigo-600 dark:text-indigo-400" : ""} />
                   <span>{item.name}</span>
                 </>
               )}
             </NavLink>
           ))}
        </nav>

        {/* Theme Toggle & Mobile Menu */}
        <div className="flex items-center space-x-3">
            <button
                onClick={toggleTheme}
                className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button 
                className="md:hidden p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
                {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Left Sidebar (Sub-menu) */}
        <aside className={`
            absolute inset-y-0 left-0 z-20 w-64 bg-white dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 transform transition-transform duration-300 md:relative md:translate-x-0
            ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
        `}>
          <div className="flex flex-col h-full">
            <div className="p-6 pb-2">
              <div className="flex items-center space-x-2 text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 px-2">
                <span>{currentSectionName} Tools</span>
              </div>
            </div>
            
            <div className="space-y-1 overflow-y-auto flex-1 px-4 pb-4 custom-scrollbar">
               {/* Mobile Only: Show Main Nav items here too if sidebar is open */}
               <div className="md:hidden space-y-1 mb-6 border-b border-slate-200 dark:border-slate-800 pb-4">
                 {mainNavItems.map(item => (
                   <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={({ isActive }) => `
                      flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium
                      ${isActive ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}
                    `}
                   >
                     <item.icon size={18} />
                     <span>{item.name}</span>
                   </NavLink>
                 ))}
               </div>

               {subMenuItems.map((item) => {
                 // Custom active check for query params
                 const isActive = location.pathname === item.path.split('?')[0] && 
                                  location.search === (item.path.includes('?') ? `?${item.path.split('?')[1]}` : '');
                 
                 const isSelected = item.path.includes('?') 
                    ? location.search.includes(item.path.split('?')[1])
                    : (location.pathname === item.path && location.search === '');

                 const isBADefault = location.pathname === '/ba' && location.search === '' && item.name === 'User Stories';
                 const isCommsDefault = location.pathname === '/comms' && location.search === '' && item.name === 'Meeting Minutes';
                 const isCVDefault = location.pathname === '/cv-review' && location.search === '' && item.name === 'Analytics Report';
                 const isProposalDefault = location.pathname === '/proposal-review' && location.search === '' && item.name === 'Proposal Analytics';
                 const isPMDefault = location.pathname === '/pm' && location.search === '' && item.name === 'Status Report'; 
                 
                 const finalActive = isSelected || isBADefault || isCommsDefault || isCVDefault || isPMDefault || isProposalDefault;

                 return (
                   <NavLink
                     key={item.name}
                     to={item.path}
                     onClick={() => setIsMobileMenuOpen(false)}
                     className={`
                       flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-all duration-200 group
                       ${finalActive 
                         ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-semibold shadow-sm' 
                         : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white'
                       }
                     `}
                   >
                     <div className="flex items-center space-x-3">
                       <item.icon size={18} className={finalActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300'} />
                       <span>{item.name}</span>
                     </div>
                     {finalActive && <ChevronRight size={14} className="text-indigo-400" />}
                   </NavLink>
                 );
               })}
            </div>
            
             <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 mt-auto">
               <div className="text-[10px] text-slate-400 dark:text-slate-600 text-center font-medium">
                 Adaptive Workspace v2.2
               </div>
            </div>
          </div>
        </aside>

        {/* Overlay for mobile */}
        {isMobileMenuOpen && (
          <div 
            className="absolute inset-0 z-10 bg-slate-900/20 backdrop-blur-sm md:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          ></div>
        )}

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-900 p-6 md:p-10 transition-colors duration-300 scroll-smooth">
           <div className="max-w-7xl mx-auto">
             {children}
           </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;