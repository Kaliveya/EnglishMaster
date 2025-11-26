
import React, { useState, useEffect, useMemo } from 'react';
import { AppMode, Category, PracticeRecord, VocabError, UserStats, Question } from './types';
import { PracticeSession } from './components/PracticeSession';
import { Notebook } from './components/Notebook';
import { SettingsModal } from './components/SettingsModal';
import { Button } from './components/ui/Button';
import { Globe, TrendingUp, Layers, Settings, Lock, ArrowRight, ExternalLink, ChevronRight, RotateCw } from 'lucide-react';
import { hasApiKey } from './services/gemini';

// Persist key constants
const STORAGE_KEYS = {
  ERRORS: 'linguaFlow_errors',
  PRACTICED: 'linguaFlow_practiced',
  VOCAB: 'linguaFlow_vocab',
  STATS: 'linguaFlow_stats',
  LAST_SESSION: 'linguaFlow_session' // For UI state persistence
};

interface SessionState {
  lastCategory: Category | null;
}

// Helper for lazy initialization
const loadFromStorage = <T,>(key: string, defaultValue: T): T => {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (error) {
    console.warn(`Error reading localStorage key "${key}":`, error);
    return defaultValue;
  }
};

const App: React.FC = () => {
  // --- Persistent State (Lazy Initialized) ---
  
  const [errorRecords, setErrorRecords] = useState<PracticeRecord[]>(() => 
    loadFromStorage(STORAGE_KEYS.ERRORS, [])
  );

  // New: Practiced Sentences
  const [practicedRecords, setPracticedRecords] = useState<PracticeRecord[]>(() => 
    loadFromStorage(STORAGE_KEYS.PRACTICED, [])
  );

  const [vocabList, setVocabList] = useState<VocabError[]>(() => 
    loadFromStorage(STORAGE_KEYS.VOCAB, [])
  );

  const [stats, setStats] = useState<UserStats>(() => 
    loadFromStorage(STORAGE_KEYS.STATS, {
      totalPracticed: 0,
      averageScore: 0,
      currentDifficulty: 1
    })
  );

  const [mode, setMode] = useState<AppMode>(AppMode.HOME);
  
  // Navigation State
  const [initialNotebookTab, setInitialNotebookTab] = useState<'errors' | 'vocab' | 'practiced'>('errors');
  
  // Initialize difficulty from stats, fallback to 1
  const [difficulty, setDifficulty] = useState<number>(() => {
    const savedStats = loadFromStorage<UserStats | null>(STORAGE_KEYS.STATS, null);
    return savedStats?.currentDifficulty || 1;
  });

  const [selectedCategory, setSelectedCategory] = useState<Category>(() => {
    const session = loadFromStorage<SessionState | null>(STORAGE_KEYS.LAST_SESSION, null);
    return session?.lastCategory || Category.TRAVEL;
  });

  const [reviewQueue, setReviewQueue] = useState<Question[] | null>(null); // For batch review
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  
  // New State: API Check
  const [isApiKeyConfigured, setIsApiKeyConfigured] = useState(false);

  // Check API Key on Mount
  useEffect(() => {
    setIsApiKeyConfigured(hasApiKey());
  }, []);

  const refreshKeyStatus = () => {
    setIsApiKeyConfigured(hasApiKey());
  };

  // --- Persistence Effects (Write Only) ---

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ERRORS, JSON.stringify(errorRecords));
  }, [errorRecords]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PRACTICED, JSON.stringify(practicedRecords));
  }, [practicedRecords]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.VOCAB, JSON.stringify(vocabList));
  }, [vocabList]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify(stats));
  }, [stats]);

  useEffect(() => {
    const session: SessionState = { lastCategory: selectedCategory };
    localStorage.setItem(STORAGE_KEYS.LAST_SESSION, JSON.stringify(session));
  }, [selectedCategory]);

  // --- Computed History for De-duplication ---
  // Create a Set of all Chinese sentences we already have to prevent duplicates
  const historySet = useMemo(() => {
    const set = new Set<string>();
    errorRecords.forEach(r => set.add(r.question.chinese));
    practicedRecords.forEach(r => set.add(r.question.chinese));
    return set;
  }, [errorRecords, practicedRecords]);

  // --- Data Management Logic ---

  const handleResetData = () => {
    // Clear state
    setErrorRecords([]);
    setPracticedRecords([]);
    setVocabList([]);
    setStats({
      totalPracticed: 0,
      averageScore: 0,
      currentDifficulty: 1
    });
    setDifficulty(1);
    
    // Clear storage (but keep API Key)
    localStorage.removeItem(STORAGE_KEYS.ERRORS);
    localStorage.removeItem(STORAGE_KEYS.PRACTICED);
    localStorage.removeItem(STORAGE_KEYS.VOCAB);
    localStorage.removeItem(STORAGE_KEYS.STATS);
    localStorage.removeItem(STORAGE_KEYS.LAST_SESSION);
    
    alert('所有学习进度已重置。');
  };

  const downloadFile = (data: any, filename: string) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportErrors = () => {
    const date = new Date().toISOString().split('T')[0];
    downloadFile(errorRecords, `linguaflow_errors_${date}.txt`);
  };

  const handleExportVocab = () => {
    const date = new Date().toISOString().split('T')[0];
    downloadFile(vocabList, `linguaflow_vocab_${date}.txt`);
  };

  const readFileData = (file: File): Promise<any> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const json = JSON.parse(e.target?.result as string);
          resolve(json);
        } catch (error) {
          reject(new Error('文件格式错误，请确保上传的是导出的 TXT 或 JSON 文件。'));
        }
      };
      reader.readAsText(file);
    });
  };

  const handleImportErrors = async (file: File) => {
    try {
      const data = await readFileData(file);
      if (Array.isArray(data)) {
        // Simple deduplication based on ID
        setErrorRecords(prev => {
          const existingIds = new Set(prev.map(r => r.id));
          const newRecords = (data as PracticeRecord[]).filter(r => !existingIds.has(r.id));
          return [...prev, ...newRecords];
        });
        alert(`成功导入 ${data.length} 条错题记录（已自动过滤重复项）。`);
      } else {
        alert('文件内容格式不正确。');
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleImportVocab = async (file: File) => {
    try {
      const data = await readFileData(file);
      if (Array.isArray(data)) {
        // Deduplication based on correctWord
        setVocabList(prev => {
          const existingWords = new Set(prev.map(v => v.correctWord.toLowerCase()));
          const newVocabs = (data as VocabError[]).filter(v => !existingWords.has(v.correctWord.toLowerCase()));
          return [...prev, ...newVocabs];
        });
        alert(`成功导入 ${data.length} 个生词（已自动过滤重复项）。`);
      } else {
        alert('文件内容格式不正确。');
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDeleteError = (id: string) => {
    setErrorRecords(prev => prev.filter(item => item.id !== id));
  };

  const handleDeletePracticed = (id: string) => {
    setPracticedRecords(prev => prev.filter(item => item.id !== id));
  };

  const handleDeleteVocab = (correctWord: string) => {
    setVocabList(prev => prev.filter(item => item.correctWord !== correctWord));
  };

  // --- Practice Logic ---

  const handleRecordPractice = (record: PracticeRecord) => {
    // Update stats
    const newTotal = stats.totalPracticed + 1;
    // Simple moving average calculation approximation
    const oldAvg = stats.averageScore;
    const oldTotal = stats.totalPracticed;
    const newAvg = Math.round(((oldAvg * oldTotal) + record.evaluation.score) / newTotal);
    
    setStats({
      totalPracticed: newTotal,
      averageScore: newAvg,
      currentDifficulty: difficulty // Always save current level
    });

    const isSuccess = record.evaluation.score >= 80;

    // --- Practiced & Error Logic ---
    if (reviewQueue) {
      // Review Mode:
      // If passed (>=80), remove from Errors and add to Practiced
      if (isSuccess) {
        setErrorRecords(prev => prev.filter(r => r.question.id !== record.question.id));
        setPracticedRecords(prev => {
           // Prevent duplicates based on sentence text
           if (prev.some(r => r.question.chinese === record.question.chinese)) return prev;
           return [record, ...prev];
        });
      }
      // If failed (<80), leave it in Errors (no change needed)
    } 
    else {
      // Standard Mode:
      if (isSuccess) {
        // Direct to Practiced
        setPracticedRecords(prev => {
           if (prev.some(r => r.question.chinese === record.question.chinese)) return prev;
           return [record, ...prev];
        });
      } else {
        // Add to Errors
        setErrorRecords(prev => {
          // Avoid duplicates based on ID or Text (use text to be safe against re-generations)
          if (prev.some(r => r.question.chinese === record.question.chinese)) return prev;
          return [record, ...prev]; // Add to top
        });
      }
    }

    // --- Vocab Book Logic ---
    if (record.evaluation.vocabErrors && record.evaluation.vocabErrors.length > 0) {
      setVocabList(prev => {
        const newVocabs = record.evaluation.vocabErrors.filter(
          newV => !prev.some(p => p.correctWord === newV.correctWord)
        );
        return [...prev, ...newVocabs];
      });
    }
  };

  const startPractice = (category: Category) => {
    setSelectedCategory(category);
    setReviewQueue(null); // Ensure regular mode
    setMode(AppMode.PRACTICE);
  };

  const startBatchReview = () => {
    if (errorRecords.length === 0) return;
    const questionsToReview = errorRecords.map(r => r.question);
    setReviewQueue(questionsToReview);
    // Use the category of the first question for display purposes
    setSelectedCategory(questionsToReview[0].category);
    setMode(AppMode.PRACTICE);
  };

  const openNotebook = (tab: 'errors' | 'vocab' | 'practiced') => {
    setInitialNotebookTab(tab);
    setMode(AppMode.REVIEW);
  };

  return (
    <div className="min-h-screen bg-gray-100 text-gray-800 font-sans">
      <SettingsModal 
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onKeyUpdate={refreshKeyStatus}
        onResetData={handleResetData}
      />

      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center cursor-pointer" onClick={() => setMode(AppMode.HOME)}>
            <div className="bg-indigo-600 p-2 rounded-lg mr-3">
              <Globe className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-gray-900 hidden sm:block">LinguaFlow 英语大师</h1>
            <h1 className="text-xl font-bold tracking-tight text-gray-900 sm:hidden">LinguaFlow</h1>
          </div>
          
          <div className="flex items-center space-x-2 md:space-x-4">
            {mode === AppMode.HOME && isApiKeyConfigured && (
              <div className="hidden md:flex items-center text-sm text-gray-500 bg-gray-50 px-3 py-1 rounded-full border border-gray-200">
                <TrendingUp className="w-4 h-4 mr-2 text-green-500" />
                平均分: {stats.averageScore}
              </div>
            )}
            
            <button 
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
              title="设置"
            >
              <Settings className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Onboarding / Lock Screen if no API Key */}
        {!isApiKeyConfigured && (
           <div className="animate-fade-in-up flex flex-col items-center justify-center min-h-[60vh] text-center">
             <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md border border-gray-100">
               <div className="bg-indigo-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
                 <Lock className="w-8 h-8 text-indigo-600" />
               </div>
               <h2 className="text-2xl font-bold text-gray-900 mb-2">欢迎来到 LinguaFlow</h2>
               <p className="text-gray-500 mb-6">
                 本系统支持 Google Gemini 和 DeepSeek AI。<br/>
                 在使用之前，您需要配置 API Key。<br/>
                 <span className="text-xs text-gray-400 block mt-2">(您的密钥仅存储在本地浏览器中)</span>
               </p>
               
               <div className="space-y-4">
                 <Button onClick={() => setIsSettingsOpen(true)} className="w-full py-3 text-lg">
                   立即配置 Key <ArrowRight className="ml-2 w-5 h-5" />
                 </Button>
               </div>
             </div>
           </div>
        )}

        {/* Normal App Flow */}
        {isApiKeyConfigured && (
          <>
            {mode === AppMode.HOME && (
              <div className="animate-fade-in">
                <div className="text-center mb-12">
                  <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-4">掌握地道英语表达</h2>
                  <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                    AI 助教已准备就绪。<br/>
                    <span className="text-indigo-600 font-semibold">当前等级: Level {difficulty}</span> — 系统将根据您的历史表现自动调整题目。
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {/* Special Review Card - Only show if there are errors */}
                  {errorRecords.length > 0 && (
                    <div 
                      onClick={startBatchReview}
                      className="bg-amber-50 p-6 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer border border-amber-200 hover:border-amber-400 group relative overflow-hidden"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="h-12 w-12 bg-amber-100 rounded-lg flex items-center justify-center group-hover:bg-amber-500 transition-colors">
                          <RotateCw className="w-6 h-6 text-amber-600 group-hover:text-white" />
                        </div>
                        <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2 py-1 rounded">
                          {errorRecords.length} 题待练
                        </span>
                      </div>
                      <h3 className="text-xl font-bold text-gray-900 mb-2">错题智能复习</h3>
                      <p className="text-sm text-gray-600">
                        针对历史错题进行强化记忆，消灭知识盲区。
                      </p>
                    </div>
                  )}

                  {Object.values(Category).map((cat) => (
                    <div 
                      key={cat}
                      onClick={() => startPractice(cat)}
                      className={`
                        bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer border group
                        ${selectedCategory === cat ? 'border-indigo-500 ring-1 ring-indigo-500 bg-indigo-50/10' : 'border-gray-100 hover:border-indigo-300'}
                      `}
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="h-12 w-12 bg-indigo-50 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 transition-colors">
                          <Layers className="w-6 h-6 text-indigo-600 group-hover:text-white" />
                        </div>
                        {selectedCategory === cat && (
                          <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded">上次练习</span>
                        )}
                      </div>
                      <h3 className="text-xl font-bold text-gray-900 mb-2">{cat}</h3>
                      <p className="text-sm text-gray-500">练习与{cat}相关的英文句子构造。</p>
                    </div>
                  ))}
                </div>
                
                {/* Stats Card - Now Clickable & Interactive */}
                <div className="mt-12 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
                  <div className="p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-8">
                    <div className="text-center md:text-left">
                      <h3 className="text-lg font-bold text-gray-900 flex items-center justify-center md:justify-start">
                         你的学习进度
                      </h3>
                      <p className="text-gray-500 mt-1">点击右侧数据查看详情。</p>
                    </div>
                    
                    <div className="flex flex-wrap justify-center gap-8 sm:gap-12 w-full md:w-auto">
                      {/* Stat Item: Practiced -> Practiced Tab */}
                      <div 
                        onClick={() => openNotebook('practiced')}
                        className="text-center cursor-pointer group p-2 rounded-lg hover:bg-green-50 transition-colors"
                        title="查看已练句子"
                      >
                        <span className="block text-3xl font-bold text-green-600 group-hover:scale-110 transition-transform">
                          {practicedRecords.length}
                        </span>
                        <div className="flex items-center justify-center text-xs uppercase tracking-wide text-gray-400 group-hover:text-green-600">
                          已练句子 <ChevronRight className="w-3 h-3 ml-1 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>

                       {/* Stat Item: Total Practiced (Vocab) -> Vocab Tab */}
                       <div 
                        onClick={() => openNotebook('vocab')}
                        className="text-center cursor-pointer group p-2 rounded-lg hover:bg-indigo-50 transition-colors"
                        title="查看生词本"
                      >
                        <span className="block text-3xl font-bold text-indigo-600 group-hover:scale-110 transition-transform">
                          {vocabList.length}
                        </span>
                        <div className="flex items-center justify-center text-xs uppercase tracking-wide text-gray-400 group-hover:text-indigo-600">
                          生词本 <ChevronRight className="w-3 h-3 ml-1 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>

                      {/* Stat Item: Errors -> Error Tab */}
                      <div 
                        onClick={() => openNotebook('errors')}
                        className="text-center cursor-pointer group p-2 rounded-lg hover:bg-red-50 transition-colors"
                        title="查看待复习错题"
                      >
                        <span className="block text-3xl font-bold text-red-500 group-hover:scale-110 transition-transform">
                          {errorRecords.length}
                        </span>
                         <div className="flex items-center justify-center text-xs uppercase tracking-wide text-gray-400 group-hover:text-red-500">
                          待复习 <ChevronRight className="w-3 h-3 ml-1 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>
                    </div>

                    {/* Action Area: Navigation Button Only */}
                    <div className="border-t md:border-t-0 md:border-l border-gray-100 pt-6 md:pt-0 md:pl-8 flex flex-col items-center justify-center w-full md:w-auto min-w-[140px]">
                      <Button 
                        variant="outline"
                        onClick={() => openNotebook('errors')} 
                        className="w-full md:w-auto"
                      >
                        进入复习本 <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mode === AppMode.PRACTICE && (
              <PracticeSession 
                category={selectedCategory}
                difficulty={difficulty}
                onDifficultyChange={setDifficulty}
                onRecord={handleRecordPractice}
                onExit={() => setMode(AppMode.HOME)}
                reviewQueue={reviewQueue} // Pass the review queue if it exists
                historySet={historySet}   // Pass history for de-duplication
              />
            )}

            {mode === AppMode.REVIEW && (
              <Notebook 
                initialTab={initialNotebookTab}
                errorRecords={errorRecords}
                practicedRecords={practicedRecords}
                vocabList={vocabList}
                onStartReview={startBatchReview}
                onClearVocab={() => setVocabList([])}
                onExit={() => setMode(AppMode.HOME)}
                onExportErrors={handleExportErrors}
                onExportVocab={handleExportVocab}
                onImportErrors={handleImportErrors}
                onImportVocab={handleImportVocab}
                onDeleteError={handleDeleteError}
                onDeletePracticed={handleDeletePracticed}
                onDeleteVocab={handleDeleteVocab}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default App;
