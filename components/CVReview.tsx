
import React, { useState, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { analyzeCV } from '../services/geminiService';
import { exportStructuredToExcel } from '../services/exportService';
import { extractTextFromPdf, extractTextFromDocx } from '../services/documentService';
import { Download, Loader2, FileText, Upload, FileUp, AlertCircle, ShieldCheck, Edit3, CheckCircle, LayoutDashboard, Table, Printer, Briefcase, UserX, AlertTriangle, Globe } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { SUPPORTED_LANGUAGES, LanguageOption } from '../types';

const CVReview: React.FC = () => {
  const [cvText, setCvText] = useState('');
  const [jdText, setJdText] = useState(''); // New State for Job Description
  const [fileName, setFileName] = useState('');
  const [anonymize, setAnonymize] = useState(false); // New State for Anonymization
  
  const [analysisData, setAnalysisData] = useState<any>(null);
  const [loading, setLoading] = useState<false | 'Analyzing'>(false);
  const [fileProcessing, setFileProcessing] = useState(false);
  const [showTextInput, setShowTextInput] = useState(false);
  
  // Language State
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageOption>(SUPPORTED_LANGUAGES[0]);

  const printRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAnalyze = async () => {
    if (!cvText.trim()) {
      alert("Please upload a CV or paste content first.");
      return;
    }
    setLoading('Analyzing');
    setAnalysisData(null);
    try {
      const resultString = await analyzeCV(cvText, jdText, anonymize, selectedLanguage.name);
      // Parse JSON with robust extraction
      let data;
      try {
        // Extract JSON object using regex to handle potential markdown wrappers
        const jsonMatch = resultString.match(/\{[\s\S]*\}/);
        const jsonString = jsonMatch ? jsonMatch[0] : resultString;
        data = JSON.parse(jsonString);
      } catch (e) {
        console.error("JSON Parse error", e);
        data = { 
          report_content: resultString, 
          radar_data: [],
          match_score: 0,
          missing_keywords: []
        };
      }
      setAnalysisData(data);
    } catch (error) {
      console.error(error);
      alert("Analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    const element = printRef.current;
    if (!element) return;
    
    // Determine current theme for background color
    const isDark = document.documentElement.classList.contains('dark');
    const pdfBgColor = isDark ? '#1e293b' : '#ffffff'; // slate-800 or white
    
    // Save original styles
    const originalStyle = {
      width: element.style.width,
      overflow: element.style.overflow,
      height: element.style.height,
      maxHeight: element.style.maxHeight,
      borderRadius: element.style.borderRadius,
      boxShadow: element.style.boxShadow
    };

    // Prepare element for high-quality capture
    // We expand the width to a fixed print-like size (1000px is good for A4 ratio at scale 2)
    element.style.width = '1000px'; 
    element.style.overflow = 'visible'; // Ensure content isn't clipped
    element.style.height = 'auto'; // Full height
    element.style.maxHeight = 'none';
    element.style.borderRadius = '0'; // Clean corners for PDF
    element.style.boxShadow = 'none'; // Remove screen shadows for flat print look

    // Handle internal scrollable elements (like Tables)
    const scrollables = element.querySelectorAll('.overflow-x-auto');
    const originalScrollStyles: { el: HTMLElement, overflow: string }[] = [];
    scrollables.forEach((el) => {
        const hEl = el as HTMLElement;
        originalScrollStyles.push({ el: hEl, overflow: hEl.style.overflow });
        hEl.style.overflow = 'visible'; // Force full table render
        hEl.style.width = '100%'; // Ensure full width usage
    });

    try {
      // Use html2canvas to capture the element
      const canvas = await html2canvas(element, {
        scale: 2, // Retina resolution
        backgroundColor: pdfBgColor,
        useCORS: true,
        logging: false,
        windowWidth: 1000, 
        onclone: (clonedDoc) => {
            // Additional tweaks to cloned DOM if necessary
            // e.g. ensuring text colors contrast well if we forced a BG
        }
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const imgProps = pdf.getImageProperties(imgData);
      const imgWidth = imgProps.width;
      const imgHeight = imgProps.height;
      
      // Calculate dimensions to fit width
      const ratio = pdfWidth / imgWidth;
      const contentHeight = imgHeight * ratio;
      
      let heightLeft = contentHeight;
      let position = 0;

      // Add first page
      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, contentHeight);
      heightLeft -= pdfHeight;

      // Add subsequent pages if content overflows
      while (heightLeft > 0) {
        position -= pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, contentHeight);
        heightLeft -= pdfHeight;
      }
      
      pdf.save(`CV_Analytics_Report_${new Date().toISOString().split('T')[0]}.pdf`);

    } catch (err) {
      console.error("PDF generation failed", err);
      alert("Could not generate PDF. Please try again.");
    } finally {
      // Restore original styles
      element.style.width = originalStyle.width;
      element.style.overflow = originalStyle.overflow;
      element.style.height = originalStyle.height;
      element.style.maxHeight = originalStyle.maxHeight;
      element.style.borderRadius = originalStyle.borderRadius;
      element.style.boxShadow = originalStyle.boxShadow;

      // Restore scrollables
      originalScrollStyles.forEach(({ el, overflow }) => {
          el.style.overflow = overflow;
          el.style.width = '';
      });
    }
  };

  const handleDownloadExcel = () => {
    if(analysisData) {
      exportStructuredToExcel({
          summary: analysisData.report_content,
          radar_data: analysisData.radar_data,
          conclusion: "Refer to full report."
      }, "CV_Analytics_Report");
    }
  };

  const handleFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFileProcessing(true);
    setFileName(file.name);
    setShowTextInput(false); // Hide text input if file uploaded

    try {
      const fileType = file.name.split('.').pop()?.toLowerCase();
      if (fileType === 'pdf') {
        const arrayBuffer = await file.arrayBuffer();
        const text = await extractTextFromPdf(arrayBuffer);
        setCvText(text);
      } else if (fileType === 'docx') {
        const arrayBuffer = await file.arrayBuffer();
        const text = await extractTextFromDocx(arrayBuffer);
        setCvText(text);
      } else if (fileType === 'txt') {
        const text = await file.text();
        setCvText(text);
      } else {
        alert("Unsupported format. Use PDF, DOCX, or TXT.");
      }
    } catch (error) {
      console.error("Error processing file:", error);
      alert("Failed to read file.");
      setFileName('');
      setCvText('');
    } finally {
      setFileProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Helper to split the markdown content for layout purposes
  const getReportParts = () => {
    if (!analysisData?.report_content) return { part1: '', part2: '' };
    
    // Attempt to split at Section 2 header
    const regex = /\n#+ 2\./; 
    const match = analysisData.report_content.match(regex);
    
    if (match && match.index !== undefined) {
      return {
        part1: analysisData.report_content.substring(0, match.index),
        part2: analysisData.report_content.substring(match.index)
      };
    }
    
    return { part1: analysisData.report_content, part2: '' };
  };

  const { part1, part2 } = getReportParts();

  // Custom Tooltip Component for Radar
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 rounded-lg shadow-xl backdrop-blur-sm text-slate-900 dark:text-slate-200">
          <p className="font-bold text-sm mb-1">{payload[0].payload.subject}</p>
          <div className="flex items-center gap-2">
             <div className="h-2 w-2 rounded-full bg-indigo-500"></div>
             <p className="text-indigo-600 dark:text-emerald-400 font-mono font-semibold">Score: {payload[0].value}/100</p>
          </div>
        </div>
      );
    }
    return null;
  };

  const matchScoreData = analysisData?.match_score ? [
    { name: 'Match', value: analysisData.match_score, color: '#10b981' }, // Emerald
    { name: 'Gap', value: 100 - analysisData.match_score, color: '#334155' } // Slate-700
  ] : [];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <LayoutDashboard className="text-indigo-600 dark:text-indigo-500" />
            Talent Matcher & CV Analytics
          </h1>
          <p className="text-slate-500 dark:text-slate-400">Enterprise-grade assessment, JD matching, and risk flagging.</p>
        </div>
        {analysisData && (
          <div className="flex items-center space-x-2">
            <button 
              onClick={handleDownloadExcel}
              className="flex items-center space-x-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors font-medium text-sm"
              title="Download data as Excel"
            >
              <Table size={16} />
              <span>Excel</span>
            </button>
            <button 
              onClick={handleDownloadPDF}
              className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium text-sm"
              title="Download full report as PDF"
            >
              <Printer size={16} />
              <span>Print / PDF</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Controls (1/3) */}
        <div className="lg:col-span-1 space-y-4">
           
           {/* Step 1: Upload CV */}
           <div className="bg-white dark:bg-slate-800 rounded-xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-4 flex items-center justify-between">
                 <div className="flex items-center"><FileText size={16} className="mr-2 text-blue-500 dark:text-blue-400"/> Step 1: Candidate CV</div>
                 
                 {/* Language Dropdown */}
                 <div className="relative group">
                    <button className="flex items-center space-x-1 p-1 bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 rounded text-slate-500 dark:text-slate-300 transition-colors">
                        <Globe size={14} />
                        <span className="text-[10px] font-medium hidden sm:inline">{selectedLanguage.name}</span>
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
              </h3>
              
              <div className="flex flex-col gap-3">
                 <div className="flex items-center gap-2">
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        className="hidden" 
                        accept=".pdf,.docx,.txt"
                        onChange={handleFileChange}
                    />
                    <button 
                        onClick={handleFileClick}
                        disabled={fileProcessing}
                        className="flex-1 flex items-center justify-center space-x-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 font-medium rounded-lg transition-colors border border-slate-200 dark:border-slate-600"
                    >
                        {fileProcessing ? <Loader2 className="animate-spin" size={16} /> : <FileUp size={16} />}
                        <span>Upload File</span>
                    </button>
                    <button 
                        onClick={() => setShowTextInput(!showTextInput)}
                        className={`p-2 rounded-lg border border-slate-200 dark:border-slate-600 transition-colors ${showTextInput ? 'bg-blue-600 text-white border-blue-500' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600'}`}
                        title="Paste Text"
                    >
                        <Edit3 size={18} />
                    </button>
                 </div>

                 {showTextInput && (
                    <textarea
                        className="w-full h-32 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-lg p-3 text-slate-900 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-xs"
                        placeholder="Paste CV text here..."
                        value={cvText}
                        onChange={(e) => { setCvText(e.target.value); setFileName(''); }}
                    />
                 )}

                 {fileName && (
                    <div className="flex items-center text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-500/10 px-3 py-2 rounded-lg text-xs font-medium border border-emerald-200 dark:border-emerald-500/20">
                        <CheckCircle size={14} className="mr-2" />
                        {fileName}
                    </div>
                 )}
                 {!fileName && !showTextInput && cvText.length > 0 && (
                    <div className="flex items-center text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-500/10 px-3 py-2 rounded-lg text-xs font-medium border border-blue-200 dark:border-blue-500/20">
                        <CheckCircle size={14} className="mr-2" />
                        Text Loaded ({cvText.length} chars)
                    </div>
                 )}
              </div>
           </div>

           {/* Step 2: Job Description */}
           <div className="bg-white dark:bg-slate-800 rounded-xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-4 flex items-center">
                 <Briefcase size={16} className="mr-2 text-violet-500 dark:text-violet-400"/> Step 2: Job Description
              </h3>
              <textarea
                className="w-full h-32 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-lg p-3 text-slate-900 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-violet-500 font-sans text-xs"
                placeholder="(Optional) Paste Job Description here to enable Gap Analysis & Match Scoring..."
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
              />
           </div>

           {/* Step 3: Controls */}
           <div className="bg-white dark:bg-slate-800 rounded-xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                 <span className="text-sm text-slate-600 dark:text-slate-300 flex items-center cursor-help" title="Redact names, emails, and specific locations from the report output.">
                    <UserX size={16} className="mr-2 text-slate-400 dark:text-slate-400"/> Anonymize
                 </span>
                 <button 
                    onClick={() => setAnonymize(!anonymize)}
                    className={`w-12 h-6 rounded-full p-1 transition-colors ${anonymize ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-600'}`}
                 >
                    <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${anonymize ? 'translate-x-6' : 'translate-x-0'}`}></div>
                 </button>
              </div>

              <button
                  onClick={handleAnalyze}
                  disabled={loading === 'Analyzing' || !cvText.trim()}
                  className="w-full px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors flex items-center justify-center disabled:opacity-50 shadow-lg shadow-indigo-900/20"
                >
                   {loading === 'Analyzing' ? <Loader2 className="animate-spin mr-2" size={18} /> : <ShieldCheck className="mr-2" size={18} />}
                   {loading === 'Analyzing' ? 'Running AI...' : 'Run Analytics'}
              </button>
           </div>

        </div>

        {/* Right Column: Output (2/3) */}
        <div className="lg:col-span-2">
          {analysisData ? (
             <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-700/50 p-0 md:p-6 h-full">
                
                {/* Visual Dashboard Top */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                    {/* Match Score Card */}
                    {jdText && analysisData.match_score !== undefined && (
                        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex items-center shadow-sm">
                            <div className="w-24 h-24 mr-4 relative">
                                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                                    <PieChart>
                                        <Pie
                                            data={matchScoreData}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={30}
                                            outerRadius={40}
                                            startAngle={90}
                                            endAngle={-270}
                                            dataKey="value"
                                            stroke="none"
                                        >
                                            {matchScoreData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.color} />
                                            ))}
                                        </Pie>
                                    </PieChart>
                                </ResponsiveContainer>
                                <div className="absolute inset-0 flex items-center justify-center flex-col">
                                    <span className="text-xl font-bold text-slate-900 dark:text-white">{analysisData.match_score}%</span>
                                </div>
                            </div>
                            <div>
                                <h4 className="text-slate-900 dark:text-white font-bold text-lg">Match Score</h4>
                                <p className="text-slate-500 dark:text-slate-400 text-xs">Based on skills & experience overlap with JD.</p>
                            </div>
                        </div>
                    )}

                    {/* Missing Keywords Card */}
                    {jdText && analysisData.missing_keywords && analysisData.missing_keywords.length > 0 && (
                        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
                            <h4 className="text-slate-700 dark:text-slate-300 font-bold text-sm mb-2 flex items-center">
                                <AlertTriangle size={16} className="text-amber-500 mr-2" /> Missing Keywords
                            </h4>
                            <div className="flex flex-wrap gap-2">
                                {analysisData.missing_keywords.map((kw: string, i: number) => (
                                    <span key={i} className="px-2 py-1 bg-red-100 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-300 text-xs rounded-md">
                                        {kw}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Document Container */}
                <div 
                    ref={printRef} 
                    className="w-full bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-xl dark:shadow-2xl overflow-hidden min-h-[800px] relative"
                    style={{ borderRadius: '4px' }}
                >
                    {/* Decorative Top Border */}
                    <div className="h-2 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600"></div>
                    
                    <div className="p-10 md:p-14 space-y-8">
                        
                        {/* Report Header */}
                        <div className="flex flex-col border-b-2 border-slate-200 dark:border-slate-700 pb-6">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight uppercase">
                                        {anonymize ? "CONFIDENTIAL CANDIDATE" : "CANDIDATE REPORT"}
                                    </h1>
                                    <h2 className="text-xl text-blue-600 dark:text-blue-400 font-semibold mt-1">CV Analytics & Risk Assessment ({selectedLanguage.name})</h2>
                                </div>
                                <div className="text-right">
                                    <div className="inline-block px-3 py-1 bg-slate-100 dark:bg-slate-700 rounded text-xs font-mono text-slate-600 dark:text-slate-300 mb-1">
                                        REF: {new Date().getTime().toString().slice(-8)}
                                    </div>
                                    <p className="text-sm text-slate-500 font-medium">{new Date().toLocaleDateString()}</p>
                                </div>
                            </div>
                            <div className="flex items-center text-sm text-slate-500 dark:text-slate-400 space-x-4">
                                <span className="flex items-center"><FileText size={14} className="mr-1" /> Source: {fileName || 'Manual Text Input'}</span>
                                <span className="flex items-center"><ShieldCheck size={14} className="mr-1" /> AI-Verified</span>
                                {anonymize && <span className="flex items-center text-amber-500"><UserX size={14} className="mr-1" /> Anonymized</span>}
                            </div>
                        </div>

                        {/* Part 1: Executive Snapshot (Markdown) */}
                        <div className="w-full">
                            <ReactMarkdown 
                                components={{
                                    p: ({node, ...props}) => <p className="mb-6 leading-8 text-slate-700 dark:text-slate-300 tracking-wide text-sm md:text-base" {...props} />,
                                    h1: ({node, ...props}) => <h1 className="text-2xl font-bold text-slate-900 dark:text-white border-l-4 border-blue-500 pl-4 py-2 bg-slate-50 dark:bg-slate-900/50 rounded-r mb-6" {...props} />,
                                    strong: ({node, ...props}) => <strong className="text-slate-900 dark:text-white font-semibold" {...props} />,
                                }}
                            >
                                {part1}
                            </ReactMarkdown>
                        </div>

                        {/* Visual Interlude: Competency Spider Model (Radar Chart) */}
                        {analysisData.radar_data && analysisData.radar_data.length > 0 && (
                        <div className="bg-slate-50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-200 dark:border-slate-700/50 my-8 break-inside-avoid">
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="text-lg font-bold text-indigo-600 dark:text-indigo-400 flex items-center">
                                    <LayoutDashboard className="mr-2" size={20} />
                                    Competency Spider Model
                                </h3>
                                <span className="text-xs text-slate-500 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700">AI Scoring</span>
                            </div>
                            <div className="w-full h-[350px]">
                                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                                    <RadarChart 
                                    cx="50%" 
                                    cy="50%" 
                                    outerRadius="70%" 
                                    data={analysisData.radar_data.map((item: any) => ({
                                        ...item,
                                        displaySubject: item.subject
                                    }))}
                                    >
                                    <PolarGrid stroke="#94a3b8" strokeWidth={1} />
                                    <PolarAngleAxis 
                                        dataKey="displaySubject" 
                                        tick={{ fill: '#64748b', fontSize: 13, fontWeight: 600 }} 
                                    />
                                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                                    <Radar
                                        name="Score"
                                        dataKey="score"
                                        stroke="#8b5cf6"
                                        strokeWidth={3}
                                        fill="#8b5cf6"
                                        fillOpacity={0.4}
                                        isAnimationActive={true} 
                                    />
                                    <Tooltip content={<CustomTooltip />} />
                                    </RadarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        )}

                        {/* Part 2: Detailed Analysis (Markdown) */}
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
                                    table({ node, ...props }) {
                                        return (
                                        <div className="overflow-x-auto my-8 border border-slate-200 dark:border-slate-700 rounded-lg shadow-md print:overflow-visible">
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
                                {part2}
                            </ReactMarkdown>
                        </div>

                        {/* Footer */}
                        <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-center opacity-60">
                            <div className="flex items-center space-x-2 mb-2">
                                <div className="h-1 w-1 rounded-full bg-slate-400 dark:bg-slate-500"></div>
                                <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase">TechDesk AI Intelligence</p>
                                <div className="h-1 w-1 rounded-full bg-slate-400 dark:bg-slate-500"></div>
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-600 max-w-lg">
                                This report is generated by AI for decision support purposes only. 
                                It does not constitute a final hiring recommendation. 
                                All inferences should be verified during the interview process.
                            </p>
                        </div>

                    </div>
                </div>
             </div>
          ) : (
             /* Empty State / Placeholder */
             <div className="flex flex-col items-center justify-center h-full border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-900/50 min-h-[500px]">
                <div className="p-4 bg-slate-100 dark:bg-slate-800 rounded-full mb-4 shadow-lg shadow-black/5 dark:shadow-black/20">
                   <Upload size={32} className="text-slate-400 dark:text-slate-600" />
                </div>
                <p className="text-slate-500 dark:text-slate-400 font-medium text-lg">Upload a CV to generate report</p>
                <p className="text-sm text-slate-400 dark:text-slate-600 mt-2">Optional: Add JD for Gap Analysis</p>
             </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CVReview;
