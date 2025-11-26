
export enum AppMode {
  HOME = 'HOME',
  PRACTICE = 'PRACTICE',
  REVIEW = 'REVIEW'
}

export enum Category {
  TRAVEL = '旅行',
  BUSINESS = '商务',
  DAILY_LIFE = '日常对话',
  ACADEMIC = '学术',
  SOCIAL = '社交互动'
}

export enum AIProvider {
  GEMINI = 'GEMINI',
  DEEPSEEK = 'DEEPSEEK'
}

export interface Question {
  id: string;
  chinese: string;
  category: Category;
  difficulty: number; // 1-5
  context?: string;
}

export interface VocabError {
  wrongWord: string;
  correctWord: string;
  reason: string;
}

export interface FeedbackDetail {
  grammar: string;
  spelling: string;
  naturalness: string;
  meaning: string;
}

export interface EvaluationResult {
  score: number;
  feedback: FeedbackDetail;
  suggestedAnswer: string;
  improvements: string[];
  vocabErrors: VocabError[];
}

export interface PracticeRecord {
  id: string;
  timestamp: number;
  question: Question;
  userAnswer: string;
  evaluation: EvaluationResult;
}

export interface UserStats {
  totalPracticed: number;
  averageScore: number;
  currentDifficulty: number;
}
