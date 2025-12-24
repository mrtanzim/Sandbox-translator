export interface WordAnalysis {
  source_word: string;
  target_word: string;
  alternative_meanings: string[]; // Synonyms in target language
  antonyms: string[]; // Antonyms in target language
  part_of_speech: string;
}

export interface PronunciationExtended {
  ipa: string;
  phonetic_spelling: string; // e.g., "as-sa-la-mu-a-lai-kum"
  syllables: string[]; // ["as", "sa", "la", "mu"...]
  stress_indices: number[]; // Index of stressed syllables in the array
  audio_url?: string;
  tips?: string;
  gender_availability?: 'male' | 'female' | 'both';
}

export interface TranslationResult {
  detected_language: string;
  detected_language_name: string;
  target_language: string;
  target_language_name: string;
  confidence: string;
  tone_detected: string;
  text_type: string;
  translations: {
    primary: string;
    alternatives: string[];
    formal_version?: string;
    casual_version?: string;
  };
  // Detailed breakdown replacing the old synonyms/antonyms lists
  word_analysis: WordAnalysis[];
  
  improvements: Array<{
    suggestion: string;
    reason: string;
    better_than_original: string;
  }>;
  grammar_check: {
    has_errors: boolean;
    total_errors?: number;
    corrected_text?: string;
    readability_score?: number;
    errors: Array<{
      type: string;
      severity: 'critical' | 'warning' | 'suggestion';
      original: string;
      corrected: string;
      explanation: string;
      rule_name?: string;
      example_correct?: string;
      example_incorrect?: string;
    }>;
  };
  definitions: Array<{
    word: string;
    part_of_speech: string;
    meanings: string[];
    etymology?: string;
  }>;
  
  // Enhanced Pronunciation Data
  pronunciation: {
    ipa: string;
    phonetic: string;
    audio_guide?: string;
    extended?: PronunciationExtended; // New extended data
  };

  example_sentences: string[];
  cultural_notes: string;
  related_words: string[];
  difficulty_level?: string;
  usage_frequency?: string;
  
  // Legacy fields kept optional for backward compatibility
  synonyms?: Array<{ word: string; usage: string; context: string }>;
  antonyms?: Array<{ word: string; usage: string; context?: string }>;
}

export interface HistoryItem {
  id: string;
  sourceText: string;
  targetText: string;
  sourceLang: string;
  targetLang: string;
  timestamp: number;
  result: TranslationResult;
}

export type ViewMode = 'home' | 'settings' | 'history' | 'favorites' | 'about' | 'profile' | 'learning' | 'downloads' | 'pronunciation' | 'practice';

export interface AppSettings {
  darkMode: boolean;
  autoDetect: boolean;
  showPronunciation: boolean;
  glassmorphismLevel: 'low' | 'medium' | 'high';
  defaultSourceLang: string;
  defaultTargetLang: string;
  translationSpeed: 'Fast' | 'Balanced' | 'Accurate';
  fontSize: 'Small' | 'Medium' | 'Large';
  animations: boolean;
  aiMode: boolean;
  smartSuggestions: boolean;
  grammarCheck: boolean;
  showSynonyms: boolean;
  showAntonyms: boolean;
  showExamples: boolean;
}

export interface OfflinePack {
  langCode: string;
  version: string;
  dictionary: Record<string, string>; 
  phrases: Record<string, string>;
  size: string;
}

export interface DownloadStatus {
  [langCode: string]: {
    progress: number;
    isDownloading: boolean;
  };
}

export interface PracticeItem {
  id: string;
  word: string;
  phonetic: string;
  translation: string;
  langCode: string;
  masteryScore: number; // 0-100
  lastPracticed: number;
}