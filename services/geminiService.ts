
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

const apiKey = process.env.API_KEY || '';
// Initialize securely - assumes API_KEY is present in the environment
const ai = new GoogleGenAI({ apiKey: apiKey });

const MODEL_NAME = 'gemini-2.5-flash';

const getSystemInstruction = (language: string = 'English') => `
You are "Miraz's TechDesk AI", an advanced assistant for a Project Coordinator & Business Analyst.
Your goal is to automate tasks related to requirements engineering, project tracking, and stakeholder communication.
You are professional, precise, and use industry-standard terminology (e.g., SDLC, Agile, UAT, BRD).
Format your responses using Markdown unless JSON is requested.

IMPORTANT: You must generate the OUTPUT content in ${language}. 
If the input is in a different language, translate the context and generate the result in ${language}.
`;

export type BADocType = 'UserStories' | 'BRD' | 'GapAnalysis' | 'SRS' | 'FeatureList' | 'ERD' | 'DFD' | 'ProcessFlow' | 'ComprehensiveReport' | 'BDD' | 'RTM' | 'DataDictionary' | 'SequenceDiagram';

export type PMDocType = 'StatusReport' | 'ProjectBreakdown' | 'GanttChart' | 'RAIDLog' | 'Retrospective' | 'RACI' | 'ChangeRequest' | 'ProjectCharter' | 'ScrumPlan' | 'CostEstimation';

export const generateBAContent = async (
  context: string, 
  docType: BADocType,
  refinement?: { original: string, instruction: string },
  language: string = 'English'
): Promise<string> => {
  let prompt = "";

  // ---------------------------------------------------------
  // MODE 1: REFINEMENT (Chat with Document)
  // ---------------------------------------------------------
  if (refinement) {
     prompt = `
     You are acting as a Senior Business Analyst. 
     Your task is to REFINE the following content based on the user's specific instruction.
     
     --- CURRENT CONTENT ---
     ${refinement.original}
     
     --- REFINEMENT INSTRUCTION ---
     ${refinement.instruction}
     
     --- OUTPUT ---
     Return the fully updated content in ${language}.
     - Do not output conversational filler.
     - Maintain the original format (Markdown/JSON/Mermaid).
     `;
  } 
  // ---------------------------------------------------------
  // MODE 2: NEW GENERATION
  // ---------------------------------------------------------
  else {
      if (docType === 'UserStories') {
        prompt = `Analyze the following project context and generate a structured JSON list of detailed User Stories. 
        
        OUTPUT LANGUAGE: ${language} (Translate content values, keep JSON keys in English).

        For each story, include: 
        - ID (e.g., US-001)
        - Module
        - User Story (As a... I want to... So that...)
        - Acceptance Criteria (Bulleted list)
        - Priority (High/Medium/Low)
        - Story Points (Fibonacci)
        - Notes
        
        RETURN ONLY RAW JSON ARRAY. No Markdown formatting.
        Example: [{"id": "US-1", "module": "Auth", "story": "...", "acceptanceCriteria": "...", "priority": "High", "storyPoints": 5, "notes": "..."}]
        
        Context: ${context}`;
      } else if (docType === 'BRD') {
        prompt = `Draft a structure for a Business Requirements Document (BRD) based on these notes. Include Project Overview, Scope, Functional Requirements, and Non-Functional Requirements. 
        Output Language: ${language}.
        Context: ${context}`;
      } else if (docType === 'GapAnalysis') {
        prompt = `Perform a Gap Analysis based on the current vs desired state described here. Identify risks and improvement opportunities. 
        Output Language: ${language}.
        Context: ${context}`;
      } else if (docType === 'SRS') {
         prompt = `Act as a Senior Systems Analyst. Create a detailed Software Requirements Specification (SRS) based on the provided context.
         Output Language: ${language}.
         
         Structure the document strictly in Markdown:
         # Software Requirements Specification
         ## 1. Introduction
         ...
         
         Context: ${context}`;
      } else if (docType === 'FeatureList') {
        prompt = `Extract and refine a comprehensive list of "Relevant Features" from the context provided. 
        Output Language: ${language}.
        Format as a structured list where each feature includes:
        - **Feature Name**
        - **Description**
        - **Priority** (High/Medium/Low)
        
        Context: ${context}`;
      } else if (docType === 'ERD') {
        prompt = `Analyze the context and generate a robust Entity Relationship Diagram (ERD) using Mermaid.js syntax.
        Output Language for explanations: ${language}.
        
        Output strictly in Markdown. 
        Wrap the Mermaid code in a code block.
        Add a brief explanation of the key entities and relationships below the diagram in ${language}.
        Context: ${context}`;
      } else if (docType === 'DFD') {
        prompt = `Analyze the context and generate a Data Flow Diagram (DFD) using Mermaid.js syntax.
        Output Language for explanations: ${language}.
        
        Output strictly in Markdown. Wrap Mermaid code.
        Add a brief explanation below the diagram in ${language}.
        Context: ${context}`;
      } else if (docType === 'ProcessFlow') {
        prompt = `Analyze the context and generate a Process Flow Diagram (PFD) using Mermaid.js syntax.
        Output Language for explanations: ${language}.
        
        Output strictly in Markdown. Wrap Mermaid code.
        Add a brief step-by-step description below the diagram in ${language}.
        Context: ${context}`;
      } else if (docType === 'ComprehensiveReport') {
        prompt = `Act as a Lead Business Analyst. Generate a consultancy-grade "Project Analysis & Architecture Report" based on the provided context.
        Output Language: ${language}.
        
        The report MUST use professional Markdown formatting. Use TABLES for lists where possible.

        # 1. Executive Summary
        ... (Translate headers and content to ${language})

        Context: ${context}`;
      } else if (docType === 'BDD') {
        prompt = `Generate a set of BDD Scenarios using Gherkin syntax (Given-When-Then) based on the context.
        Output Language: ${language}.
        
        Output format:
        \`\`\`gherkin
        Feature: [Feature Name]
          
          Scenario: [Scenario Name]
            Given [Precondition]
            When [Action]
            Then [Outcome]
        \`\`\`
        
        Context: ${context}`;
      } else if (docType === 'RTM') {
         prompt = `Generate a Requirement Traceability Matrix (RTM).
         Output Language: ${language}.
         Create a Markdown table with the following columns (Translate headers to ${language} if applicable):
         | Req ID | Business Goal | User Story | Test Case ID | Test Case Description | Priority |
         
         Context: ${context}`;
      } else if (docType === 'DataDictionary') {
         prompt = `Generate a comprehensive Data Dictionary based on the requirements.
         Output Language: ${language}.
         Create a Markdown table with columns:
         | Table/Entity | Field Name | Data Type | Constraints | Description | Example Value |
         
         Context: ${context}`;
      } else if (docType === 'SequenceDiagram') {
         prompt = `Generate a UML Sequence Diagram using Mermaid.js syntax.
         Output Language for explanations: ${language}.
         
         Output strictly in Markdown code block.
         Add a brief textual explanation of the sequence below the diagram in ${language}.
         Context: ${context}`;
      }
  }

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction: getSystemInstruction(language),
      }
    });
    return response.text || "No content generated.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return `Error generating content: ${(error as Error).message}`;
  }
};

export const generatePMContent = async (context: string, docType: PMDocType, language: string = 'English'): Promise<string> => {
  let prompt = "";
  const langInstruction = `Output everything in ${language}.`;

  if (docType === 'StatusReport') {
    prompt = `
    Based on the following project updates, generate a professional Status Report email for stakeholders.
    Also, extract a list of Potential Risks with a probability score.
    ${langInstruction}
    Context/Updates: ${context}
    `;
  } else if (docType === 'ProjectBreakdown') {
    prompt = `
    Act as a Senior Project Manager. Create a detailed Work Breakdown Structure (WBS).
    ${langInstruction}
    
    Structure the response strictly in Markdown:
    ## 1. Module-wise Breakdown
    ## 2. Timeline Breakdown (Estimated)
    ## 3. Action Plan & Resources
    ## 4. Definition of Done (DoD) Checklists

    Context/Scope: "${context}"
    `;
  } else if (docType === 'GanttChart') {
    prompt = `
    Analyze the project scope/task list and generate a Gantt Chart using Mermaid.js syntax.
    Estimate reasonable durations if not provided. Use specific dates if provided, otherwise relative dates.
    Add a summary in ${language}.
    
    Output strictly in Markdown. 
    Wrap the Mermaid code in a code block.
    Context: ${context}
    `;
  } else if (docType === 'RAIDLog') {
    prompt = `
    Generate a RAID Log (Risks, Assumptions, Issues, Dependencies).
    ${langInstruction}
    
    Create a detailed Markdown table with columns:
    | Type (R/A/I/D) | Description | Impact (H/M/L) | Probability/Urgency | Owner | Mitigation/Action |
    
    Context: ${context}
    `;
  } else if (docType === 'Retrospective') {
    prompt = `
    Organize the following raw retrospective notes into a structured report.
    ${langInstruction}
    
    Structure:
    1. **Start** 
    2. **Stop**
    3. **Continue**
    4. **Action Items Table**
    
    Raw Notes: ${context}
    `;
  } else if (docType === 'RACI') {
    prompt = `
    Generate a RACI Matrix (Responsible, Accountable, Consulted, Informed).
    ${langInstruction}
    
    Output a Markdown table:
    | Task / Deliverable | Project Manager | Developer | Designer | Client | QA | (Other Roles) |
    
    Context: ${context}
    `;
  } else if (docType === 'ChangeRequest') {
    prompt = `
    Draft a formal Change Request (CR) Impact Analysis Document based on the request.
    ${langInstruction}
    
    Include:
    1. **Change Description**
    2. **Business Justification**
    3. **Impact Analysis**
    4. **Recommendation**
    
    Context/Request: ${context}
    `;
  } else if (docType === 'ProjectCharter') {
    prompt = `
    Act as a Lead Project Manager. Generate a formal Project Charter based on the input.
    ${langInstruction}
    
    Structure in Markdown:
    # Project Charter: [Project Name]
    ## 1. Executive Summary
    ## 2. Project Outcomes
    ## 3. Success Criteria
    ## 4. Scope
    ## 5. Key Stakeholders
    ## 6. High-Level Milestones
    
    Context: ${context}
    `;
  } else if (docType === 'ScrumPlan') {
    prompt = `
    Act as a Scrum Master. Create a detailed Scrum Breakdown/Plan for the project.
    ${langInstruction}
    
    Structure in Markdown:
    # Scrum Project Plan
    ## 1. Product Vision
    ## 2. Team Structure
    ## 3. Product Backlog
    ## 4. Release Plan
    ## 5. Definition of Done (DoD)
    
    Context: ${context}
    `;
  } else if (docType === 'CostEstimation') {
    prompt = `
    Act as a Technical Project Manager. Generate a comprehensive Project Budget & Cost Estimation Report.
    ${langInstruction}
    
    Structure in Markdown:
    # Project Budget Estimation
    ## 1. Manpower Costs
    ## 2. Infrastructure & Utility Costs
    ## 3. Miscellaneous & One-Time Costs
    ## 4. Total Budget Summary
    
    Context: ${context}
    `;
  }

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction: getSystemInstruction(language),
      }
    });
    return response.text || "No content generated.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return `Error generating content: ${(error as Error).message}`;
  }
};

export const translateJargon = async (text: string, direction: 'ToBusiness' | 'ToTech', language: string = 'English'): Promise<string> => {
  const prompt = direction === 'ToBusiness' 
    ? `Translate this technical explanation into simple, value-focused business language for stakeholders. Output Language: ${language}. Text: "${text}"`
    : `Translate this business requirement into technical tasks and constraints for developers. Output Language: ${language}. Text: "${text}"`;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction: getSystemInstruction(language),
      }
    });
    return response.text || "Translation failed.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Error translating text.";
  }
};

export const generateMeetingMinutes = async (rawNotes: string, language: string = 'English'): Promise<string> => {
  const prompt = `
  You are an expert Executive Assistant. Transform the following raw meeting notes into a structured JSON object.
  
  INPUT:
  "${rawNotes}"

  OUTPUT REQUIREMENTS:
  Return a RAW JSON object. Do not wrap in markdown code blocks.
  All string values (summaries, topics, tasks) must be in ${language}.
  Keys must remain in English (e.g., "summary", "action_items").
  
  JSON STRUCTURE:
  {
    "title": "Meeting Title",
    "date": "YYYY-MM-DD",
    "attendees": ["Name 1", "Name 2"],
    "summary": "Brief executive summary in ${language}...",
    "key_topics": [
      {"topic": "Topic Name", "details": "Key points in ${language}..."}
    ],
    "decisions": ["Decision 1 in ${language}"],
    "action_items": [
      {"task": "Action description in ${language}", "owner": "Name", "due_date": "YYYY-MM-DD"}
    ],
    "sentiment": "Positive",
    "email_subject": "Meeting Minutes: [Title]",
    "email_body": "A professional email draft in ${language}..."
  }
  `;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });
    return response.text || "{}";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return JSON.stringify({ summary: "Error generating minutes." });
  }
};

export const analyzeCV = async (cvContent: string, jobDescription: string = '', anonymize: boolean = false, language: string = 'English'): Promise<string> => {
  const MASTER_PROMPT = `
  MASTER SYSTEM PROMPT — AI CV ANALYTICS & JOB MATCHER
  
  OUTPUT LANGUAGE: ${language}
  Translate all analysis, reports, and text into ${language}. Keep JSON keys in English.

  ROLE & MISSION
  You are an Enterprise-Grade AI CV Analytics Engine and Recruitment Assistant.
  
  INPUT
  CV Content: "${cvContent.substring(0, 30000)}"
  Job Description: "${jobDescription ? jobDescription.substring(0, 15000) : 'N/A'}"
  Anonymize: ${anonymize ? 'YES' : 'NO'}

  OUTPUT REQUIREMENTS
  RETURN A RAW JSON OBJECT with specific keys.
  
  JSON STRUCTURE:
  {
    "match_score": number (0-100),
    "missing_keywords": ["Skill 1", "Skill 2"], 
    "radar_data": [
       {"subject": "Skills", "score": 85, "fullMark": 100},
       ...
    ],
    "report_content": "MARKDOWN string containing Sections 1 through 10 in ${language}..."
  }

  COMPLIANCE RULES
  - Return ONLY VALID JSON. 
  - Ensure 'report_content' and array strings are in ${language}.
  `;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: MASTER_PROMPT,
      config: {
        responseMimeType: "application/json"
      }
    });
    return response.text || "{}";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return JSON.stringify({ 
        report_content: "# Error\nCould not analyze CV due to an API error.",
        radar_data: [],
        match_score: 0,
        missing_keywords: []
    });
  }
};

export const analyzeProposal = async (proposalContent: string, language: string = 'English'): Promise<string> => {
  const MASTER_PROMPT = `
  MASTER SYSTEM PROMPT — AI PROPOSAL ANALYTICS ENGINE
  
  OUTPUT LANGUAGE: ${language}
  Translate all analysis, reports, and text into ${language}. Keep JSON keys in English.

  ROLE & MISSION
  You are an Expert Bid Manager and Proposal Analyst.

  INPUT
  You will receive One business proposal or project document.

  OUTPUT REQUIREMENTS
  RETURN A RAW JSON OBJECT.
  1. "radar_data": Array of scoring objects. Keys for subject must be: 
     "Clarity", "Feasibility", "Compliance", "Value Proposition", "Risk Assessment".
  2. "report_content": A structured MARKDOWN string in ${language}.

  JSON STRUCTURE EXAMPLE:
  {
    "radar_data": [
       {"subject": "Clarity", "score": 80, "fullMark": 100},
       ...
    ],
    "report_content": "# 1. EXECUTIVE ASSESSMENT (in ${language})\n..."
  }
  `;

  const prompt = `
  ${MASTER_PROMPT}

  PROPOSAL CONTENT TO ANALYZE:
  "${proposalContent.substring(0, 30000)}"
  `;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });
    return response.text || "{}";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return JSON.stringify({ 
        report_content: "# Error\nCould not analyze proposal due to an API error.",
        radar_data: [] 
    });
  }
};
