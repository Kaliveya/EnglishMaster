import React, { useState, useEffect, useRef } from 'react';
import { Category, Question, EvaluationResult, PracticeRecord } from '../types';
import { generateQuestion, evaluateSubmission } from '../services/gemini';
import { Button } from './ui/Button';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { BookOpen, CheckCircle, AlertTriangle, Lightbulb, ArrowRight, RefreshCw, Send, Volume2, Trophy } from 'lucide-react';

interface PracticeSessionProps {
  category: Category;
  difficulty: number;
  onDifficultyChange: (newLevel: number) => void;
  onRecord: (record: PracticeRecord) => void;
  onExit: () => void;
  reviewQueue?: Question[] | null; // Optional queue for batch reviews
  historySet?: Set<string>; // Set of previously practiced/failed Chinese sentences for de-duplication
}

export const PracticeSession: React.FC<PracticeSessionProps> = ({ 
  category, 
  difficulty, 
  onDifficultyChange, 
  onRecord,
  onExit,
  reviewQueue,
  historySet
}) => {
  const [question, setQuestion] = useState<Question | null>(null);
  const [input, setInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [isLoadingQuestion, setIsLoadingQuestion] = useState(false);
  
  // Review Mode State
  const [reviewIndex, setReviewIndex] = useState(0);
  const [isReviewComplete, setIsReviewComplete] = useState(false);
  
  // State for pre-fetching the next question
  const [prefetchedQuestion, setPrefetchedQuestion] = useState<Question | null>(null);
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Load first question
  useEffect(() => {
    loadNewQuestion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Helper to fetch unique question with retries
  const fetchUniqueQuestion = async (cat: Category, diff: number): Promise<Question> => {
    let q = await generateQuestion(cat, diff);
    // If historySet exists and contains this question, retry up to 3 times
    if (historySet && historySet.has(q.chinese)) {
      console.log('Duplicate question detected, retrying...', q.chinese);
      for (let i = 0; i < 3; i++) {
        q = await generateQuestion(cat, diff);
        if (!historySet.has(q.chinese)) break;
      }
    }
    return q;
  };

  const loadNewQuestion = async () => {
    // Standard Mode vs Review Mode Logic
    if (reviewQueue) {
      // Review Mode
      if (reviewIndex < reviewQueue.length) {
        setQuestion(reviewQueue[reviewIndex]);
        setEvaluation(null);
        setInput('');
        setTimeout(() => textareaRef.current?.focus(), 100);
      } else {
        setIsReviewComplete(true);
      }
      return;
    }

    // Standard Mode (AI Generation)
    setIsLoadingQuestion(true);
    setQuestion(null);
    setEvaluation(null);
    setInput('');
    setPrefetchedQuestion(null);
    
    try {
      const q = await fetchUniqueQuestion(category, difficulty);
      setQuestion(q);
      setTimeout(() => textareaRef.current?.focus(), 100);
    } catch (e) {
      console.error(e);
      alert('加载题目失败，请重试。');
    } finally {
      setIsLoadingQuestion(false);
    }
  };

  const handleSubmit = async () => {
    if (!question || !input.trim()) return;
    
    setIsSubmitting(true);
    try {
      const result = await evaluateSubmission(question, input);
      setEvaluation(result);
      
      onRecord({
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        question,
        userAnswer: input,
        evaluation: result
      });

      // Difficulty Adjustment Logic (Only in Standard Mode)
      if (!reviewQueue) {
        let nextDiff = difficulty;
        if (result.score >= 90 && difficulty < 5) {
          nextDiff = difficulty + 1;
          onDifficultyChange(nextDiff);
        } else if (result.score < 60 && difficulty > 1) {
          nextDiff = difficulty - 1;
          onDifficultyChange(nextDiff);
        }

        // --- Pre-fetch Next Question (Only Standard Mode) ---
        // Use logic to avoid duplicates in pre-fetch too
        fetchUniqueQuestion(category, nextDiff)
          .then(q => {
            console.log("Next question pre-fetched");
            setPrefetchedQuestion(q);
          })
          .catch(err => console.error("Pre-fetch failed", err));
      }

    } catch (e) {
      console.error(e);
      alert('评分失败，请检查网络连接。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = () => {
    if (reviewQueue) {
      // Review Mode: Advance index
      setReviewIndex(prev => prev + 1);
      // Wait for React state update cycle to trigger useEffect or call loadNewQuestion manually with new index
      // Since reviewIndex update is async, we can pass index+1 to a helper or just rely on state. 
      // However, loadNewQuestion uses the state `reviewIndex`.
      // Let's manually trigger the load for the *next* item.
      if (reviewIndex + 1 < reviewQueue.length) {
        setQuestion(reviewQueue[reviewIndex + 1]);
        setEvaluation(null);
        setInput('');
        setTimeout(() => textareaRef.current?.focus(), 100);
      } else {
        setIsReviewComplete(true);
      }
    } else {
      // Standard Mode
      if (prefetchedQuestion) {
        // Check if pre-fetched question is still unique (historySet might have updated, but it's rare to clash immediately within same session)
        // Generally fine to use.
        setEvaluation(null);
        setInput('');
        setQuestion(prefetchedQuestion);
        setPrefetchedQuestion(null);
        setTimeout(() => textareaRef.current?.focus(), 100);
      } else {
        loadNewQuestion();
      }
    }
  };

  const renderScoreChart = (score: number) => {
    const data = [
      { name: 'Score', value: score },
      { name: 'Remaining', value: 100 - score },
    ];
    let color = '#22c55e'; // Green
    if (score < 60) color = '#ef4444'; // Red
    else if (score < 80) color = '#f59e0b'; // Amber

    return (
      <div className="h-24 w-24 relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={35}
              outerRadius={45}
              startAngle={90}
              endAngle={-270}
              dataKey="value"
            >
              <Cell key="score" fill={color} />
              <Cell key="rest" fill="#e5e7eb" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex items-center justify-center flex-col">
          <span className="text-xl font-bold" style={{ color }}>{score}</span>
        </div>
      </div>
    );
  };

  if (isReviewComplete) {
    return (
      <div className="flex flex-col items-center justify-center h-96 animate-fade-in text-center p-8">
        <div className="bg-yellow-100 p-6 rounded-full mb-6">
          <Trophy className="w-12 h-12 text-yellow-600" />
        </div>
        <h2 className="text-3xl font-bold text-gray-900 mb-4">复习完成！</h2>
        <p className="text-gray-600 mb-8 max-w-md">
          您已经完成了本次错题复习。得分超过 80 分的题目已自动从错题本中移除。
        </p>
        <Button onClick={onExit} className="w-48">
          返回主菜单
        </Button>
      </div>
    );
  }

  if (isLoadingQuestion) {
    return (
      <div className="flex flex-col items-center justify-center h-96 animate-fade-in">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mb-4"></div>
        <p className="text-gray-500 font-medium">
          正在生成题目... <br/>
          <span className="text-xs text-gray-400">AI 正在根据您的水平调整难度</span>
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex justify-between items-center mb-4">
        <button onClick={onExit} className="text-gray-500 hover:text-gray-700 flex items-center text-sm font-medium">
          &larr; 返回菜单
        </button>
        <div className="flex space-x-2">
          {reviewQueue && (
            <span className="bg-amber-100 text-amber-800 text-xs px-2 py-1 rounded-full font-semibold">
              复习模式: {reviewIndex + 1} / {reviewQueue.length}
            </span>
          )}
          <span className="bg-indigo-100 text-indigo-800 text-xs px-2 py-1 rounded-full font-semibold">
            等级 Level {difficulty}
          </span>
        </div>
      </div>

      {/* Question Card */}
      <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-indigo-500 animate-fade-in">
        <div className="flex items-start justify-between">
          <div>
            <span className="uppercase tracking-wide text-xs font-bold text-gray-400 mb-1 block">
              请翻译成英文
            </span>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">{question?.chinese}</h2>
            {question?.context && (
              <p className="text-sm text-gray-500 italic flex items-center">
                <Lightbulb className="w-3 h-3 mr-1" /> 场景提示: {question.context}
              </p>
            )}
          </div>
          <div className="p-2 bg-indigo-50 rounded-lg">
            <Volume2 className="w-6 h-6 text-indigo-400" />
          </div>
        </div>
      </div>

      {/* Input Area */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="在此输入英文翻译..."
          className="w-full p-4 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none text-lg text-gray-700 placeholder-gray-300 min-h-[120px]"
          disabled={!!evaluation}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !evaluation) {
              e.preventDefault();
              handleSubmit();
            }
          }}
        />
        {!evaluation && (
           <div className="mt-4 flex justify-end">
             <Button 
               onClick={handleSubmit} 
               isLoading={isSubmitting} 
               disabled={input.trim().length === 0}
               className="w-full sm:w-auto"
             >
               提交答案 <Send className="ml-2 w-4 h-4" />
             </Button>
           </div>
        )}
      </div>

      {/* Evaluation Result */}
      {evaluation && (
        <div className="animate-fade-in-up space-y-6">
          <div className="bg-white rounded-xl shadow-lg p-6 overflow-hidden relative">
            
            {/* Header Result */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between border-b border-gray-100 pb-6 mb-6">
              <div className="flex items-center space-x-6 mb-4 sm:mb-0">
                {renderScoreChart(evaluation.score)}
                <div>
                  <h3 className="text-xl font-bold text-gray-800">
                    {evaluation.score >= 90 ? "太棒了！" : evaluation.score >= 80 ? "做得不错！" : "继续加油！"}
                  </h3>
                  <p className="text-gray-500 text-sm">查看下方的详细分析</p>
                </div>
              </div>
              <div className="flex-shrink-0">
                <Button variant="secondary" onClick={handleNext}>
                  {reviewQueue ? (
                    reviewIndex + 1 >= reviewQueue.length ? "完成复习" : "下一题"
                  ) : (
                    prefetchedQuestion ? (
                      <>下一题 <ArrowRight className="ml-2 w-4 h-4" /></>
                    ) : (
                      <>生成下一题 <ArrowRight className="ml-2 w-4 h-4" /></>
                    )
                  )}
                </Button>
              </div>
            </div>

            {/* Suggested Answer */}
            <div className="mb-6 bg-green-50 p-4 rounded-lg border border-green-100">
              <span className="block text-xs font-bold text-green-600 uppercase mb-1">参考答案</span>
              <p className="text-green-800 font-medium text-lg">{evaluation.suggestedAnswer}</p>
            </div>

            {/* Analysis Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="flex items-center mb-2">
                  <CheckCircle className="w-4 h-4 text-blue-500 mr-2" />
                  <span className="font-semibold text-gray-700">语法 (Grammar)</span>
                </div>
                <p className="text-sm text-gray-600">{evaluation.feedback.grammar}</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="flex items-center mb-2">
                  <BookOpen className="w-4 h-4 text-purple-500 mr-2" />
                  <span className="font-semibold text-gray-700">地道程度 (Naturalness)</span>
                </div>
                <p className="text-sm text-gray-600">{evaluation.feedback.naturalness}</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                 <div className="flex items-center mb-2">
                  <AlertTriangle className="w-4 h-4 text-orange-500 mr-2" />
                  <span className="font-semibold text-gray-700">语义准确性 (Meaning)</span>
                </div>
                <p className="text-sm text-gray-600">{evaluation.feedback.meaning}</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                 <div className="flex items-center mb-2">
                  <RefreshCw className="w-4 h-4 text-teal-500 mr-2" />
                  <span className="font-semibold text-gray-700">改进建议</span>
                </div>
                <ul className="text-sm text-gray-600 list-disc list-inside">
                  {evaluation.improvements.map((imp, idx) => (
                    <li key={idx}>{imp}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Vocab Errors */}
            {evaluation.vocabErrors && evaluation.vocabErrors.length > 0 && (
              <div className="border-t border-gray-100 pt-6">
                <h4 className="font-bold text-gray-800 mb-3 flex items-center">
                  <AlertTriangle className="w-4 h-4 text-red-500 mr-2" />
                  词汇检查
                </h4>
                <div className="space-y-2">
                  {evaluation.vocabErrors.map((err, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row sm:items-center bg-red-50 p-3 rounded text-sm">
                      <div className="flex items-center mb-1 sm:mb-0 sm:w-1/3">
                        <span className="line-through text-red-500 mr-2">{err.wrongWord}</span>
                        <ArrowRight className="w-3 h-3 text-gray-400 mr-2" />
                        <span className="font-bold text-green-600">{err.correctWord}</span>
                      </div>
                      <span className="text-gray-600 text-xs sm:text-sm sm:w-2/3 sm:pl-4 sm:border-l border-red-100">
                        {err.reason}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};