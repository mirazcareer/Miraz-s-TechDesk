
export enum ToolType {
  BA_REQUIREMENTS = 'BA_REQUIREMENTS',
  PM_STATUS = 'PM_STATUS',
  PM_PROJECT_BREAKDOWN = 'PM_PROJECT_BREAKDOWN',
  PM_GANTT = 'PM_GANTT',
  PM_RAID = 'PM_RAID',
  PM_RETRO = 'PM_RETRO',
  PM_RACI = 'PM_RACI',
  PM_CR = 'PM_CR',
  PM_CHARTER = 'PM_CHARTER',
  PM_SCRUM = 'PM_SCRUM',
  PM_COST = 'PM_COST',
  COMMS_TRANSLATOR = 'COMMS_TRANSLATOR',
  MEETING_MINUTES = 'MEETING_MINUTES',
  PROPOSAL_REVIEW = 'PROPOSAL_REVIEW'
}

export interface GeneratedContent {
  text: string;
  charts?: {
    label: string;
    value: number;
  }[];
}

export interface HistoryItem {
  id: string;
  type: ToolType;
  query: string;
  response: string;
  timestamp: number;
}

export interface MeetingMinutesStructure {
  title: string;
  date: string;
  attendees: string[];
  summary: string;
  key_topics: { topic: string; details: string }[];
  decisions: string[];
  action_items: { task: string; owner: string; due_date: string }[];
  sentiment: 'Positive' | 'Neutral' | 'Tense' | 'Constructive';
  email_subject: string;
  email_body: string;
}

export interface LanguageOption {
  name: string;
  code: string; // BCP 47 language tag for SpeechRecognition
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { name: 'English', code: 'en-US' },
  { name: 'Bangla', code: 'bn-BD' },
  { name: 'Spanish', code: 'es-ES' },
  { name: 'French', code: 'fr-FR' },
  { name: 'German', code: 'de-DE' },
  { name: 'Hindi', code: 'hi-IN' },
  { name: 'Arabic', code: 'ar-SA' },
  { name: 'Chinese', code: 'zh-CN' },
  { name: 'Japanese', code: 'ja-JP' },
  { name: 'Portuguese', code: 'pt-BR' },
];
