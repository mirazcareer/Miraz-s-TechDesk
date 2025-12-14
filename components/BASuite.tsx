
import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { useSearchParams } from 'react-router-dom';
import { generateBAContent, BADocType } from '../services/geminiService';
import { addToHistory } from '../services/historyService';
import { exportToPDF, exportToExcel, exportUserStoriesToExcel, exportToWord, exportToPNG } from '../services/exportService';
import { extractTextFromPdf, extractTextFromDocx } from '../services/documentService';
import { ToolType, SUPPORTED_LANGUAGES, LanguageOption } from '../types';
import { 
  FileText, List, GitCommit, Copy, Check, Loader2, Download, Table, 
  Layers, Activity, Database, FileStack, FileType, Share2, Image, Workflow, 
  Code, RefreshCw, Sparkles, Mic, Paperclip, Square, ShieldCheck, Globe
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
            className="bg-white dark:bg-slate-900/50 p-6 rounded-lg border border-slate-200 dark:border-slate-700 overflow-x-auto flex justify-center my-8 shadow-sm"
            dangerouslySetInnerHTML={{ __html: svg }}
        />
    );
};

const BASuite: React.FC = () => {
  const [searchParams] = useSearchParams();
  const docType = (searchParams.get('mode') as BADocType) || 'UserStories';
  
  const [inputContext, setInputContext] = useState('');
  const [generatedOutput, setGeneratedOutput] = useState('');
  const [userStoriesData, setUserStoriesData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mermaidSvg, setMermaidSvg] = useState<string>('');
  
  // Refinement State
  const [refinementInput, setRefinementInput] = useState('');
  const [isRefining, setIsRefining] = useState(false);

  // Input Tools State
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  
  // Language State
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageOption>(SUPPORTED_LANGUAGES[0]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  // Initialize mermaid
  useEffect(() => {
    mermaid.initialize({ 
        startOnLoad: false, 
        theme: document.documentElement.classList.contains('dark') ? 'dark' : 'default', 
        securityLevel: 'loose',
        fontFamily: 'Inter',
    });
  }, []);

  // Clear output when mode changes
  useEffect(() => {
    setGeneratedOutput('');
    setUserStoriesData([]);
    setInputContext('');
    setMermaidSvg('');
    setRefinementInput('');
  }, [docType]);

  // Process output for specific types (UserStories JSON)
  useEffect(() => {
    if (!generatedOutput) return;

    if (docType === 'UserStories') {
       try {
          // Attempt to find JSON array even if there is markdown text around it
          const jsonMatch = generatedOutput.match(/\[\s*\{[\s\S]*\}\s*\]/);
          if (jsonMatch) {
             const data = JSON.parse(jsonMatch[0]);
             setUserStoriesData(data);
          } else {
             // Fallback: try parsing whole string if cleaner
             const cleanJson = generatedOutput.replace(/```json/g, '').replace(/```/g, '').trim();
             if (cleanJson.startsWith('[') && cleanJson.endsWith(']')) {
                 const data = JSON.parse(cleanJson);
                 setUserStoriesData(data);
             }
          }
       } catch (e) {
          console.warn("Could not parse User Stories JSON", e);
       }
    } else if (docType === 'ERD' || docType === 'DFD' || docType === 'ProcessFlow' || docType === 'SequenceDiagram') {
        const renderDiagram = async () => {
            const codeMatch = generatedOutput.match(/```mermaid\n([\s\S]*?)\n```/);
            if (codeMatch && codeMatch[1]) {
                try {
                    const { svg } = await mermaid.render('mermaid-diag-main-' + Date.now(), codeMatch[1]);
                    setMermaidSvg(svg);
                } catch (error) {
                    // console.error("Mermaid render error", error); 
                }
            }
        };
        renderDiagram();
    }
  }, [generatedOutput, docType]);

  const handleGenerate = async () => {
    if (!inputContext.trim()) return;
    setLoading(true);
    setGeneratedOutput('');
    setUserStoriesData([]);
    setMermaidSvg('');
    setRefinementInput('');

    try {
      const result = await generateBAContent(inputContext, docType, undefined, selectedLanguage.name);
      setGeneratedOutput(result);
      
      addToHistory({
        type: ToolType.BA_REQUIREMENTS,
        query: `[${docType}] (${selectedLanguage.name}) ${inputContext.substring(0, 100)}...`,
        response: result
      });

    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefine = async () => {
    if (!refinementInput.trim() || !generatedOutput) return;
    setIsRefining(true);
    
    try {
      const result = await generateBAContent(inputContext, docType, {
          original: generatedOutput,
          instruction: refinementInput
      }, selectedLanguage.name);
      setGeneratedOutput(result);
      setRefinementInput(''); 
      
    } catch (error) {
        console.error("Refinement failed", error);
        alert("Could not refine document. Please try again.");
    } finally {
        setIsRefining(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExport = async () => {
      setIsExporting(true);
      try {
        if (docType === 'UserStories' && userStoriesData.length > 0) {
            exportUserStoriesToExcel(userStoriesData, "UserStories_Export");
        } else if (docType === 'ComprehensiveReport' || docType === 'SRS' || docType === 'BRD') {
             await exportToWord("ba-output-content", `${docType}_Document`);
        } else {
            // Default text based export to Excel for simplicity
            exportToExcel(generatedOutput, `${docType}_Export`);
        }
      } catch(e) {
          console.error(e);
      } finally {
          setIsExporting(false);
      }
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

  const getTitle = () => {
    switch(docType) {
        case 'UserStories': return 'User Stories Generator';
        case 'BDD': return 'BDD Scenarios (Gherkin)';
        case 'BRD': return 'BRD Drafter';
        case 'RTM': return 'Traceability Matrix (RTM)';
        case 'GapAnalysis': return 'Gap Analysis Tool';
        case 'SRS': return 'SRS Generator';
        case 'DataDictionary': return 'Data Dictionary Generator';
        case 'FeatureList': return 'Relevant Features Extractor';
        case 'ERD': return 'ERD Generator';
        case 'DFD': return 'DFD Generator';
        case 'SequenceDiagram': return 'Sequence Diagram Generator';
        case 'ProcessFlow': return 'Process Flow Generator';
        case 'ComprehensiveReport': return 'Full Project Analysis';
        default: return 'Business Analysis';
    }
  }

  const getDescription = () => {
    switch(docType) {
        case 'UserStories': return 'Generate detailed user stories with acceptance criteria from requirements.';
        case 'BDD': return 'Convert requirements into Given-When-Then Gherkin syntax for automated testing.';
        case 'BRD': return 'Create structured Business Requirements Documents from rough notes.';
        case 'RTM': return 'Map Business Goals to User Stories and Test Cases in a matrix.';
        case 'GapAnalysis': return 'Identify discrepancies between current and future states.';
        case 'SRS': return 'Draft a comprehensive Software Requirements Specification document.';
        case 'DataDictionary': return 'Generate detailed data schema definitions and constraints.';
        case 'FeatureList': return 'Extract and prioritize relevant features from project context.';
        case 'ERD': return 'Visualize database structures and relationships.';
        case 'DFD': return 'Generate Level 0 and Level 1 Data Flow Diagrams.';
        case 'SequenceDiagram': return 'Visualize system interactions and API calls over time.';
        case 'ProcessFlow': return 'Visualize user journeys or system processes with detailed flowcharts.';
        case 'ComprehensiveReport': return 'Generate a complete consultancy-grade report including Features, BRD, Use Cases, SRS, and all Diagrams.';
        default: return '';
    }
  }

  const getPlaceholder = () => {
    switch(docType) {
      case 'ComprehensiveReport': return "Describe the project idea in detail: e.g., 'A telemedicine app allowing patients to book video appointments with doctors, view prescriptions, and pay online. Admins manage doctors...'";
      case 'UserStories': return "Describe the feature: e.g., 'A login system where users can reset passwords via email...'";
      case 'BDD': return "Paste your user stories or requirements here to convert them into Gherkin scenarios...";
      case 'RTM': return "Paste your project goals and user stories to generate a traceability matrix...";
      case 'DataDictionary': return "Describe the data entities (e.g., 'User has name, email, role...')";
      case 'SequenceDiagram': return "Describe the flow: 'User logs in -> App calls Auth API -> API checks DB -> Returns Token -> App redirects to Dashboard'";
      default: return "Enter project context, requirements, or meeting notes...";
    }
  }

  const getGradientColor = () => {
     switch(docType) {
         case 'UserStories': return 'from-blue-500 via-cyan-500 to-teal-500';
         case 'ComprehensiveReport': return 'from-indigo-600 via-purple-600 to-pink-600';
         case 'ERD':
         case 'DFD':
         case 'SequenceDiagram': return 'from-violet-600 via-fuchsia-600 to-purple-600';
         default: return 'from-blue-600 via-indigo-600 to-cyan-600';
     }
  }

  const outputId = "ba-output-content";
  const isDiagramMode = ['ERD', 'DFD', 'ProcessFlow', 'SequenceDiagram'].includes(docType);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center">
            {docType === 'SRS' && <Layers className="mr-3 text-blue-600 dark:text-blue-400" size={28} />}
            {docType === 'FeatureList' && <Activity className="mr-3 text-emerald-600 dark:text-emerald-400" size={28} />}
            {docType === 'ERD' && <Database className="mr-3 text-violet-600 dark:text-violet-400" size={28} />}
            {docType === 'DataDictionary' && <Database className="mr-3 text-violet-600 dark:text-violet-400" size={28} />}
            {docType === 'DFD' && <Share2 className="mr-3 text-cyan-600 dark:text-cyan-400" size={28} />}
            {docType === 'ProcessFlow' && <Workflow className="mr-3 text-pink-600 dark:text-pink-400" size={28} />}
            {docType === 'SequenceDiagram' && <Workflow className="mr-3 text-orange-600 dark:text-orange-400" size={28} />}
            {docType === 'ComprehensiveReport' && <FileStack className="mr-3 text-amber-500 dark:text-amber-400" size={28} />}
            {docType === 'BDD' && <Code className="mr-3 text-green-600 dark:text-green-400" size={28} />}
            {docType === 'RTM' && <Table className="mr-3 text-indigo-600 dark:text-indigo-400" size={28} />}
            {getTitle()}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">{getDescription()}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-12rem)]">
        {/* Input Section */}
        <div className="lg:col-span-5 flex flex-col h-full">
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 flex-1 flex flex-col relative shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-4 flex items-center justify-between uppercase tracking-wider">
                <span>Input Context</span>
                <div className="flex items-center gap-2">
                    {/* Language Dropdown */}
                    <div className="relative group">
                       <button className="flex items-center space-x-1 p-2 bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 rounded-lg text-slate-500 dark:text-slate-300 transition-colors">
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
                        className="p-2 bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 rounded-lg text-slate-500 dark:text-slate-300 transition-colors"
                        title="Upload File (PDF, DOCX, TXT)"
                    >
                        {isProcessingFile ? <Loader2 className="animate-spin" size={16} /> : <Paperclip size={16} />}
                    </button>
                    <button 
                        onClick={toggleRecording}
                        className={`p-2 rounded-lg transition-colors ${isRecording ? 'bg-red-50 text-red-500 dark:bg-red-900/20 dark:text-red-400 animate-pulse' : 'bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-500 dark:text-slate-300'}`}
                        title={`Record Voice Note (${selectedLanguage.name})`}
                    >
                        {isRecording ? <Square size={16} fill="currentColor" /> : <Mic size={16} />}
                    </button>
                </div>
            </h3>
            <textarea
              className="w-full flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-xl p-4 text-slate-900 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none font-sans text-sm leading-relaxed placeholder:text-slate-400 dark:placeholder:text-slate-500"
              placeholder={isRecording ? `Listening (${selectedLanguage.name})...` : getPlaceholder()}
              value={inputContext}
              onChange={(e) => setInputContext(e.target.value)}
            ></textarea>
            <button
              onClick={handleGenerate}
              disabled={loading || !inputContext.trim()}
              className="mt-4 w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-500/20"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin mr-2" size={20} />
                  Analyzing...
                </>
              ) : (
                'Generate Documentation'
              )}
            </button>
          </div>
        </div>

        {/* Output Section */}
        <div className="lg:col-span-7 h-full flex flex-col gap-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 flex-1 flex flex-col overflow-hidden relative shadow-sm">
             <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-white dark:bg-slate-800 z-10">
                <h3 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wider">Generated Output</h3>
                {generatedOutput && (
                  <div className="flex items-center space-x-2">
                     <button 
                       onClick={handleExport}
                       disabled={isExporting}
                       className="p-2 text-slate-400 hover:text-green-600 dark:hover:text-green-400 transition-colors"
                       title={docType === 'ComprehensiveReport' || docType === 'SRS' ? "Export to Word" : "Export to Excel"}
                     >
                        {isExporting ? <Loader2 size={18} className="animate-spin" /> : (docType === 'ComprehensiveReport' || docType === 'SRS' ? <FileType size={18} /> : <Table size={18} />)}
                     </button>
                     {isDiagramMode && (
                        <button 
                           onClick={() => exportToPNG(outputId, `${docType}_Diagram`)}
                           className="p-2 text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
                           title="Download as PNG Image"
                        >
                           <Image size={18} />
                        </button>
                     )}
                     <button 
                       onClick={() => exportToPDF(outputId, `${docType}_Export`)}
                       className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                       title="Export to PDF"
                     >
                       <Download size={18} />
                     </button>
                     <button onClick={handleCopy} className="p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors" title="Copy to Clipboard">
                       {copied ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
                     </button>
                  </div>
                )}
             </div>
             
             {/* Report Container */}
             <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-900/50 p-6 flex justify-center">
               {generatedOutput ? (
                   <div 
                      id={outputId}
                      className="w-full max-w-[800px] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-xl dark:shadow-2xl overflow-hidden min-h-[800px] relative rounded-md animate-fade-in"
                   >
                       {/* Decorative Gradient Line */}
                       <div className={`h-1.5 w-full bg-gradient-to-r ${getGradientColor()}`}></div>

                       <div className="p-10 md:p-14">
                           {/* Document Header */}
                           <div className="flex flex-col border-b-2 border-slate-100 dark:border-slate-700 pb-6 mb-10">
                              <div className="flex justify-between items-start mb-4">
                                  <div>
                                      <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight uppercase">
                                          {getTitle().replace(' Generator', '')}
                                      </h1>
                                      <h2 className="text-lg text-blue-600 dark:text-blue-400 font-semibold mt-2">Project Artifact ({selectedLanguage.name})</h2>
                                  </div>
                                  <div className="text-right">
                                      <div className="inline-block px-3 py-1 bg-slate-100 dark:bg-slate-700 rounded text-xs font-mono text-slate-600 dark:text-slate-300 mb-1">
                                          REF: {new Date().getTime().toString().slice(-8)}
                                      </div>
                                      <p className="text-sm text-slate-500 font-medium">{new Date().toLocaleDateString()}</p>
                                  </div>
                              </div>
                              <div className="flex items-center text-sm text-slate-500 dark:text-slate-400 space-x-4">
                                  <span className="flex items-center"><FileText size={14} className="mr-1" /> Type: {docType}</span>
                                  <span className="flex items-center"><ShieldCheck size={14} className="mr-1" /> AI-Generated</span>
                              </div>
                           </div>

                           {/* Content Body */}
                           <div>
                                {docType === 'UserStories' && userStoriesData.length > 0 ? (
                                    <div className="overflow-x-auto my-8 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm">
                                        <table className="w-full text-left border-collapse">
                                            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                                                <tr>
                                                    <th className="p-4 border-b border-slate-200 dark:border-slate-600 font-bold text-xs uppercase tracking-wider">ID</th>
                                                    <th className="p-4 border-b border-slate-200 dark:border-slate-600 font-bold text-xs uppercase tracking-wider">Module</th>
                                                    <th className="p-4 border-b border-slate-200 dark:border-slate-600 font-bold text-xs uppercase tracking-wider">User Story</th>
                                                    <th className="p-4 border-b border-slate-200 dark:border-slate-600 font-bold text-xs uppercase tracking-wider w-1/3">Acceptance Criteria</th>
                                                    <th className="p-4 border-b border-slate-200 dark:border-slate-600 font-bold text-xs uppercase tracking-wider">Pr</th>
                                                    <th className="p-4 border-b border-slate-200 dark:border-slate-600 font-bold text-xs uppercase tracking-wider">Pts</th>
                                                </tr>
                                            </thead>
                                            <tbody className="text-slate-700 dark:text-slate-300 text-sm">
                                                {userStoriesData.map((story, index) => (
                                                    <tr key={index} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                                                        <td className="p-4 font-mono text-xs text-blue-600 dark:text-blue-400 font-bold">{story.id || index + 1}</td>
                                                        <td className="p-4 font-medium">{story.module}</td>
                                                        <td className="p-4 italic leading-relaxed text-slate-600 dark:text-slate-400">"{story.story}"</td>
                                                        <td className="p-4">
                                                            <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-400 space-y-2 leading-relaxed">
                                                                {story.acceptanceCriteria?.split('\n').map((ac: string, i: number) => {
                                                                    const cleanAC = ac.replace(/^-\s*/, '').trim();
                                                                    return cleanAC ? <li key={i}>{cleanAC}</li> : null;
                                                                }) || story.acceptanceCriteria}
                                                            </ul>
                                                        </td>
                                                        <td className="p-4">
                                                            <span className={`px-2 py-1 rounded text-xs font-bold border ${
                                                                story.priority === 'High' ? 'bg-red-50 border-red-100 text-red-700 dark:bg-red-900/20 dark:border-red-900/30 dark:text-red-300' :
                                                                story.priority === 'Medium' ? 'bg-yellow-50 border-yellow-100 text-yellow-700 dark:bg-yellow-900/20 dark:border-yellow-900/30 dark:text-yellow-300' :
                                                                'bg-green-50 border-green-100 text-green-700 dark:bg-green-900/20 dark:border-green-900/30 dark:text-green-300'
                                                            }`}>
                                                                {story.priority}
                                                            </span>
                                                        </td>
                                                        <td className="p-4 text-center font-mono font-medium">{story.storyPoints}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                  /* Standard Markdown View with Enhanced Typography */
                                  <div className="w-full">
                                    <ReactMarkdown
                                        components={{
                                            p: ({node, ...props}) => <p className="mb-6 leading-loose text-slate-700 dark:text-slate-300 text-sm md:text-[15px]" {...props} />,
                                            h1: ({node, ...props}) => <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-6 mt-12 border-b border-slate-200 dark:border-slate-700 pb-3" {...props} />,
                                            h2: ({node, ...props}) => <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-4 mt-10" {...props} />,
                                            h3: ({node, ...props}) => <h3 className="text-lg font-semibold text-blue-700 dark:text-blue-400 mb-3 mt-8" {...props} />,
                                            ul: ({node, ...props}) => <ul className="list-disc pl-6 space-y-2 mb-6 text-slate-700 dark:text-slate-300 marker:text-slate-400" {...props} />,
                                            ol: ({node, ...props}) => <ol className="list-decimal pl-6 space-y-2 mb-6 text-slate-700 dark:text-slate-300 marker:text-slate-500 font-medium" {...props} />,
                                            li: ({node, ...props}) => <li className="leading-relaxed pl-1" {...props} />,
                                            strong: ({node, ...props}) => <strong className="text-slate-900 dark:text-white font-bold" {...props} />,
                                            blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-blue-500 bg-blue-50 dark:bg-blue-900/10 p-4 italic text-slate-700 dark:text-slate-300 my-8 rounded-r-lg" {...props} />,
                                            code({ node, className, children, ...props }) {
                                                const match = /language-mermaid/.test(className || '');
                                                const isGherkin = /language-gherkin/.test(className || '');
                                                
                                                if (match) {
                                                    return <MermaidDiagram code={String(children).replace(/\n$/, '')} />;
                                                }
                                                
                                                return (
                                                    <code className={`${className} ${isGherkin ? 'bg-slate-900 text-green-300 border-l-4 border-green-500 block p-4 rounded-lg my-4 font-mono text-sm leading-relaxed shadow-sm' : 'bg-slate-100 dark:bg-slate-950 px-1.5 py-0.5 rounded text-blue-700 dark:text-blue-300 font-mono text-xs border border-slate-200 dark:border-slate-800'}`} {...props}>
                                                        {children}
                                                    </code>
                                                );
                                            },
                                            table({ node, ...props }) {
                                              return (
                                                <div className="overflow-x-auto my-8 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm">
                                                  <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700" {...props} />
                                                </div>
                                              );
                                            },
                                            thead({ node, ...props }) {
                                              return <thead className="bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" {...props} />;
                                            },
                                            tbody({ node, ...props }) {
                                              return <tbody className="bg-white dark:bg-slate-900/30 divide-y divide-slate-100 dark:divide-slate-700/50" {...props} />;
                                            },
                                            tr({ node, ...props }) {
                                              return <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors" {...props} />;
                                            },
                                            th({ node, ...props }) {
                                              return <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider" {...props} />;
                                            },
                                            td({ node, ...props }) {
                                              return <td className="px-6 py-4 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300 align-top leading-relaxed" {...props} />;
                                            },
                                        }}
                                    >
                                        {generatedOutput}
                                    </ReactMarkdown>
                                  </div>
                                )}
                           </div>
                           
                           {/* Document Footer */}
                           <div className="mt-20 pt-8 border-t border-slate-100 dark:border-slate-700 flex flex-col items-center justify-center text-center opacity-60">
                                <div className="flex items-center space-x-2 mb-2">
                                    <div className="h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-500"></div>
                                    <p className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">TechDesk BA Suite</p>
                                    <div className="h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-500"></div>
                                </div>
                                <p className="text-[10px] text-slate-400 dark:text-slate-600 max-w-lg">
                                    Generated by Miraz's TechDesk AI. This document is a draft for review.
                                </p>
                            </div>
                       </div>
                   </div>
               ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 mt-20">
                    {docType === 'ComprehensiveReport' ? <FileStack size={48} className="mb-4 opacity-10" /> : <FileText size={48} className="mb-4 opacity-10" />}
                    <p className="font-medium">AI generated content will appear here</p>
                  </div>
               )}
             </div>
          </div>
          
          {/* Refine & Iterate Panel */}
          {generatedOutput && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 flex flex-col gap-3 shadow-lg animate-fade-in">
                <div className="flex items-center space-x-2 text-indigo-600 dark:text-indigo-400">
                    <Sparkles size={16} />
                    <h3 className="text-xs font-bold uppercase tracking-wider">Refine & Iterate</h3>
                </div>
                <div className="flex gap-2">
                    <input 
                        type="text" 
                        value={refinementInput}
                        onChange={(e) => setRefinementInput(e.target.value)}
                        placeholder="E.g. 'Add a column for status in the table' or 'Make the User Story criteria stricter'..."
                        className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-lg px-4 py-2.5 text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        onKeyDown={(e) => e.key === 'Enter' && handleRefine()}
                    />
                    <button 
                        onClick={handleRefine}
                        disabled={isRefining || !refinementInput.trim()}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                    >
                        {isRefining ? <Loader2 className="animate-spin" size={18} /> : <RefreshCw size={18} />}
                    </button>
                </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BASuite;
