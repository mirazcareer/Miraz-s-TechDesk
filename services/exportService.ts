import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import * as XLSX from 'xlsx';

/**
 * Helper: Converts an SVG element to a PNG Data URL.
 * Essential for exporting Mermaid diagrams to Word.
 */
const convertSvgToPng = (svg: SVGSVGElement): Promise<string> => {
    return new Promise((resolve, reject) => {
        try {
            // Get dimensions
            const rect = svg.getBoundingClientRect();
            const width = rect.width || parseInt(svg.getAttribute('width') || '0') || 500;
            const height = rect.height || parseInt(svg.getAttribute('height') || '0') || 300;
            
            // Serialize SVG
            const serializer = new XMLSerializer();
            const svgStr = serializer.serializeToString(svg);
            const svgBlob = new Blob([svgStr], {type: 'image/svg+xml;charset=utf-8'});
            const url = URL.createObjectURL(svgBlob);
            
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                // 2x scale for better resolution in docs
                const scale = 2; 
                canvas.width = width * scale;
                canvas.height = height * scale;
                
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    URL.revokeObjectURL(url);
                    resolve('');
                    return;
                }
                
                // Determine background color based on theme to prevent transparent black issues
                const isDark = document.documentElement.classList.contains('dark');
                ctx.fillStyle = isDark ? '#1e293b' : '#ffffff'; 
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                
                ctx.scale(scale, scale);
                ctx.drawImage(img, 0, 0, width, height);
                
                URL.revokeObjectURL(url);
                resolve(canvas.toDataURL('image/png'));
            };
            img.onerror = (e) => {
                console.warn('SVG conversion failed', e);
                URL.revokeObjectURL(url);
                resolve('');
            };
            img.src = url;
        } catch (e) {
            console.error(e);
            resolve('');
        }
    });
};

/**
 * Exports a specific HTML element to PDF.
 * Handles full scroll height and ensures proper background styling.
 */
export const exportToPDF = async (elementId: string, fileName: string) => {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`Element with id ${elementId} not found`);
    return;
  }

  // 1. Snapshot current styles to restore later
  const originalStyle = {
    width: element.style.width,
    height: element.style.height,
    maxHeight: element.style.maxHeight,
    overflow: element.style.overflow,
    borderRadius: element.style.borderRadius,
    boxShadow: element.style.boxShadow,
    border: element.style.border
  };

  // 2. Determine theme colors
  const isDark = document.documentElement.classList.contains('dark');
  const bgColor = isDark ? '#0f172a' : '#ffffff'; 
  const textColor = isDark ? '#f8fafc' : '#0f172a';

  // 3. Prepare element for "Print" mode
  // Force fixed width to simulate A4 paper ratio (approx) and full height
  element.style.width = '1000px'; 
  element.style.height = 'auto';
  element.style.maxHeight = 'none';
  element.style.overflow = 'visible';
  element.style.borderRadius = '0';
  element.style.boxShadow = 'none';
  element.style.border = 'none';
  
  // Handle internal scrollables (like tables)
  const scrollables = element.querySelectorAll('.overflow-x-auto');
  const originalScrolls: {el: HTMLElement, overflow: string}[] = [];
  scrollables.forEach(el => {
      const hEl = el as HTMLElement;
      originalScrolls.push({el: hEl, overflow: hEl.style.overflow});
      hEl.style.overflow = 'visible';
  });

  try {
    const canvas = await html2canvas(element, {
      scale: 2, // Retina quality
      useCORS: true,
      backgroundColor: bgColor,
      logging: false,
      windowWidth: 1000
    });

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = canvas.width;
    const imgHeight = canvas.height;
    
    const ratio = pdfWidth / imgWidth;
    const contentHeight = imgHeight * ratio;
    
    let heightLeft = contentHeight;
    let position = 0;

    // Add first page
    pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, contentHeight);
    heightLeft -= pdfHeight;

    // Add subsequent pages
    while (heightLeft > 0) {
      position -= pdfHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, contentHeight);
      heightLeft -= pdfHeight;
    }
    
    pdf.save(`${fileName}_${new Date().toISOString().split('T')[0]}.pdf`);

  } catch (err) {
    console.error("PDF generation failed", err);
  } finally {
    // 4. Restore original styles
    element.style.width = originalStyle.width;
    element.style.height = originalStyle.height;
    element.style.maxHeight = originalStyle.maxHeight;
    element.style.overflow = originalStyle.overflow;
    element.style.borderRadius = originalStyle.borderRadius;
    element.style.boxShadow = originalStyle.boxShadow;
    element.style.border = originalStyle.border;

    originalScrolls.forEach(item => {
        item.el.style.overflow = item.overflow;
    });
  }
};

/**
 * Exports a specific HTML element to PNG Image.
 */
export const exportToPNG = async (elementId: string, fileName: string) => {
  const element = document.getElementById(elementId);
  if (!element) return;

  const isDark = document.documentElement.classList.contains('dark');
  const bgColor = isDark ? '#0f172a' : '#ffffff';

  // Similar expansion logic as PDF to capture full content
  const originalWidth = element.style.width;
  const originalHeight = element.style.height;
  const originalOverflow = element.style.overflow;
  
  element.style.width = '1000px';
  element.style.height = 'auto';
  element.style.overflow = 'visible';

  try {
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: bgColor,
      logging: false,
      windowWidth: 1000
    });
    
    const link = document.createElement('a');
    link.download = `${fileName}_${new Date().toISOString().split('T')[0]}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } catch (err) {
    console.error("PNG export failed", err);
  } finally {
    element.style.width = originalWidth;
    element.style.height = originalHeight;
    element.style.overflow = originalOverflow;
  }
};

/**
 * Exports text content to a simple Excel file.
 */
export const exportToExcel = (content: string, fileName: string) => {
  try {
    const wb = XLSX.utils.book_new();
    const rows = content.split('\n').map(line => [line]);
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 100 }];
    XLSX.utils.book_append_sheet(wb, ws, "Report");
    XLSX.writeFile(wb, `${fileName}_${new Date().toISOString().split('T')[0]}.xlsx`);
  } catch (err) {
    console.error("Excel generation failed", err);
  }
};

/**
 * Exports HTML/Markdown content to a Microsoft Word compatible file.
 * Handles SVGs (Mermaid Diagrams) by converting them to PNGs first.
 */
export const exportToWord = async (elementId: string, fileName: string) => {
  const originalElement = document.getElementById(elementId);
  if (!originalElement) return;

  // 1. Clone node to safely modify structure for export (replace SVGs with Imgs)
  const element = originalElement.cloneNode(true) as HTMLElement;

  // 2. Process SVGs (Mermaid, Recharts, Icons)
  // We need to use the ORIGINAL elements to capture correct layout/styles for canvas conversion
  // but update the CLONE with the results.
  const originalSvgs = originalElement.querySelectorAll('svg');
  const cloneSvgs = element.querySelectorAll('svg');

  if (originalSvgs.length === cloneSvgs.length) {
      // Parallel processing of images
      const promises = Array.from(originalSvgs).map(async (svg, i) => {
          const rect = svg.getBoundingClientRect();
          // Filter out tiny icons (like the copy button icon) to keep Word doc clean?
          // Let's keep big diagrams (width > 100) or check class names
          // But generally, converting all is safer for visual fidelity.
          
          if (rect.width > 0 && rect.height > 0) {
             const pngData = await convertSvgToPng(svg);
             if (pngData) {
                 const img = document.createElement('img');
                 img.src = pngData;
                 img.width = rect.width; // Set logical width
                 // img.height = rect.height; 
                 img.style.maxWidth = '100%';
                 
                 // Replace in clone
                 cloneSvgs[i].parentNode?.replaceChild(img, cloneSvgs[i]);
             }
          }
      });
      await Promise.all(promises);
  }

  // 3. Remove UI controls that shouldn't be in the doc (Buttons, etc)
  const buttons = element.querySelectorAll('button');
  buttons.forEach(b => b.remove());

  // 4. Clean up styles for Word (White Paper Look)
  // Since we are exporting raw HTML, Tailwind classes won't exist in Word.
  // We rely on the inline CSS in the HTML template below.
  
  const htmlContent = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
       <meta charset="utf-8">
       <title>Export</title>
       <style>
          body { 
            font-family: 'Calibri', 'Segoe UI', sans-serif; 
            color: #1a1a1a; 
            background-color: #ffffff; 
            line-height: 1.6;
            font-size: 11pt;
          }
          
          h1 { font-size: 24pt; color: #1e40af; border-bottom: 2px solid #1e40af; padding-bottom: 6px; margin-top: 30px; margin-bottom: 15px; }
          h2 { font-size: 18pt; color: #1e3a8a; margin-top: 25px; margin-bottom: 10px; font-weight: bold; }
          h3 { font-size: 14pt; color: #0f766e; margin-top: 20px; margin-bottom: 10px; font-weight: bold; }
          
          p { margin-bottom: 12px; text-align: justify; }
          ul, ol { margin-bottom: 15px; padding-left: 30px; }
          li { margin-bottom: 6px; }
          
          /* Code blocks */
          pre, code { 
            font-family: 'Consolas', monospace; 
            font-size: 10pt;
            background-color: #f1f5f9;
          }
          pre { padding: 12px; border: 1px solid #e2e8f0; border-radius: 4px; }
          
          /* Tables */
          table { 
            border-collapse: collapse; 
            width: 100%; 
            margin: 20px 0;
            border: 1px solid #cbd5e1;
          }
          th { 
            background-color: #f1f5f9; 
            color: #334155; 
            font-weight: bold; 
            padding: 10px; 
            border: 1px solid #cbd5e1; 
            text-align: left;
          }
          td { 
            padding: 10px; 
            border: 1px solid #cbd5e1; 
            vertical-align: top;
          }
          tr:nth-child(even) { background-color: #f8fafc; }
          
          /* Links */
          a { color: #2563eb; text-decoration: underline; }
          
          /* Images */
          img { max-width: 100%; height: auto; }
       </style>
    </head>
    <body>
       <div style="padding: 20px;">
         ${element.innerHTML}
       </div>
    </body>
    </html>
  `;

  const blob = new Blob(['\ufeff', htmlContent], {
    type: 'application/msword'
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileName}_${new Date().toISOString().split('T')[0]}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Exports structured JSON data to Excel.
 */
export const exportStructuredToExcel = (data: any, fileName: string) => {
  try {
    const wb = XLSX.utils.book_new();

    const summaryData = [
      ["Section", "Content"],
      ["Summary", data.summary],
      ["Conclusion", data.conclusion]
    ];
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
    wsSummary['!cols'] = [{ wch: 20 }, { wch: 100 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, "Overview");

    if (data.radar_data) {
      const wsScores = XLSX.utils.json_to_sheet(data.radar_data);
      XLSX.utils.book_append_sheet(wb, wsScores, "Scores");
    }

    if (data.swot) {
       // ... existing swot logic ...
    }

    XLSX.writeFile(wb, `${fileName}_${new Date().toISOString().split('T')[0]}.xlsx`);
  } catch (err) {
    console.error("Structured Excel generation failed", err);
  }
};

/**
 * Exports user stories array to Excel.
 */
export const exportUserStoriesToExcel = (stories: any[], fileName: string) => {
  try {
    const wb = XLSX.utils.book_new();

    const headers = ["ID", "Module", "User Story", "Acceptance Criteria", "Priority", "Points", "Notes"];
    const rows = stories.map(story => [
      story.id || '',
      story.module || '',
      story.story || '',
      story.acceptanceCriteria || '',
      story.priority || '',
      story.storyPoints || '',
      story.notes || ''
    ]);

    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = [
      { wch: 10 }, { wch: 15 }, { wch: 50 }, { wch: 50 }, { wch: 10 }, { wch: 8 }, { wch: 30 }
    ];

    XLSX.utils.book_append_sheet(wb, ws, "User Stories");
    XLSX.writeFile(wb, `${fileName}_${new Date().toISOString().split('T')[0]}.xlsx`);
  } catch (err) {
    console.error("User Stories Excel generation failed", err);
  }
};