
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  FileText, 
  Briefcase, 
  MessageSquare, 
  ArrowRight, 
  Zap, 
  Activity, 
  BarChart3, 
  Clock, 
  Layers,
  Search,
  FileSignature,
  PieChart as PieChartIcon,
  Calendar,
  Sparkles,
  Target,
  AlertTriangle,
  CheckCircle2,
  Filter,
  X,
  TrendingUp,
  Plus,
  MoreHorizontal,
  ChevronRight,
  User,
  Layout
} from 'lucide-react';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend, 
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { getHistory } from '../services/historyService';
import { HistoryItem, ToolType } from '../types';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [stats, setStats] = useState({
    totalDocs: 0,
    mostUsed: 'None',
    velocity: 0
  });
  const [chartData, setChartData] = useState<{name: string, value: number, color: string}[]>([]);
  const [weeklyData, setWeeklyData] = useState<{name: string, value: number}[]>([]);
  
  // KPI State
  const [kpiData, setKpiData] = useState({
    clarityScore: 0,
    completionRate: 0,
    riskRate: 0,
    riskTrend: [] as any[]
  });

  // Interactivity State
  const [filterCategory, setFilterCategory] = useState<string | null>(null);

  useEffect(() => {
    const data = getHistory();
    setHistory(data);

    if (data.length > 0) {
      // 1. Basic Stats
      const total = data.length;
      const today = new Date();
      today.setHours(0,0,0,0);
      const docsToday = data.filter(item => item.timestamp >= today.getTime()).length;

      // 2. Weekly Data Calculation
      const last7Days = [];
      for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          d.setHours(0,0,0,0);
          const nextDay = new Date(d);
          nextDay.setDate(d.getDate() + 1);
          
          const count = data.filter(item => item.timestamp >= d.getTime() && item.timestamp < nextDay.getTime()).length;
          last7Days.push({
              name: d.toLocaleDateString('en-US', { weekday: 'short' }),
              value: count
          });
      }
      setWeeklyData(last7Days);

      // 3. Category Grouping
      const counts: Record<string, number> = {};
      let baCount = 0;
      let pmCount = 0;
      let riskCount = 0;

      data.forEach(item => {
        let category = 'Other';
        if (item.type.startsWith('BA')) { category = 'Analysis'; baCount++; }
        else if (item.type.startsWith('PM')) { 
            category = 'Project Mgmt'; 
            pmCount++; 
            if (item.type === ToolType.PM_RAID || item.type === ToolType.PM_STATUS) riskCount++;
        }
        else if (item.type.includes('COMMS') || item.type.includes('MEETING')) category = 'Comms';
        else if (item.type === ToolType.PROPOSAL_REVIEW) category = 'Proposal';
        else if (item.type.includes('CV')) category = 'Recruitment';
        
        counts[category] = (counts[category] || 0) + 1;
      });

      const topCategory = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None';

      // 4. Prepare Pie Chart Data
      const COLORS: Record<string, string> = {
        'Analysis': '#3b82f6',    // Blue-500
        'Project Mgmt': '#8b5cf6', // Violet-500
        'Comms': '#06b6d4',       // Cyan-500
        'Proposal': '#f59e0b',    // Amber-500
        'Recruitment': '#10b981', // Emerald-500
        'Other': '#64748b'        // Slate-500
      };

      const formattedChartData = Object.keys(counts).map(key => ({
        name: key,
        value: counts[key],
        color: COLORS[key] || '#64748b'
      }));

      setStats({
        totalDocs: total,
        mostUsed: topCategory,
        velocity: docsToday
      });
      setChartData(formattedChartData);

      // 5. Generate Synthetic KPIs based on usage
      const clarity = Math.min(98, 65 + (baCount * 2));
      const completion = Math.min(100, 40 + (total * 1.5));
      const riskRateVal = pmCount > 0 ? Math.round((riskCount / pmCount) * 100) : 0;

      const trendData = [
        { v: riskRateVal - 10 }, { v: riskRateVal - 5 }, { v: riskRateVal + 2 }, 
        { v: riskRateVal - 2 }, { v: riskRateVal + 5 }, { v: riskRateVal }
      ];

      setKpiData({
        clarityScore: clarity,
        completionRate: completion,
        riskRate: riskRateVal,
        riskTrend: trendData
      });
    }
  }, []);

  const getToolIcon = (type: ToolType) => {
    switch (type) {
      case ToolType.BA_REQUIREMENTS: return <FileText size={18} className="text-blue-500 dark:text-blue-400" />;
      case ToolType.PM_STATUS: return <Briefcase size={18} className="text-violet-500 dark:text-violet-400" />;
      case ToolType.PM_PROJECT_BREAKDOWN: return <Layers size={18} className="text-violet-500 dark:text-violet-400" />;
      case ToolType.COMMS_TRANSLATOR: return <MessageSquare size={18} className="text-cyan-500 dark:text-cyan-400" />;
      case ToolType.MEETING_MINUTES: return <MessageSquare size={18} className="text-cyan-500 dark:text-cyan-400" />;
      case ToolType.PROPOSAL_REVIEW: return <FileSignature size={18} className="text-amber-500 dark:text-amber-400" />;
      case ToolType.PM_GANTT: return <Calendar size={18} className="text-emerald-500 dark:text-emerald-400" />;
      case ToolType.PM_RAID: return <AlertTriangle size={18} className="text-red-500 dark:text-red-400" />;
      default: return <FileText size={18} />;
    }
  };

  const getCategoryFromType = (type: ToolType): string => {
    if (type.startsWith('BA')) return 'Analysis';
    if (type.startsWith('PM')) return 'Project Mgmt';
    if (type.includes('COMMS') || type.includes('MEETING')) return 'Comms';
    if (type === ToolType.PROPOSAL_REVIEW) return 'Proposal';
    if (type.includes('CV')) return 'Recruitment';
    return 'Other';
  };

  const handleChartClick = (data: any) => {
    if (data && data.name) {
        setFilterCategory(data.name === filterCategory ? null : data.name);
    }
  };

  const filteredHistory = filterCategory 
    ? history.filter(item => getCategoryFromType(item.type) === filterCategory)
    : history;

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  };

  return (
    <div className="space-y-8 animate-fade-in pb-8">
      
      {/* 1. Enhanced Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
            <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              {getGreeting()}, <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-purple-500">Miraz</span>
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mt-1 flex items-center">
               Your adaptive workspace is ready.
            </p>
        </div>
        <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center px-4 py-2 bg-white dark:bg-slate-800 rounded-full border border-slate-200 dark:border-slate-700 shadow-sm text-sm font-medium text-slate-600 dark:text-slate-300">
               <Calendar size={14} className="mr-2 text-indigo-500"/> 
               {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
            </div>
            <button 
              onClick={() => navigate('/ba?mode=UserStories')}
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full font-semibold transition-all shadow-lg shadow-indigo-500/20 active:scale-95"
            >
              <Plus size={18} />
              <span>Create New</span>
            </button>
        </div>
      </div>

      {/* 2. Modern KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* KPI 1: Efficiency */}
          <div className="group bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm hover:shadow-md transition-all relative overflow-hidden">
              <div className="flex justify-between items-start">
                  <div>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Efficiency Score</p>
                      <h3 className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{stats.velocity * 10 + 50}<span className="text-sm text-slate-400 ml-1">pts</span></h3>
                  </div>
                  <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-600 dark:text-blue-400">
                      <Zap size={20} />
                  </div>
              </div>
              <div className="mt-4">
                  <div className="w-full bg-slate-100 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                     <div className="bg-blue-500 h-full rounded-full transition-all duration-1000" style={{ width: `${Math.min(100, stats.velocity * 10 + 50)}%` }}></div>
                  </div>
                  <p className="text-xs text-slate-500 mt-2 flex items-center">
                     <span className="text-emerald-500 font-bold mr-1 flex items-center"><TrendingUp size={10} className="mr-0.5"/>High</span> activity level today
                  </p>
              </div>
          </div>

          {/* KPI 2: Clarity Quality */}
          <div className="group bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm hover:shadow-md transition-all relative overflow-hidden">
               <div className="flex justify-between items-start">
                  <div>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Artifact Clarity</p>
                      <h3 className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{kpiData.clarityScore}%</h3>
                  </div>
                  <div className="p-2.5 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg text-emerald-600 dark:text-emerald-400">
                      <Target size={20} />
                  </div>
              </div>
               <div className="mt-4 flex items-end justify-between h-8">
                  <div className="flex gap-1 h-full items-end">
                      {[40, 60, 45, 70, 50, kpiData.clarityScore].map((h, i) => (
                          <div key={i} className="w-2 bg-emerald-200 dark:bg-emerald-900/40 rounded-t-sm" style={{ height: `${h}%` }}></div>
                      ))}
                  </div>
                  <p className="text-xs text-slate-500">AI Analysis Avg</p>
               </div>
          </div>

          {/* KPI 3: Risk Monitor */}
          <div className="group bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm hover:shadow-md transition-all relative overflow-hidden">
              <div className="flex justify-between items-start mb-2">
                   <div>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Risk Index</p>
                      <h3 className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{kpiData.riskRate}</h3>
                  </div>
                  <div className="p-2.5 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-amber-600 dark:text-amber-400">
                      <AlertTriangle size={20} />
                  </div>
              </div>
               <div className="h-10 w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                      <AreaChart data={kpiData.riskTrend}>
                          <defs>
                              <linearGradient id="colorRiskSmall" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2}/>
                                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                              </linearGradient>
                          </defs>
                          <Area type="monotone" dataKey="v" stroke="#f59e0b" strokeWidth={2} fill="url(#colorRiskSmall)" />
                      </AreaChart>
                  </ResponsiveContainer>
              </div>
          </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Analytics & Timeline (2/3 width) */}
        <div className="lg:col-span-2 space-y-8">
            
            {/* Analytics Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Weekly Activity Bar Chart */}
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center">
                            <BarChart3 size={16} className="mr-2 text-indigo-500" />
                            Weekly Output
                        </h3>
                    </div>
                    <div className="h-[180px] w-full">
                        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                            <BarChart data={weeklyData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
                                <XAxis 
                                    dataKey="name" 
                                    axisLine={false} 
                                    tickLine={false} 
                                    tick={{fontSize: 10, fill: '#94a3b8'}} 
                                    dy={10}
                                />
                                <RechartsTooltip 
                                    cursor={{fill: '#f1f5f9', opacity: 0.5}}
                                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '12px' }}
                                />
                                <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={20} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Work Distribution Donut */}
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm relative">
                     <div className="flex items-center justify-between mb-2">
                        <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center">
                            <PieChartIcon size={16} className="mr-2 text-blue-500" />
                            Distribution
                        </h3>
                         {filterCategory && (
                            <button 
                                onClick={() => setFilterCategory(null)}
                                className="text-[10px] flex items-center bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded-full text-slate-500 hover:text-slate-900 transition-colors"
                            >
                                <X size={10} className="mr-1"/> Clear
                            </button>
                        )}
                    </div>
                    <div className="h-[200px] w-full relative">
                         <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                                <PieChart>
                                    <Pie
                                        data={chartData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={55}
                                        outerRadius={75}
                                        paddingAngle={4}
                                        dataKey="value"
                                        onClick={handleChartClick}
                                        cornerRadius={4}
                                        stroke="none"
                                    >
                                        {chartData.map((entry, index) => (
                                            <Cell 
                                                key={`cell-${index}`} 
                                                fill={entry.color} 
                                                opacity={filterCategory && filterCategory !== entry.name ? 0.3 : 1}
                                            />
                                        ))}
                                    </Pie>
                                    <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', fontSize: '12px' }} />
                                    <Legend 
                                        verticalAlign="bottom" 
                                        height={24} 
                                        iconSize={6}
                                        wrapperStyle={{ fontSize: '10px', fontWeight: 500 }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                            {/* Center Label */}
                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-6">
                                <span className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalDocs}</span>
                                <span className="text-[10px] text-slate-400 uppercase tracking-wide">Total</span>
                            </div>
                    </div>
                </div>
            </div>

            {/* Timeline / Recent Activity */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center">
                        <Activity className="mr-2 text-indigo-500" size={20} />
                        Recent Timeline
                    </h3>
                    <Link to="/history" className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium">View All History</Link>
                </div>
                
                <div className="relative pl-4 border-l border-slate-200 dark:border-slate-700 space-y-8">
                    {filteredHistory.length > 0 ? (
                        filteredHistory.slice(0, 5).map((item, idx) => (
                             <div key={item.id} className="relative group cursor-pointer" onClick={() => navigate('/history')}>
                                {/* Timeline Dot */}
                                <div className="absolute -left-[21px] top-1.5 w-3 h-3 rounded-full border-2 border-white dark:border-slate-800 bg-indigo-500 shadow-sm group-hover:scale-125 transition-transform"></div>
                                
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                            {item.type.replace(/_/g, ' ')} Generated
                                        </p>
                                        <p className="text-xs text-slate-500 mt-1 line-clamp-1 max-w-md">
                                            {item.query.substring(0, 80)}...
                                        </p>
                                    </div>
                                    <div className="flex flex-col items-end">
                                        <span className="text-[10px] font-mono text-slate-400 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                                            {new Date(item.timestamp).toLocaleDateString()}
                                        </span>
                                        <span className="text-[10px] text-slate-400 mt-1">
                                            {new Date(item.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                        </span>
                                    </div>
                                </div>
                             </div>
                        ))
                    ) : (
                        <div className="py-8 text-center text-slate-400 text-sm">No recent activity</div>
                    )}
                </div>
            </div>
        </div>

        {/* Right Column: Actions & Navigation (1/3 width) */}
        <div className="space-y-6">
            
            {/* Quick Launch Grid */}
            <div className="bg-gradient-to-br from-indigo-600 to-purple-700 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
                <div className="absolute top-0 right-0 -mr-8 -mt-8 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                <h3 className="text-lg font-bold mb-4 flex items-center relative z-10"><Zap className="mr-2" size={20}/> Quick Launch</h3>
                
                <div className="grid grid-cols-2 gap-3 relative z-10">
                    <Link to="/ba?mode=UserStories" className="bg-white/10 hover:bg-white/20 backdrop-blur-sm p-3 rounded-xl border border-white/10 transition-all hover:-translate-y-1 flex flex-col items-center text-center group">
                        <FileText size={24} className="mb-2 text-blue-200 group-hover:text-white transition-colors" />
                        <span className="text-xs font-semibold">User Story</span>
                    </Link>
                    <Link to="/pm?mode=StatusReport" className="bg-white/10 hover:bg-white/20 backdrop-blur-sm p-3 rounded-xl border border-white/10 transition-all hover:-translate-y-1 flex flex-col items-center text-center group">
                        <Briefcase size={24} className="mb-2 text-violet-200 group-hover:text-white transition-colors" />
                        <span className="text-xs font-semibold">Status Report</span>
                    </Link>
                    <Link to="/comms?mode=MeetingMinutes" className="bg-white/10 hover:bg-white/20 backdrop-blur-sm p-3 rounded-xl border border-white/10 transition-all hover:-translate-y-1 flex flex-col items-center text-center group">
                        <MessageSquare size={24} className="mb-2 text-cyan-200 group-hover:text-white transition-colors" />
                        <span className="text-xs font-semibold">Minutes</span>
                    </Link>
                    <Link to="/cv-review" className="bg-white/10 hover:bg-white/20 backdrop-blur-sm p-3 rounded-xl border border-white/10 transition-all hover:-translate-y-1 flex flex-col items-center text-center group">
                        <Search size={24} className="mb-2 text-emerald-200 group-hover:text-white transition-colors" />
                        <span className="text-xs font-semibold">CV Review</span>
                    </Link>
                </div>
            </div>

            {/* Modules List */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
                <h3 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wider mb-4 flex items-center">
                    <Layout size={16} className="mr-2" /> Workspace Suites
                </h3>
                
                <div className="space-y-3">
                    <Link to="/ba" className="flex items-center p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 group transition-all">
                        <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-600 dark:text-blue-400 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/40 transition-colors">
                            <FileText size={18} />
                        </div>
                        <div className="ml-3">
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Business Analysis</h4>
                            <p className="text-[10px] text-slate-500">Requirements, Diagrams, SRS</p>
                        </div>
                        <ChevronRight size={16} className="ml-auto text-slate-300 group-hover:text-slate-600 transition-colors" />
                    </Link>

                    <Link to="/pm" className="flex items-center p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 group transition-all">
                        <div className="p-2.5 bg-violet-50 dark:bg-violet-900/20 rounded-lg text-violet-600 dark:text-violet-400 group-hover:bg-violet-100 dark:group-hover:bg-violet-900/40 transition-colors">
                            <Briefcase size={18} />
                        </div>
                        <div className="ml-3">
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Project Management</h4>
                            <p className="text-[10px] text-slate-500">Charters, Plans, Trackers</p>
                        </div>
                        <ChevronRight size={16} className="ml-auto text-slate-300 group-hover:text-slate-600 transition-colors" />
                    </Link>

                    <Link to="/comms" className="flex items-center p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 group transition-all">
                        <div className="p-2.5 bg-cyan-50 dark:bg-cyan-900/20 rounded-lg text-cyan-600 dark:text-cyan-400 group-hover:bg-cyan-100 dark:group-hover:bg-cyan-900/40 transition-colors">
                            <MessageSquare size={18} />
                        </div>
                        <div className="ml-3">
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Comms Hub</h4>
                            <p className="text-[10px] text-slate-500">Minutes, Translation, Emails</p>
                        </div>
                        <ChevronRight size={16} className="ml-auto text-slate-300 group-hover:text-slate-600 transition-colors" />
                    </Link>
                </div>
            </div>

            {/* Pro Tip Card */}
            <div className="bg-slate-900 dark:bg-black rounded-2xl p-5 shadow-lg text-slate-300 relative overflow-hidden group">
                 <div className="absolute top-0 right-0 -mr-6 -mt-6 w-24 h-24 bg-white/10 rounded-full blur-xl group-hover:bg-white/15 transition-colors"></div>
                 <p className="text-xs font-bold text-white mb-2 flex items-center uppercase tracking-wider">
                    <Sparkles size={12} className="mr-1 text-yellow-400" /> Pro Tip
                </p>
                <p className="text-xs leading-relaxed opacity-90">
                    Use the "Refine & Iterate" panel in BA Suite to tweak generated requirements with natural language commands.
                </p>
            </div>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
