
import React, { useState, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { useSearchParams } from 'react-router-dom';
import { translateJargon, generateMeetingMinutes } from '../services/geminiService';
import { addToHistory } from '../services/historyService';
import { exportToPDF, exportToExcel } from '../services/exportService';
import { extractTextFromPdf, extractTextFromDocx } from '../services/documentService';
import { ToolType, MeetingMinutesStructure, SUPPORTED_LANGUAGES, LanguageOption } from '../types';
import { 
  MessageSquare, RefreshCw, Mic, Languages, ArrowRight, Loader2, Copy, Check, Download, Table, Paperclip, Square,
  Mail, ListChecks, Calendar, User, Smile, Meh, Frown, Users, CheckCircle2, Circle, ShieldCheck, FileText, Globe
} from 'lucide-react';

type Mode = 'Translator' | 'MeetingMinutes';

const CommsHub: React.FC = () => {
  const [searchParams] = useSearchParams();
  const mode = (searchParams.get('mode') as Mode) || 'MeetingMinutes';

  const [inputText, setInputText] = useState('');
  const [translationDirection, setTranslationDirection] = useState<'ToBusiness' | 'ToTech'>('ToBusiness');
  
  // Output States
  const [output, setOutput] = useState(''); // Raw string for Translator
  const [minutesData, setMinutesData] = useState<MeetingMinutesStructure | null>(null); // Structured data for Minutes
  const [activeTab, setActiveTab] = useState<'document' | 'email'>('document');

  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  
  // Language State
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageOption>(SUPPORTED_LANGUAGES[0]);

  // Input Tools State
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  React.useEffect(() => {
    setOutput('');
    setMinutesData(null);
    setInputText('');
    setActiveTab('document');
  }, [mode]);

  const handleProcess = async () => {
    if (!inputText.trim()) return;
    setLoading(true);
    setOutput('');
    setMinutesData(null);
    
    try {
      let result = '';
      let type: ToolType;
      
      if (mode === 'Translator') {
        result = await translateJargon(inputText, translationDirection, selectedLanguage.name);
        setOutput(result);
        type = ToolType.COMMS_TRANSLATOR;
      } else {
        result = await generateMeetingMinutes(inputText, selectedLanguage.name);
        try {
          // Attempt to parse structured JSON
          const parsed = JSON.parse(result);
          setMinutesData(parsed);
          setOutput(result); // Store raw for history/backup
        } catch (e) {
          console.warn("Could not parse minutes JSON, falling back to text", e);
          setOutput(result);
        }
        type = ToolType.MEETING_MINUTES;
      }
      
      // Save to history
      addToHistory({
        type: type,
        query: `(${selectedLanguage.name}) ${inputText}`,
        response: result
      });

    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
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
    recognition.lang = selectedLanguage.code; // Use selected language
    recognition.onresult = (event: any) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }
      if (finalTranscript) {
          setInputText(prev => {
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
        setInputText(prev => {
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

  const outputId = "comms-output-content";

  const getSentimentIcon = (sentiment?: string) => {
      switch(sentiment?.toLowerCase()) {
          case 'positive': return <Smile className="text-emerald-500 dark:text-emerald-400" size={20} />;
          case 'tense': return <Frown className="text-red-500 dark:text-red-400" size={20} />;
          case 'constructive': return <CheckCircle2 className="text-blue-500 dark:text-blue-400" size={20} />;
          default: return <Meh className="text-slate-400" size={20} />;
      }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {mode === 'Translator' ? 'Tech-Business Translator' : 'Meeting Minutes Automator'}
          </h1>
          <p className="text-slate-500 dark:text-slate-400">
            {mode === 'Translator' 
              ? 'Translate technical jargon to business speak and vice versa.' 
              : 'Turn raw notes into structured professional minutes with action items.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-[calc(100vh-12rem)]">
        {/* Input Area */}
        <div className="space-y-4 flex flex-col h-full">
           <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
             {mode === 'Translator' && (
                 <div className="flex items-center space-x-4">
                    <span className={`text-sm font-medium ${translationDirection === 'ToBusiness' ? 'text-slate-900 dark:text-white' : 'text-slate-500'}`}>Tech Jargon</span>
                    <button 
                      onClick={() => setTranslationDirection(prev => prev === 'ToBusiness' ? 'ToTech' : 'ToBusiness')}
                      className="p-2 rounded-full bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-cyan-500 dark:text-cyan-400 transition-colors"
                    >
                       <RefreshCw size={16} />
                    </button>
                    <span className={`text-sm font-medium ${translationDirection === 'ToTech' ? 'text-slate-900 dark:text-white' : 'text-slate-500'}`}>Business Speak</span>
                 </div>
             )}
             {mode !== 'Translator' && <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Input Transcript / Notes</span>}
             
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

           <div className="relative flex-1">
             <textarea
               className="w-full h-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-6 text-slate-900 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500 resize-none shadow-inner font-sans text-sm placeholder:text-slate-400"
               placeholder={
                 isRecording 
                 ? `Listening (${selectedLanguage.name})...` 
                 : mode === 'Translator' 
                    ? (translationDirection === 'ToBusiness' ? "Paste technical explanation here (e.g., 'The API latency is caused by an N+1 query problem...')" : "Paste business requirement here...")
                    : "Paste raw meeting notes, transcript, or bullet points here..."
               }
               value={inputText}
               onChange={(e) => setInputText(e.target.value)}
             ></textarea>
             <div className="absolute bottom-4 right-4">
               <button
                 onClick={handleProcess}
                 disabled={loading || !inputText.trim()}
                 className="px-6 py-2 bg-cyan-600 hover:bg-cyan-700 text-white font-medium rounded-full shadow-lg transition-transform transform hover:scale-105 disabled:opacity-50 disabled:scale-100 flex items-center"
               >
                 {loading ? <Loader2 className="animate-spin" size={20} /> : (mode === 'Translator' ? <Languages size={20} /> : <Mic size={20} />)}
                 <span className="ml-2">{mode === 'Translator' ? 'Translate' : 'Process Notes'}</span>
               </button>
             </div>
           </div>
        </div>

        {/* Output Area */}
        <div className="h-full">
           <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 h-full flex flex-col relative overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center bg-white dark:bg-slate-800 z-10">
                 
                 {minutesData ? (
                    <div className="flex space-x-2">
                        <button
                          onClick={() => setActiveTab('document')}
                          className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'document' ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700/50'}`}
                        >
                            <ListChecks size={16} />
                            <span>Minutes</span>
                        </button>
                        <button
                          onClick={() => setActiveTab('email')}
                          className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'email' ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700/50'}`}
                        >
                            <Mail size={16} />
                            <span>Email Draft</span>
                        </button>
                    </div>
                 ) : (
                    <h3 className="font-semibold text-slate-900 dark:text-slate-200">
                        {mode === 'Translator' ? 'Translated Context' : 'Generated Output'}
                    </h3>
                 )}

                 {(output || minutesData) && (
                    <div className="flex items-center space-x-2">
                       <button 
                         onClick={() => exportToPDF(outputId, `${mode}_Export`)}
                         className="p-2 text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
                         title="Export to PDF"
                       >
                         <Download size={18} />
                       </button>
                       <button 
                        onClick={() => handleCopy(activeTab === 'email' && minutesData ? `Subject: ${minutesData.email_subject}\n\n${minutesData.email_body}` : output)} 
                        className="text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors" 
                        title="Copy to Clipboard"
                       >
                         {copied ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
                       </button>
                    </div>
                 )}
              </div>

              <div className="flex-1 p-6 overflow-y-auto bg-slate-50 dark:bg-slate-900/30 flex justify-center" id={outputId}>
                {minutesData && mode === 'MeetingMinutes' ? (
                   activeTab === 'document' ? (
                       <div className="w-full max-w-[800px] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-xl dark:shadow-2xl overflow-hidden relative rounded-md animate-fade-in">
                            {/* Decorative Gradient Line */}
                           <div className="h-2 w-full bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500"></div>
                           
                           <div className="p-10 md:p-14 space-y-8">
                                {/* Header */}
                                <div className="flex flex-col border-b-2 border-slate-200 dark:border-slate-700 pb-6">
                                    <div className="flex justify-between items-start mb-4">
                                        <div>
                                            <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight uppercase">
                                                Meeting Minutes
                                            </h1>
                                            <h2 className="text-xl text-cyan-600 dark:text-cyan-400 font-semibold mt-1">{minutesData.title}</h2>
                                        </div>
                                        <div className="text-right flex flex-col items-end">
                                            <div className="inline-block px-3 py-1 bg-slate-100 dark:bg-slate-700 rounded text-xs font-mono text-slate-600 dark:text-slate-300 mb-2">
                                                DATE: {minutesData.date}
                                            </div>
                                            <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-850 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700">
                                                {getSentimentIcon(minutesData.sentiment)}
                                                <span className="text-xs font-medium capitalize text-slate-600 dark:text-slate-300">{minutesData.sentiment} Tone</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center text-sm text-slate-500 dark:text-slate-400 space-x-4">
                                        <span className="flex items-center"><Users size={14} className="mr-1" /> Attendees: {minutesData.attendees.join(', ')}</span>
                                        <span className="flex items-center"><ShieldCheck size={14} className="mr-1" /> AI-Summarized</span>
                                    </div>
                                </div>

                               {/* Executive Summary */}
                               <div className="bg-slate-50 dark:bg-slate-900/30 p-6 rounded-l-md border-l-4 border-cyan-500">
                                   <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-3">Executive Summary</h3>
                                   <p className="text-slate-700 dark:text-slate-300 leading-8 text-sm md:text-base">{minutesData.summary}</p>
                               </div>

                               {/* Decisions */}
                               {minutesData.decisions && minutesData.decisions.length > 0 && (
                                   <div>
                                       <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-500 uppercase tracking-wider mb-4 flex items-center border-b border-slate-200 dark:border-slate-700 pb-2 mt-8">
                                           <CheckCircle2 size={16} className="mr-2" /> Decisions Made
                                       </h3>
                                       <ul className="space-y-3">
                                           {minutesData.decisions.map((decision, i) => (
                                               <li key={i} className="flex items-start">
                                                   <Check size={16} className="text-emerald-600 dark:text-emerald-500 mt-1.5 mr-3 flex-shrink-0" />
                                                   <span className="text-slate-700 dark:text-slate-300 text-sm md:text-base leading-relaxed">{decision}</span>
                                               </li>
                                           ))}
                                       </ul>
                                   </div>
                               )}

                               {/* Action Items Table */}
                               {minutesData.action_items && minutesData.action_items.length > 0 && (
                                   <div>
                                       <h3 className="text-sm font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-4 flex items-center border-b border-slate-200 dark:border-slate-700 pb-2 mt-8">
                                           <ListChecks size={16} className="mr-2" /> Action Items
                                       </h3>
                                       <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 shadow-md">
                                           <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                                               <thead className="bg-slate-100 dark:bg-slate-800">
                                                   <tr>
                                                       <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">Task</th>
                                                       <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider w-32">Owner</th>
                                                       <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider w-32">Due Date</th>
                                                   </tr>
                                               </thead>
                                               <tbody className="divide-y divide-slate-200 dark:divide-slate-700 bg-white dark:bg-slate-900/30">
                                                   {minutesData.action_items.map((item, i) => (
                                                       <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                                                           <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.task}</td>
                                                           <td className="px-6 py-4 text-sm text-slate-500 dark:text-slate-400">
                                                               <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
                                                                   {item.owner}
                                                               </span>
                                                           </td>
                                                           <td className="px-6 py-4 text-sm text-slate-500 dark:text-slate-400 font-mono">{item.due_date}</td>
                                                       </tr>
                                                   ))}
                                               </tbody>
                                           </table>
                                       </div>
                                   </div>
                               )}

                               {/* Discussion Topics */}
                               <div>
                                   <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4 border-b border-slate-200 dark:border-slate-700 pb-2 mt-8">Discussion Details</h3>
                                   <div className="space-y-6">
                                       {minutesData.key_topics.map((topic, i) => (
                                           <div key={i}>
                                               <h4 className="font-semibold text-slate-900 dark:text-white text-base mb-2 flex items-center">
                                                   <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 w-6 h-6 rounded-full flex items-center justify-center text-xs mr-3 border border-slate-200 dark:border-slate-700">{i+1}</span>
                                                   {topic.topic}
                                               </h4>
                                               <p className="text-sm md:text-base text-slate-600 dark:text-slate-400 leading-8 pl-9">{topic.details}</p>
                                           </div>
                                       ))}
                                   </div>
                               </div>

                               {/* Document Footer */}
                               <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-center opacity-60">
                                    <p className="text-[10px] text-slate-500 dark:text-slate-600 uppercase tracking-widest font-semibold">CONFIDENTIAL - INTERNAL USE ONLY</p>
                                </div>
                           </div>
                       </div>
                   ) : (
                       <div className="w-full max-w-[800px] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-xl dark:shadow-2xl overflow-hidden relative rounded-md animate-fade-in flex flex-col">
                            {/* Email Header UI */}
                            <div className="bg-slate-100 dark:bg-slate-900 p-4 border-b border-slate-200 dark:border-slate-700">
                                <div className="space-y-3">
                                    <div className="flex border-b border-slate-200 dark:border-slate-800 pb-2">
                                        <span className="text-slate-500 text-sm w-20">To:</span>
                                        <span className="text-slate-700 dark:text-slate-300 text-sm bg-white dark:bg-slate-800 px-2 rounded">All Attendees</span>
                                    </div>
                                    <div className="flex border-b border-slate-200 dark:border-slate-800 pb-2 items-center justify-between">
                                        <div className="flex items-center w-full">
                                            <span className="text-slate-500 text-sm w-20">Subject:</span>
                                            <span className="text-slate-800 dark:text-slate-200 text-sm font-medium flex-1">{minutesData.email_subject}</span>
                                        </div>
                                        <button onClick={() => handleCopy(minutesData.email_subject)} className="text-xs text-blue-500 dark:text-blue-400 hover:text-blue-600 dark:hover:text-white">Copy</button>
                                    </div>
                                </div>
                            </div>
                            
                            <div className="p-8 flex-1 bg-white text-slate-900 font-sans text-sm leading-8 overflow-y-auto relative">
                                <button 
                                    onClick={() => handleCopy(minutesData.email_body)} 
                                    className="absolute top-4 right-4 p-2 bg-slate-100 hover:bg-slate-200 rounded text-slate-500"
                                    title="Copy Body"
                                >
                                    <Copy size={16} />
                                </button>
                                <div className="whitespace-pre-wrap max-w-2xl mx-auto text-slate-900">
                                    {minutesData.email_body}
                                </div>
                            </div>
                       </div>
                   )
                ) : output ? (
                   /* Translator Output in Document Style */
                   <div className="w-full max-w-[800px] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-xl dark:shadow-2xl overflow-hidden relative rounded-md animate-fade-in">
                       <div className="h-1 w-full bg-gradient-to-r from-blue-500 to-indigo-500"></div>
                       <div className="p-10 md:p-14">
                            <div className="mb-8 pb-4 border-b border-slate-200 dark:border-slate-700">
                                <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1">Translation Result ({selectedLanguage.name})</h2>
                                <p className="text-xs text-slate-500 uppercase tracking-widest">{translationDirection === 'ToBusiness' ? 'Tech > Business' : 'Business > Tech'}</p>
                            </div>
                            <div className="w-full">
                                <ReactMarkdown
                                    components={{
                                        p: ({node, ...props}) => <p className="mb-6 leading-8 text-slate-700 dark:text-slate-300 tracking-wide text-base" {...props} />,
                                        strong: ({node, ...props}) => <strong className="text-slate-900 dark:text-white font-semibold" {...props} />,
                                    }}
                                >
                                    {output}
                                </ReactMarkdown>
                            </div>
                       </div>
                   </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 opacity-50 mt-20">
                    <ArrowRight size={32} className="mb-2" />
                    <p>Result will appear here</p>
                  </div>
                )}
              </div>
           </div>
        </div>
      </div>
    </div>
  );
};

export default CommsHub;
