
import React, { useState, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { analyzeProposal } from '../services/geminiService';
import { exportStructuredToExcel } from '../services/exportService';
import { extractTextFromPdf, extractTextFromDocx } from '../services/documentService';
import { Download, Loader2, FileText, Upload, FileUp, AlertCircle, ShieldCheck, Edit3, CheckCircle, LayoutDashboard, Table, Printer, FileSignature, Globe } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { SUPPORTED_LANGUAGES, LanguageOption } from '../types';

const ProposalReview: React.FC = () => {
  const [proposalText, setProposalText] = useState('');
  const [fileName, setFileName] = useState('');
  const [analysisData, setAnalysisData] = useState<any>(null);
  const [loading, setLoading] = useState<false | 'Analyzing'>(false);
  const [fileProcessing, setFileProcessing] = useState(false);
  const [showTextInput, setShowTextInput] = useState(false);
  
  // Language State
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageOption>(SUPPORTED_LANGUAGES[0]);

  const printRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAnalyze = async () => {
    if (!proposalText.trim()) {
      alert("Please upload a proposal or paste content first.");
      return;
    }
    setLoading('Analyzing');
    setAnalysisData(null);
    try {
      const resultString = await analyzeProposal(proposalText, selectedLanguage.name);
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
          radar_data: [] 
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
    
    try {
      // Use html2canvas to capture the element
      const canvas = await html2canvas(element, {
        scale: 2, 
        backgroundColor: '#1e293b', // Force slate-800 background for the PDF
        useCORS: true,
        logging: false,
        windowWidth: 1000, // Fixed width for consistent rendering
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
      
      pdf.save(`Proposal_Analysis_Report_${new Date().toISOString().split('T')[0]}.pdf`);

    } catch (err) {
      console.error("PDF generation failed", err);
      alert("Could not generate PDF.");
    }
  };

  const handleDownloadExcel = () => {
    if(analysisData) {
      exportStructuredToExcel({
          summary: analysisData.report_content,
          radar_data: analysisData.radar_data,
          conclusion: "Refer to full report."
      }, "Proposal_Analysis_Report");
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
        setProposalText(text);
      } else if (fileType === 'docx') {
        const arrayBuffer = await file.arrayBuffer();
        const text = await extractTextFromDocx(arrayBuffer);
        setProposalText(text);
      } else if (fileType === 'txt') {
        const text = await file.text();
        setProposalText(text);
      } else {
        alert("Unsupported format. Use PDF, DOCX, or TXT.");
      }
    } catch (error) {
      console.error("Error processing file:", error);
      alert("Failed to read file.");
      setFileName('');
      setProposalText('');
    } finally {
      setFileProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Helper to split the markdown content for layout purposes
  // We want to put Section 1 (Executive Assessment) -> Chart -> Rest of Report
  const getReportParts = () => {
    if (!analysisData?.report_content) return { part1: '', part2: '' };
    
    // Attempt to split at Section 2 header
    // Matches "# 2." or "## 2." with flexible spacing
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

  // Custom Tooltip Component
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900/90 border border-slate-700 p-3 rounded-lg shadow-xl backdrop-blur-sm text-slate-200">
          <p className="font-bold text-sm mb-1">{payload[0].payload.subject}</p>
          <div className="flex items-center gap-2">
             <div className="h-2 w-2 rounded-full bg-amber-500"></div>
             <p className="text-amber-400 font-mono font-semibold">Score: {payload[0].value}/100</p>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
             <FileSignature className="text-amber-500" size={28} />
             Proposal Review & Analytics
          </h1>
          <p className="text-slate-500 dark:text-slate-400">Strategic bid analysis, win probability estimation, and gap assessment.</p>
        </div>
        {analysisData && (
          <div className="flex items-center space-x-2">
            <button 
              onClick={handleDownloadExcel}
              className="flex items-center space-x-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg transition-colors font-medium text-sm"
              title="Download data as Excel"
            >
              <Table size={16} />
              <span>Excel</span>
            </button>
            <button 
              onClick={handleDownloadPDF}
              className="flex items-center space-x-2 px-4 py-2 bg-blue-700 hover:bg-blue-600 text-white rounded-lg transition-colors font-medium text-sm"
              title="Download full report as PDF"
            >
              <Printer size={16} />
              <span>Print / PDF</span>
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-6">
        {/* Input Section */}
        <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
             {/* Controls */}
             <div className="flex items-center gap-3 w-full md:w-auto">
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
                  className="flex items-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors disabled:opacity-50"
                  title="Upload a PDF, DOCX, or TXT file"
                >
                  {fileProcessing ? <Loader2 className="animate-spin" size={18} /> : <FileUp size={18} />}
                  <span>Upload Proposal</span>
                </button>
                
                <button 
                  onClick={() => setShowTextInput(!showTextInput)}
                  className="flex items-center space-x-2 px-4 py-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 font-medium rounded-lg transition-colors"
                  title={showTextInput ? "Hide input" : "Paste Text"}
                >
                  <Edit3 size={18} />
                  <span>{showTextInput ? 'Hide Input' : 'Paste Text'}</span>
                </button>

                {/* Language Dropdown */}
                <div className="relative group">
                    <button className="flex items-center space-x-1 p-2 bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 rounded-lg text-slate-500 dark:text-slate-300 transition-colors border border-slate-200 dark:border-slate-600">
                        <Globe size={18} />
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
             </div>

             {/* Status Indicator */}
             <div className="flex-1 flex items-center justify-center md:justify-start px-4">
                {fileName ? (
                   <div className="flex items-center text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-500/10 px-3 py-1.5 rounded-full text-sm font-medium border border-emerald-200 dark:border-emerald-500/20">
                      <CheckCircle size={16} className="mr-2" />
                      Loaded: {fileName}
                   </div>
                ) : proposalText.length > 0 ? (
                    <div className="flex items-center text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-500/10 px-3 py-1.5 rounded-full text-sm font-medium border border-blue-200 dark:border-blue-500/20">
                      <CheckCircle size={16} className="mr-2" />
                      Text Content Ready ({proposalText.length} chars)
                   </div>
                ) : (
                   <div className="text-slate-500 dark:text-slate-500 text-sm flex items-center">
                     <AlertCircle size={16} className="mr-2" />
                     No content loaded
                   </div>
                )}
             </div>

             {/* Action Buttons */}
             <div className="flex items-center gap-2 w-full md:w-auto">
                <button
                  onClick={handleAnalyze}
                  disabled={loading === 'Analyzing' || !proposalText.trim()}
                  className="flex-1 md:flex-none px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg transition-colors flex items-center justify-center disabled:opacity-50 shadow-lg shadow-amber-900/20"
                >
                   {loading === 'Analyzing' ? <Loader2 className="animate-spin mr-2" size={18} /> : <ShieldCheck className="mr-2" size={18} />}
                   {loading === 'Analyzing' ? 'Analyzing...' : 'Run Analysis'}
                </button>
             </div>
          </div>

          {/* Conditional Text Input */}
          {showTextInput && (
            <div className="mt-4 animate-fade-in">
              <textarea
                className="w-full h-48 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-lg p-4 text-slate-900 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono text-sm"
                placeholder="Paste Proposal or RFP text here..."
                value={proposalText}
                onChange={(e) => {
                   setProposalText(e.target.value);
                   setFileName(''); 
                }}
              ></textarea>
            </div>
          )}
        </div>

        {/* Output Section */}
        {analysisData ? (
          <div className="flex justify-center bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-700/50 p-0 md:p-8">
             
             {/* Document Container - Styled to look like A4/Document */}
             <div 
                ref={printRef} 
                className="w-full max-w-4xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-xl dark:shadow-2xl overflow-hidden min-h-[800px] relative"
                style={{ borderRadius: '4px' }}
             >
                {/* Decorative Top Border */}
                <div className="h-2 w-full bg-gradient-to-r from-amber-500 via-orange-600 to-red-600"></div>
                
                <div className="p-10 md:p-14 space-y-8">
                    
                    {/* Report Header */}
                    <div className="flex flex-col border-b-2 border-slate-200 dark:border-slate-700 pb-6">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight uppercase">Strategic Review</h1>
                                <h2 className="text-xl text-amber-500 font-semibold mt-1">Proposal Analytics & Strategy ({selectedLanguage.name})</h2>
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
                        </div>
                    </div>

                    {/* Part 1: Executive Assessment (Markdown) */}
                    <div className="w-full">
                        <ReactMarkdown 
                            components={{
                                p: ({node, ...props}) => <p className="mb-6 leading-8 text-slate-700 dark:text-slate-300 tracking-wide text-sm md:text-base" {...props} />,
                                h1: ({node, ...props}) => <h1 className="text-2xl font-bold text-slate-900 dark:text-white border-l-4 border-amber-500 pl-4 py-2 bg-slate-50 dark:bg-slate-900/50 rounded-r mb-6" {...props} />,
                                strong: ({node, ...props}) => <strong className="text-slate-900 dark:text-white font-semibold" {...props} />,
                            }}
                        >
                            {part1}
                        </ReactMarkdown>
                    </div>

                    {/* Visual Interlude: Strategy Radar Chart */}
                    {analysisData.radar_data && analysisData.radar_data.length > 0 && (
                    <div className="bg-slate-50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-200 dark:border-slate-700/50 my-8 break-inside-avoid">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-lg font-bold text-amber-500 flex items-center">
                                <LayoutDashboard className="mr-2" size={20} />
                                Proposal Scorecard
                            </h3>
                            <span className="text-xs text-slate-500 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700">AI Assessment</span>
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
                                    stroke="#f59e0b" // Amber-500
                                    strokeWidth={3}
                                    fill="#f59e0b"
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
                                h2: ({node, ...props}) => <h2 className="text-2xl font-semibold text-amber-500 mb-5 mt-10 flex items-center" {...props} />,
                                h3: ({node, ...props}) => <h3 className="text-xl font-medium text-emerald-600 dark:text-emerald-400 mb-3 mt-8" {...props} />,
                                ul: ({node, ...props}) => <ul className="list-disc pl-6 space-y-3 mb-6 text-slate-700 dark:text-slate-300" {...props} />,
                                ol: ({node, ...props}) => <ol className="list-decimal pl-6 space-y-3 mb-6 text-slate-700 dark:text-slate-300" {...props} />,
                                li: ({node, ...props}) => <li className="leading-7 pl-2" {...props} />,
                                strong: ({node, ...props}) => <strong className="text-slate-900 dark:text-white font-semibold" {...props} />,
                                blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-amber-500 bg-slate-50 dark:bg-slate-900/30 p-4 italic text-slate-600 dark:text-slate-300 my-8 rounded-r-lg" {...props} />,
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
                            {part2}
                        </ReactMarkdown>
                    </div>

                    {/* Footer */}
                    <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-center opacity-60">
                        <div className="flex items-center space-x-2 mb-2">
                             <div className="h-1 w-1 rounded-full bg-slate-400 dark:bg-slate-500"></div>
                             <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase">TechDesk Strategy Unit</p>
                             <div className="h-1 w-1 rounded-full bg-slate-400 dark:bg-slate-500"></div>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-600 max-w-lg">
                            This strategic analysis is generated by AI. It is intended to support decision-making, not replace professional bid management.
                        </p>
                    </div>

                </div>
             </div>
          </div>
        ) : (
          /* Empty State / Placeholder */
          <div className="flex flex-col items-center justify-center h-[400px] border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-900/50">
             <div className="p-4 bg-slate-100 dark:bg-slate-800 rounded-full mb-4 shadow-lg shadow-black/5 dark:shadow-black/20">
                <Upload size={32} className="text-slate-400 dark:text-slate-600" />
             </div>
             <p className="text-slate-500 dark:text-slate-400 font-medium text-lg">Upload Proposal or RFP for Analysis</p>
             <p className="text-sm text-slate-400 dark:text-slate-600 mt-2">Supports PDF, DOCX, TXT</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProposalReview;
