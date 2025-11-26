
import { GoogleGenAI, Type, Schema } from "@google/genai";
import { Category, Question, EvaluationResult, AIProvider } from "../types";

const GEMINI_MODEL_NAME = "gemini-2.5-flash";
const DEEPSEEK_MODEL_NAME = "deepseek-chat";

// --- Configuration Helper ---

export const getAIConfig = () => {
  if (typeof window === 'undefined') return { provider: AIProvider.GEMINI, apiKey: '' };
  
  const provider = (localStorage.getItem('linguaFlow_provider') as AIProvider) || AIProvider.GEMINI;
  
  // Unified Key Strategy: Always look for 'linguaFlow_apiKey' first.
  let apiKey = localStorage.getItem('linguaFlow_apiKey') || '';

  // Fallback: If no local key and using Gemini, try env var.
  if (!apiKey && provider === AIProvider.GEMINI) {
    apiKey = process.env.API_KEY || '';
  }

  return { provider, apiKey };
};

export const hasApiKey = (): boolean => {
  const { apiKey } = getAIConfig();
  return !!apiKey;
};

// --- Gemini Client ---

const getGeminiClient = (apiKey: string) => {
  return new GoogleGenAI({ apiKey });
};

// --- DeepSeek Client (REST) ---

async function callDeepSeekAPI(messages: any[], apiKey: string): Promise<any> {
  try {
    const response = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL_NAME,
        messages: messages,
        response_format: { type: "json_object" },
        temperature: 1.2, // Increased temperature for higher variety
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`DeepSeek API Error: ${response.status} ${errorData.error?.message || response.statusText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    // Handle Markdown code blocks if present
    const cleanContent = content.replace(/```json\n?|\n?```/g, "").trim();
    return JSON.parse(cleanContent);
  } catch (error) {
    console.error("DeepSeek Call Error:", error);
    throw error;
  }
}

// --- Schemas & Prompts ---

const QuestionSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    chinese: { type: Type.STRING, description: "The Chinese sentence for the user to translate." },
    difficulty: { type: Type.INTEGER, description: "The difficulty level (1-5)." },
    context: { type: Type.STRING, description: "Brief context hint in Chinese (e.g., '在酒店', '会见客户')." },
  },
  required: ["chinese", "difficulty", "context"],
};

const EvaluationSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    score: { type: Type.INTEGER, description: "Score from 0 to 100." },
    feedback: {
      type: Type.OBJECT,
      properties: {
        grammar: { type: Type.STRING, description: "Feedback on grammar in Chinese." },
        spelling: { type: Type.STRING, description: "Feedback on spelling in Chinese." },
        naturalness: { type: Type.STRING, description: "Feedback on naturalness in Chinese." },
        meaning: { type: Type.STRING, description: "Feedback on meaning accuracy in Chinese." },
      },
      required: ["grammar", "spelling", "naturalness", "meaning"],
    },
    suggestedAnswer: { type: Type.STRING, description: "The ideal native-like English translation." },
    improvements: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "List of 2-3 specific suggestions for improvement in Chinese."
    },
    vocabErrors: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          wrongWord: { type: Type.STRING, description: "The incorrect word used (or '缺失' if omitted)." },
          correctWord: { type: Type.STRING, description: "The correct target word." },
          reason: { type: Type.STRING, description: "Why it is wrong (explain in Chinese)." },
        },
        required: ["wrongWord", "correctWord", "reason"]
      },
      description: "List of STRICT vocabulary errors (wrong content words or missing key words). NO grammar errors."
    }
  },
  required: ["score", "feedback", "suggestedAnswer", "improvements", "vocabErrors"],
};

// --- Helper for Randomness ---

const getRandomStyle = () => {
  const styles = [
    "Standard Statement", 
    "Question (Who/What/Where/How)", 
    "Negative Sentence", 
    "Polite Request / Command", 
    "Conditional (If...)", 
    "Past Experience",
    "Future Plan"
  ];
  return styles[Math.floor(Math.random() * styles.length)];
};

// --- API Functions ---

export const generateQuestion = async (
  category: Category,
  currentDifficulty: number
): Promise<Question> => {
  const { provider, apiKey } = getAIConfig();
  const randomStyle = getRandomStyle();
  
  const promptText = `
    Generate a Chinese sentence for an English translation exercise.
    Category: "${category}".
    Target Difficulty: Level ${currentDifficulty} (Scale 1-5).
    Sentence Style: ${randomStyle}.
    
    CRITICAL INSTRUCTIONS FOR VARIETY:
    1. **Avoid Overused Names**: Do NOT frequently use "Beijing", "Shanghai", "Tom", "John", "Li Hua". Instead, use Pronouns (I, You, We, He, They) or Generic Roles (The manager, My neighbor, The driver, A tourist).
    2. **Avoid Repetition**: Do NOT generate cliche sentences like "How are you?" or "I go to school". Make it practical and specific.
    3. **Difficulty Definitions**:
       - Level 1: Simple SVO (Subject-Verb-Object). Present tense. Short.
       - Level 2: Basic conjunctions (and, but), simple past/future tense.
       - Level 3: Clauses (because, when, if), perfect tenses, slightly longer.
       - Level 4: Complex grammar, passive voice, formal expressions, business idioms.
       - Level 5: Abstract topics, nuanced expressions, advanced vocabulary, long complex sentences.
    
    IMPORTANT: Provide the 'context' field strictly in CHINESE.
    Output strictly in JSON.
  `;

  if (provider === AIProvider.DEEPSEEK) {
    const messages = [
      { 
        role: "system", 
        content: `You are an expert English teacher. Output strictly in JSON format.
        Schema:
        {
          "chinese": "string",
          "difficulty": number,
          "context": "string (in Chinese)"
        }`
      },
      { role: "user", content: promptText }
    ];
    
    const data = await callDeepSeekAPI(messages, apiKey);
    return {
      id: crypto.randomUUID(),
      chinese: data.chinese,
      category: category,
      difficulty: data.difficulty || currentDifficulty,
      context: data.context
    };
  } else {
    // Gemini
    const ai = getGeminiClient(apiKey);
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: promptText,
      config: {
        responseMimeType: "application/json",
        responseSchema: QuestionSchema,
        temperature: 0.95, // High temperature for maximum variety
      },
    });

    const data = JSON.parse(response.text || "{}");
    return {
      id: crypto.randomUUID(),
      chinese: data.chinese,
      category: category,
      difficulty: data.difficulty || currentDifficulty,
      context: data.context
    };
  }
};

export const evaluateSubmission = async (
  question: Question,
  userAnswer: string
): Promise<EvaluationResult> => {
  const { provider, apiKey } = getAIConfig();

  const systemInstructionText = `
    Act as an expert English teacher for Chinese students. Evaluate the student's translation.
    
    Grading Criteria (0-100):
    - 90-100: Native-like, accurate.
    - 80-89: Good, minor issues.
    - 60-79: Understandable errors.
    - <60: Hard to understand.
    
    IMPORTANT RULES:
    1. Ignore case sensitivity.
    2. IGNORE spelling errors for PROPER NOUNS (Place names like 'Beijing', People names, Landmarks). DO NOT deduct points for these and DO NOT report them in 'vocabErrors'.
    3. Provide ALL feedback/reasons in CHINESE.
    4. 'suggestedAnswer' in English.
    
    CRITICAL - 'vocabErrors' Logic:
    ❌ DO NOT Include Grammar Errors (pronouns, prepositions, tense) in vocabErrors.
    ❌ DO NOT Include Spelling Errors for PROPER NOUNS (e.g. names of cities, people).
    ✅ MUST Include: WRONG Word Choice (e.g. 'lock' vs 'look'), MISSING Content Words (Verbs, Nouns that are NOT proper nouns).
    
    Output JSON strictly.
  `;

  const userContent = `
    Source Chinese: "${question.chinese}"
    Context: ${question.context || 'General'}
    Student English: "${userAnswer}"
  `;

  if (provider === AIProvider.DEEPSEEK) {
     const messages = [
      { 
        role: "system", 
        content: `${systemInstructionText}
        
        Required JSON Schema:
        {
          "score": number,
          "feedback": { "grammar": "string", "spelling": "string", "naturalness": "string", "meaning": "string" },
          "suggestedAnswer": "string",
          "improvements": ["string"],
          "vocabErrors": [{ "wrongWord": "string", "correctWord": "string", "reason": "string" }]
        }`
      },
      { role: "user", content: userContent }
    ];

    const data = await callDeepSeekAPI(messages, apiKey);
    return data as EvaluationResult;

  } else {
    // Gemini
    const ai = getGeminiClient(apiKey);
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: userContent,
      config: {
        systemInstruction: systemInstructionText, // Gemini supports systemInstruction
        responseMimeType: "application/json",
        responseSchema: EvaluationSchema,
        temperature: 0.2,
      },
    });

    return JSON.parse(response.text || "{}") as EvaluationResult;
  }
};
