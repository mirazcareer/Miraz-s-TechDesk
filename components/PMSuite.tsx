
import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { useSearchParams } from 'react-router-dom';
import { generatePMContent, PMDocType } from '../services/geminiService';
import { addToHistory } from '../services/historyService';
import { exportToPDF, exportToExcel, exportToPNG } from '../services/exportService';
import { extractTextFromPdf, extractTextFromDocx } from '../services/documentService';
import { ToolType, SUPPORTED_LANGUAGES, LanguageOption } from '../types';
import { 
  Briefcase, AlertTriangle, Send, Loader2, Copy, Check, Layers, ListTodo, 
  Download, Table, CalendarDays, ShieldAlert, Repeat, Users, FileWarning, Image,
  Mic, Paperclip, Square, FileText, ShieldCheck, Flag, Target, Coins, Globe
} from 'lucide-react';
import mermaid from 'mermaid';

// Component to render Mermaid diagrams inside ReactMarkdown
const MermaidDiagram = ({ code }: { code: string }) => {
    const [svg, setSvg] = useState('');
    const id = `mermaid-${Math.random().toString(36).substr(2, 9)}`;

    useEffect(() => {
        const render = async () => {
            try {
                // Ensure unique ID for multiple charts
                const { svg } = await mermaid.render(id, code);
                setSvg(svg);
            } catch (error) {
                console.error("Mermaid render error", error);
                setSvg('<div class="text-red-400 p-2 text-xs">Diagram render failed</div>');
            }
        };
        render();
    }, [code, id]);

    return (
        <div 
            className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-lg border border-slate-200 dark:border-slate-700 overflow-x-auto flex justify-center my-8 shadow-sm"
            dangerouslySetInnerHTML={{ __html: svg }}
        />
    );
};

const PMSuite: React.FC = () => {
  const [searchParams] = useSearchParams();
  const mode = (searchParams.get('mode') as PMDocType) || 'StatusReport';

  const [inputContext, setInputContext] = useState('');
  const [generatedOutput, setGeneratedOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mermaidSvg, setMermaidSvg] = useState<string>('');
  
  // Language State
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageOption>(SUPPORTED_LANGUAGES[0]);

  // Input Tools State
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  // Initialize mermaid
  useEffect(() => {
    mermaid.initialize({ 
        startOnLoad: false, 
        theme: document.documentElement.classList.contains('dark') ? 'dark' : 'default',
        securityLevel: 'loose',
        fontFamily: 'Inter',
        gantt: {
            titleTopMargin: 25,
            barHeight: 20,
            barGap: 4,
            topPadding: 50,
        }
    });
  }, []);

  useEffect(() => {
    setGeneratedOutput('');
    setInputContext('');
    setMermaidSvg('');
  }, [mode]);

  // Diagram rendering fallback for direct generation
  useEffect(() => {
    if (!generatedOutput) return;
    if (mode === 'GanttChart') {
        const renderDiagram = async () => {
            const codeMatch = generatedOutput.match(/```mermaid\n([\s\S]*?)\n```/);
            if (codeMatch && codeMatch[1]) {
                try {
                    const { svg } = await mermaid.render('mermaid-gantt-' + Date.now(), codeMatch[1]);
                    setMermaidSvg(svg);
                } catch (error) {
                   // Silent fail, MD renderer will catch
                }
            }
        };
        renderDiagram();
    }
  }, [generatedOutput, mode]);

  const handleGenerate = async () => {
    if (!inputContext.trim()) return;
    setLoading(true);
    setGeneratedOutput('');
    setMermaidSvg('');
    
    try {
      const result = await generatePMContent(inputContext, mode, selectedLanguage.name);
      setGeneratedOutput(result);
      
      let toolType = ToolType.PM_STATUS;
      switch(mode) {
        case 'ProjectBreakdown': toolType = ToolType.PM_PROJECT_BREAKDOWN; break;
        case 'GanttChart': toolType = ToolType.PM_GANTT; break;
        case 'RAIDLog': toolType = ToolType.PM_RAID; break;
        case 'Retrospective': toolType = ToolType.PM_RETRO; break;
        case 'RACI': toolType = ToolType.PM_RACI; break;
        case 'ChangeRequest': toolType = ToolType.PM_CR; break;
        case 'ProjectCharter': toolType = ToolType.PM_CHARTER; break;
        case 'ScrumPlan': toolType = ToolType.PM_SCRUM; break;
        case 'CostEstimation': toolType = ToolType.PM_COST; break;
        default: toolType = ToolType.PM_STATUS;
      }

      addToHistory({
        type: toolType,
        query: `(${selectedLanguage.name}) ${inputContext}`,
        response: result
      });
      
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Your browser does not support voice recognition. Please use Chrome or Edge.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = selectedLanguage.code; // Use selected language code
    recognition.onresult = (event: any) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }
      if (finalTranscript) {
          setInputContext(prev => {
              const separator = prev.length > 0 && !prev.endsWith(' ') ? ' ' : '';
              return prev + separator + finalTranscript;
          });
      }
    };
    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      setIsRecording(false);
    };
    recognition.onend = () => {
      setIsRecording(false);
    };
    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsProcessingFile(true);
    try {
        let text = '';
        const fileType = file.name.split('.').pop()?.toLowerCase();
        if (fileType === 'pdf') {
            const arrayBuffer = await file.arrayBuffer();
            text = await extractTextFromPdf(arrayBuffer);
        } else if (fileType === 'docx') {
            const arrayBuffer = await file.arrayBuffer();
            text = await extractTextFromDocx(arrayBuffer);
        } else if (fileType === 'txt') {
            text = await file.text();
        } else {
            alert("Unsupported file type. Please upload PDF, DOCX, or TXT.");
            return;
        }
        setInputContext(prev => {
            const prefix = prev ? prev + "\n\n--- IMPORTED FILE CONTENT ---\n" : "--- IMPORTED FILE CONTENT ---\n";
            return prefix + text;
        });
    } catch (error) {
        console.error("File upload error", error);
        alert("Failed to process file.");
    } finally {
        setIsProcessingFile(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const getHeaderInfo = () => {
    switch(mode) {
      case 'ProjectCharter': 
        return { 
          title: 'Project Charter & Overview', 
          desc: 'Generate High-level summary, Outcomes, and Scope.', 
          icon: <Flag className="text-amber-500 dark:text-amber-400" size={24} />,
          placeholder: 'Describe the project goals, stakeholders, and high-level scope...',
          gradient: 'from-amber-500 via-orange-500 to-red-500'
        };
      case 'ScrumPlan': 
        return { 
          title: 'Scrum Breakdown & Sprint Plan', 
          desc: 'Plan Backlog, Sprints, and Velocity.', 
          icon: <Target className="text-cyan-500 dark:text-cyan-400" size={24} />,
          placeholder: 'Describe the features, team size, and sprint duration...',
          gradient: 'from-cyan-500 via-blue-500 to-indigo-500'
        };
      case 'CostEstimation': 
        return { 
          title: 'Project Budget & Costing', 
          desc: 'Estimate Manpower, Utility, and Operational costs.', 
          icon: <Coins className="text-emerald-500 dark:text-emerald-400" size={24} />,
          placeholder: 'List team roles, duration, infrastructure needs, and other expenses...',
          gradient: 'from-emerald-500 via-green-500 to-teal-500'
        };
      case 'ProjectBreakdown': 
        return { 
          title: 'Project Breakdown (WBS)', 
          desc: 'Create detailed Work Breakdown Structures and Action Plans.', 
          icon: <Layers className="text-blue-500 dark:text-blue-400" size={24} />,
          placeholder: 'E.g., Build a Customer CRM with Auth, Dashboard, and Reporting modules. Expected timeline 3 months...',
          gradient: 'from-blue-500 via-indigo-500 to-violet-500'
        };
      case 'GanttChart':
        return {
          title: 'Gantt Chart Generator',
          desc: 'Visualize your project timeline and dependencies.',
          icon: <CalendarDays className="text-emerald-500 dark:text-emerald-400" size={24} />,
          placeholder: 'List your tasks, durations, and dependencies (e.g., "Design: 2 weeks", "Dev: 4 weeks after Design")...',
          gradient: 'from-emerald-500 via-teal-500 to-cyan-500'
        };
      case 'RAIDLog':
        return {
          title: 'RAID Log Generator',
          desc: 'Identify Risks, Assumptions, Issues, and Dependencies.',
          icon: <ShieldAlert className="text-red-500 dark:text-red-400" size={24} />,
          placeholder: 'Describe the project context, potential risks you foresee, and current blockers...',
          gradient: 'from-red-600 via-orange-600 to-amber-600'
        };
      case 'Retrospective':
        return {
          title: 'Agile Retrospective',
          desc: 'Organize team feedback into Start, Stop, and Continue.',
          icon: <Repeat className="text-purple-500 dark:text-purple-400" size={24} />,
          placeholder: 'Paste raw sticky notes or team feedback here...',
          gradient: 'from-purple-500 via-fuchsia-500 to-pink-500'
        };
      case 'RACI':
        return {
          title: 'RACI Matrix Builder',
          desc: 'Clarify roles: Responsible, Accountable, Consulted, Informed.',
          icon: <Users className="text-orange-500 dark:text-orange-400" size={24} />,
          placeholder: 'List the stakeholders (PM, Dev, Client) and the key deliverables...',
          gradient: 'from-orange-500 via-amber-500 to-yellow-500'
        };
      case 'ChangeRequest':
        return {
          title: 'Change Request Analyzer',
          desc: 'Draft formal CR documents with Impact Analysis.',
          icon: <FileWarning className="text-pink-500 dark:text-pink-400" size={24} />,
          placeholder: 'Describe the new request (e.g., "Client wants to add Dark Mode mid-sprint")...',
          gradient: 'from-pink-600 via-rose-600 to-red-600'
        };
      default:
        return { 
          title: 'Status & Risk Report', 
          desc: 'Streamline coordination, tracking, and risk management.', 
          icon: <Briefcase className="text-violet-500 dark:text-violet-400" size={24} />,
          placeholder: '- Completed Phase 1 API integration\n- Delayed on frontend due to resource illness\n- Need sign-off on designs...',
          gradient: 'from-violet-500 via-purple-500 to-indigo-500'
        };
    }
  };

  const header = getHeaderInfo();
  const outputId = "pm-output-content";
  const isDiagram = mode === 'GanttChart';

  return (
    <div className="max-w-6xl mx-auto space-y-6">
       <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center">
             {header.title}
          </h1>
          <p className="text-slate-500 dark:text-slate-400">{header.desc}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-[calc(100vh-12rem)]">
        {/* Input Section */}
        <div className="flex flex-col h-full space-y-6">
          <div className="bg-white dark:bg-slate-800 rounded-xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex-1 flex flex-col relative">
             <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                    {header.icon}
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Input Context</h3>
                </div>
                <div className="flex items-center gap-2">
                    {/* Language Dropdown */}
                    <div className="relative group">
                       <button className="flex items-center space-x-1 p-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-lg text-slate-500 dark:text-slate-300 transition-colors">
                           <Globe size={16} />
                           <span className="text-xs font-medium hidden sm:inline">{selectedLanguage.name}</span>
                       </button>
                       <div className="absolute right-0 top-full mt-1 w-32 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-20 hidden group-hover:block max-h-48 overflow-y-auto">
                           {SUPPORTED_LANGUAGES.map(lang => (
                               <button 
                                 key={lang.code}
                                 onClick={() => setSelectedLanguage(lang)}
                                 className="w-full text-left px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
                               >
                                 {lang.name}
                               </button>
                           ))}
                       </div>
                    </div>

                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        className="hidden" 
                        accept=".pdf,.docx,.txt"
                        onChange={handleFileUpload}
                    />
                    <button 
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isProcessingFile}
                        className="p-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-lg text-slate-500 dark:text-slate-300 transition-colors"
                        title="Upload File (PDF, DOCX, TXT)"
                    >
                        {isProcessingFile ? <Loader2 className="animate-spin" size={16} /> : <Paperclip size={16} />}
                    </button>
                    <button 
                        onClick={toggleRecording}
                        className={`p-2 rounded-lg transition-colors ${isRecording ? 'bg-red-500/20 text-red-500 dark:text-red-400 animate-pulse' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-500 dark:text-slate-300'}`}
                        title={`Record Voice Note (${selectedLanguage.name})`}
                    >
                        {isRecording ? <Square size={16} fill="currentColor" /> : <Mic size={16} />}
                    </button>
                </div>
             </div>
             
             <textarea
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-lg p-4 text-slate-900 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none mb-4 flex-1 font-sans text-sm placeholder:text-slate-400"
              placeholder={isRecording ? `Listening (${selectedLanguage.name})...` : header.placeholder}
              value={inputContext}
              onChange={(e) => setInputContext(e.target.value)}
            ></textarea>
            
            <button
              onClick={handleGenerate}
              disabled={loading || !inputContext.trim()}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
            >
               {loading ? <Loader2 className="animate-spin mr-2" /> : <Send className="mr-2" size={18} />}
               Generate Content
            </button>
          </div>
        </div>

        {/* Output Section */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col h-full min-h-[500px] overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-white dark:bg-slate-800 z-10">
             <div className="flex items-center space-x-2">
                <Check className="text-emerald-500" size={20} />
                <h3 className="font-semibold text-slate-900 dark:text-white">Generated Output</h3>
             </div>
             {generatedOutput && (
                <div className="flex items-center space-x-2">
                   <button 
                     onClick={() => exportToExcel(generatedOutput, `${mode}_Export`)}
                     className="p-2 text-slate-400 hover:text-green-500 dark:hover:text-green-400 transition-colors"
                     title="Export to Excel"
                   >
                     <Table size={20} />
                   </button>
                   {isDiagram && (
                       <button 
                           onClick={() => exportToPNG(outputId, `${mode}_Diagram`)}
                           className="p-2 text-slate-400 hover:text-cyan-500 dark:hover:text-cyan-400 transition-colors"
                           title="Download as PNG"
                        >
                           <Image size={20} />
                        </button>
                   )}
                   <button 
                     onClick={() => exportToPDF(outputId, `${mode}_Export`)}
                     className="p-2 text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
                     title="Export to PDF"
                   >
                     <Download size={20} />
                   </button>
                   <button onClick={handleCopy} className="p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                     {copied ? <Check size={20} className="text-green-500" /> : <Copy size={20} />}
                   </button>
                </div>
              )}
          </div>
          <div className="flex-1 p-6 overflow-y-auto bg-slate-50 dark:bg-slate-900/50 flex justify-center">
             {generatedOutput ? (
               <div 
                   id={outputId}
                   className="w-full max-w-[800px] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-xl dark:shadow-2xl overflow-hidden min-h-[600px] relative rounded-md animate-fade-in"
               >
                   {/* Decorative Gradient Line */}
                   <div className={`h-2 w-full bg-gradient-to-r ${header.gradient}`}></div>

                   <div className="p-10 md:p-14">
                       {/* Document Header */}
                       <div className="flex flex-col border-b-2 border-slate-200 dark:border-slate-700 pb-6 mb-8">
                          <div className="flex justify-between items-start mb-4">
                              <div>
                                  <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight uppercase">
                                      {header.title.replace(' Generator', '').replace(' Builder', '')}
                                  </h1>
                                  <h2 className="text-xl text-blue-600 dark:text-blue-400 font-semibold mt-1">Project Artifact ({selectedLanguage.name})</h2>
                              </div>
                              <div className="text-right">
                                  <div className="inline-block px-3 py-1 bg-slate-100 dark:bg-slate-700 rounded text-xs font-mono text-slate-600 dark:text-slate-300 mb-1">
                                      REF: {new Date().getTime().toString().slice(-8)}
                                  </div>
                                  <p className="text-sm text-slate-500 font-medium">{new Date().toLocaleDateString()}</p>
                              </div>
                          </div>
                          <div className="flex items-center text-sm text-slate-500 dark:text-slate-400 space-x-4">
                              <span className="flex items-center"><Layers size={14} className="mr-1" /> Type: {mode}</span>
                              <span className="flex items-center"><ShieldCheck size={14} className="mr-1" /> AI-Generated</span>
                          </div>
                       </div>

                       <div className="w-full">
                         <ReactMarkdown
                            components={{
                                p: ({node, ...props}) => <p className="mb-6 leading-8 text-slate-700 dark:text-slate-300 tracking-wide text-sm md:text-base" {...props} />,
                                h1: ({node, ...props}) => <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-6 mt-10 border-b border-slate-200 dark:border-slate-700 pb-3" {...props} />,
                                h2: ({node, ...props}) => <h2 className="text-2xl font-semibold text-blue-600 dark:text-blue-400 mb-5 mt-10 flex items-center" {...props} />,
                                h3: ({node, ...props}) => <h3 className="text-xl font-medium text-emerald-600 dark:text-emerald-400 mb-3 mt-8" {...props} />,
                                ul: ({node, ...props}) => <ul className="list-disc pl-6 space-y-3 mb-6 text-slate-700 dark:text-slate-300" {...props} />,
                                ol: ({node, ...props}) => <ol className="list-decimal pl-6 space-y-3 mb-6 text-slate-700 dark:text-slate-300" {...props} />,
                                li: ({node, ...props}) => <li className="leading-7 pl-2" {...props} />,
                                strong: ({node, ...props}) => <strong className="text-slate-900 dark:text-white font-semibold" {...props} />,
                                blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-indigo-500 bg-slate-50 dark:bg-slate-900/30 p-4 italic text-slate-600 dark:text-slate-300 my-8 rounded-r-lg" {...props} />,
                                code({ node, className, children, ...props }) {
                                    const match = /language-mermaid/.test(className || '');
                                    if (match) {
                                        return <MermaidDiagram code={String(children).replace(/\n$/, '')} />;
                                    }
                                    return (
                                        <code className="bg-slate-100 dark:bg-slate-950 px-1.5 py-0.5 rounded text-blue-600 dark:text-blue-300 font-mono text-xs leading-relaxed border border-slate-200 dark:border-slate-800" {...props}>
                                            {children}
                                        </code>
                                    );
                                },
                                table({ node, ...props }) {
                                    return (
                                    <div className="overflow-x-auto my-8 border border-slate-200 dark:border-slate-700 rounded-lg shadow-md">
                                        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700" {...props} />
                                    </div>
                                    );
                                },
                                thead({ node, ...props }) {
                                    return <thead className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white" {...props} />;
                                },
                                tbody({ node, ...props }) {
                                    return <tbody className="bg-white dark:bg-slate-900/30 divide-y divide-slate-200 dark:divide-slate-700/50" {...props} />;
                                },
                                tr({ node, ...props }) {
                                    return <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors" {...props} />;
                                },
                                th({ node, ...props }) {
                                    return <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider" {...props} />;
                                },
                                td({ node, ...props }) {
                                    return <td className="px-6 py-4 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300 align-top leading-relaxed border-t border-slate-200 dark:border-slate-700/50" {...props} />;
                                }
                            }}
                         >
                            {generatedOutput}
                         </ReactMarkdown>
                       </div>

                       {/* Document Footer */}
                       <div className="mt-16 pt-8 border-t border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-center opacity-60">
                            <div className="flex items-center space-x-2 mb-2">
                                <div className="h-1 w-1 rounded-full bg-slate-400 dark:bg-slate-500"></div>
                                <p className="text-[10px] font-semibold tracking-widest text-slate-500 uppercase">TechDesk PM Suite</p>
                                <div className="h-1 w-1 rounded-full bg-slate-400 dark:bg-slate-500"></div>
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-600 max-w-lg">
                                Generated by Miraz's TechDesk AI. This document is a draft for review.
                            </p>
                        </div>
                   </div>
               </div>
             ) : (
               <div className="h-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500">
                  {header.icon}
                  <p className="mt-4">Output will appear here</p>
               </div>
             )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PMSuite;
