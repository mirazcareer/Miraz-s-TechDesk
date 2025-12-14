import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { getHistory, clearHistory, deleteHistoryItem } from '../services/historyService';
import { HistoryItem, ToolType } from '../types';
import { Clock, Trash2, Eye, FileText, Briefcase, MessageSquare, X, Copy, Check, Search } from 'lucide-react';

const HistoryPage: React.FC = () => {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<HistoryItem | null>(null);
  const [copied, setCopied] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    setHistory(getHistory());
  }, []);

  const handleClearHistory = () => {
    if (window.confirm('Are you sure you want to clear all history? This cannot be undone.')) {
      clearHistory();
      setHistory([]);
    }
  };

  const handleDeleteItem = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const updated = deleteHistoryItem(id);
    setHistory(updated);
    if (selectedItem?.id === id) setSelectedItem(null);
  };

  const handleCopy = () => {
    if (selectedItem) {
      navigator.clipboard.writeText(selectedItem.response);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const getIcon = (type: ToolType) => {
    switch (type) {
      case ToolType.BA_REQUIREMENTS: return <FileText size={18} className="text-blue-500 dark:text-blue-400" />;
      case ToolType.PM_STATUS: return <Briefcase size={18} className="text-violet-500 dark:text-violet-400" />;
      case ToolType.COMMS_TRANSLATOR: 
      case ToolType.MEETING_MINUTES: return <MessageSquare size={18} className="text-cyan-500 dark:text-cyan-400" />;
      default: return <FileText size={18} />;
    }
  };

  const getTitle = (type: ToolType) => {
    switch (type) {
      case ToolType.BA_REQUIREMENTS: return "BA Requirements";
      case ToolType.PM_STATUS: return "PM Status Report";
      case ToolType.COMMS_TRANSLATOR: return "Technical Translation";
      case ToolType.MEETING_MINUTES: return "Meeting Minutes";
      default: return "Generated Content";
    }
  };

  const filteredHistory = history.filter(item => 
    item.response.toLowerCase().includes(searchTerm.toLowerCase()) || 
    item.query.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6 h-full flex flex-col">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="text-emerald-500 dark:text-emerald-400" /> Activity History
          </h1>
          <p className="text-slate-500 dark:text-slate-400">Review your previously generated documents and reports.</p>
        </div>
        {history.length > 0 && (
          <button 
            onClick={handleClearHistory}
            className="flex items-center space-x-2 px-4 py-2 bg-red-100 text-red-500 dark:bg-red-500/10 dark:text-red-400 hover:bg-red-500 hover:text-white rounded-lg transition-colors text-sm font-medium"
          >
            <Trash2 size={16} />
            <span>Clear History</span>
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center space-x-3 shadow-sm">
        <Search className="text-slate-400 dark:text-slate-500" size={20} />
        <input 
          type="text" 
          placeholder="Search history..." 
          className="bg-transparent border-none focus:outline-none text-slate-900 dark:text-slate-200 w-full placeholder-slate-400 dark:placeholder-slate-500"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="flex-1 overflow-hidden bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col shadow-sm">
        {history.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 p-12">
            <Clock size={48} className="mb-4 opacity-20" />
            <p>No history found. Generate some content to see it here.</p>
          </div>
        ) : (
          <div className="overflow-y-auto p-4 space-y-3">
            {filteredHistory.map((item) => (
              <div 
                key={item.id} 
                onClick={() => setSelectedItem(item)}
                className="group flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-500/30 cursor-pointer transition-all"
              >
                <div className="flex items-center space-x-4 overflow-hidden">
                  <div className="p-2 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 group-hover:border-slate-300 dark:group-hover:border-slate-600">
                    {getIcon(item.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{getTitle(item.type)}</span>
                      <span className="text-xs text-slate-400 dark:text-slate-500">•</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{new Date(item.timestamp).toLocaleString()}</span>
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-500 truncate">{item.response.substring(0, 120)}...</p>
                  </div>
                </div>
                <div className="flex items-center space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                   <button className="p-2 text-slate-500 dark:text-slate-400 hover:text-white hover:bg-slate-800 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                      <Eye size={16} />
                   </button>
                   <button 
                      onClick={(e) => handleDeleteItem(e, item.id)}
                      className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-500 dark:hover:text-red-400 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      <Trash2 size={16} />
                   </button>
                </div>
              </div>
            ))}
            {filteredHistory.length === 0 && searchTerm && (
               <div className="text-center text-slate-500 py-8">No matching history found.</div>
            )}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-4xl h-[85vh] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col animate-fade-in">
            <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 rounded-t-2xl">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                   {getIcon(selectedItem.type)}
                </div>
                <div>
                   <h2 className="text-lg font-bold text-slate-900 dark:text-white">{getTitle(selectedItem.type)}</h2>
                   <p className="text-xs text-slate-500">{new Date(selectedItem.timestamp).toLocaleString()}</p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                 <button 
                    onClick={handleCopy}
                    className="flex items-center space-x-2 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg transition-colors text-sm"
                 >
                    {copied ? <Check size={16} className="text-green-500"/> : <Copy size={16}/>}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                 </button>
                 <button onClick={() => setSelectedItem(null)} className="p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-colors">
                    <X size={24} />
                 </button>
              </div>
            </div>
            
            <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
               <div className="w-full md:w-1/3 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 p-6 bg-slate-50 dark:bg-slate-950/50 overflow-y-auto">
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Input Context / Query</h3>
                  <div className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap font-mono bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                     {selectedItem.query}
                  </div>
               </div>
               <div className="flex-1 p-6 overflow-y-auto bg-white dark:bg-slate-900">
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Generated Output</h3>
                  <div className="prose prose-slate dark:prose-invert prose-sm max-w-none">
                    <ReactMarkdown>{selectedItem.response}</ReactMarkdown>
                  </div>
               </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HistoryPage;