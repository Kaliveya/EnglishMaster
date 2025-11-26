import React, { useState, useRef } from 'react';
import { PracticeRecord, VocabError } from '../types';
import { Button } from './ui/Button';
import { Trash2, Book, AlertCircle, Download, Upload, PlayCircle, CheckCircle } from 'lucide-react';
import { ConfirmationModal } from './ui/ConfirmationModal';

interface NotebookProps {
  initialTab?: 'errors' | 'vocab' | 'practiced';
  errorRecords: PracticeRecord[];
  practicedRecords: PracticeRecord[];
  vocabList: VocabError[];
  onStartReview: () => void;
  onClearVocab: () => void;
  onExit: () => void;
  onExportErrors: () => void;
  onExportVocab: () => void;
  onImportErrors: (file: File) => void;
  onImportVocab: (file: File) => void;
  onDeleteError: (id: string) => void;
  onDeletePracticed: (id: string) => void;
  onDeleteVocab: (word: string) => void;
}

export const Notebook: React.FC<NotebookProps> = ({ 
  initialTab = 'errors',
  errorRecords, 
  practicedRecords,
  vocabList, 
  onStartReview,
  onClearVocab,
  onExit,
  onExportErrors,
  onExportVocab,
  onImportErrors,
  onImportVocab,
  onDeleteError,
  onDeletePracticed,
  onDeleteVocab
}) => {
  const [activeTab, setActiveTab] = useState<'errors' | 'vocab' | 'practiced'>(initialTab);
  
  // State for Delete Confirmation Modal
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    type: 'error' | 'practiced' | 'vocab' | 'clear-vocab' | null;
    idOrWord: string;
    message: string;
  }>({
    isOpen: false,
    type: null,
    idOrWord: '',
    message: ''
  });

  const errorFileInputRef = useRef<HTMLInputElement>(null);
  const vocabFileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    callback: (file: File) => void
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      callback(file);
    }
    e.target.value = '';
  };

  // --- Handlers for triggering the modal ---

  const handleDeleteErrorClick = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDeleteModal({
      isOpen: true,
      type: 'error',
      idOrWord: id,
      message: '确定要从错题本中删除这条记录吗？'
    });
  };

  const handleDeletePracticedClick = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDeleteModal({
      isOpen: true,
      type: 'practiced',
      idOrWord: id,
      message: '确定要删除这条已练句子记录吗？'
    });
  };

  const handleDeleteVocabClick = (e: React.MouseEvent, word: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDeleteModal({
      isOpen: true,
      type: 'vocab',
      idOrWord: word,
      message: `确定要删除生词 "${word}" 吗？`
    });
  };

  const handleClearVocabClick = () => {
    setDeleteModal({
      isOpen: true,
      type: 'clear-vocab',
      idOrWord: '',
      message: '确定要清空所有生词记录吗？此操作无法撤销。'
    });
  };

  // --- Actual Delete Execution ---

  const executeDelete = () => {
    if (deleteModal.type === 'error') {
      onDeleteError(deleteModal.idOrWord);
    } else if (deleteModal.type === 'practiced') {
      onDeletePracticed(deleteModal.idOrWord);
    } else if (deleteModal.type === 'vocab') {
      onDeleteVocab(deleteModal.idOrWord);
    } else if (deleteModal.type === 'clear-vocab') {
      onClearVocab();
    }
  };

  return (
    <div className="max-w-5xl mx-auto animate-fade-in relative">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-800 flex items-center">
          <BookOpenIcon className="w-6 h-6 mr-2 text-indigo-600" /> 学习复习本
        </h2>
        <Button variant="outline" onClick={onExit}>返回首页</Button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden min-h-[600px] flex flex-col">
        {/* Tabs */}
        <div className="flex border-b border-gray-200 overflow-x-auto">
          <button
            onClick={() => setActiveTab('errors')}
            className={`flex-1 min-w-[120px] py-4 text-center font-medium transition-colors duration-200 flex items-center justify-center ${
              activeTab === 'errors' 
                ? 'bg-indigo-50 text-indigo-600 border-b-2 border-indigo-600' 
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            <AlertCircle className="w-4 h-4 mr-2" />
            错题集 ({errorRecords.length})
          </button>
          <button
            onClick={() => setActiveTab('practiced')}
            className={`flex-1 min-w-[120px] py-4 text-center font-medium transition-colors duration-200 flex items-center justify-center ${
              activeTab === 'practiced' 
                ? 'bg-green-50 text-green-600 border-b-2 border-green-600' 
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            <CheckCircle className="w-4 h-4 mr-2" />
            已练句子 ({practicedRecords.length})
          </button>
          <button
            onClick={() => setActiveTab('vocab')}
            className={`flex-1 min-w-[120px] py-4 text-center font-medium transition-colors duration-200 flex items-center justify-center ${
              activeTab === 'vocab' 
                ? 'bg-teal-50 text-teal-600 border-b-2 border-teal-600' 
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Book className="w-4 h-4 mr-2" />
            生词本 ({vocabList.length})
          </button>
        </div>

        {/* Toolbar & Content */}
        <div className="flex-1 bg-gray-50 p-6">
          
          {/* Action Toolbar */}
          <div className="flex justify-between items-center mb-6 bg-white p-3 rounded-lg border border-gray-200 shadow-sm flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500 font-medium ml-2">
                {activeTab === 'errors' ? '管理你的错题记录' : 
                 activeTab === 'practiced' ? '回顾已掌握的句子' :
                 '管理你的生词积累'}
              </span>
              {activeTab === 'errors' && errorRecords.length > 0 && (
                 <Button 
                   onClick={onStartReview} 
                   className="ml-4 bg-indigo-600 hover:bg-indigo-700 text-white text-sm px-4 py-1.5 h-8 flex items-center"
                 >
                   <PlayCircle className="w-4 h-4 mr-2" /> 批量复习错题
                 </Button>
              )}
            </div>

            <div className="flex space-x-2">
               {/* Hidden Inputs */}
               <input 
                type="file" 
                ref={errorFileInputRef}
                className="hidden" 
                accept=".txt,.json"
                onChange={(e) => handleFileChange(e, onImportErrors)}
              />
              <input 
                type="file" 
                ref={vocabFileInputRef}
                className="hidden" 
                accept=".txt,.json"
                onChange={(e) => handleFileChange(e, onImportVocab)}
              />

              {activeTab !== 'practiced' && (
                <>
                  <Button 
                    variant="outline" 
                    className="text-xs px-3 py-1.5 h-8"
                    onClick={activeTab === 'errors' ? () => errorFileInputRef.current?.click() : () => vocabFileInputRef.current?.click()}
                  >
                    <Upload className="w-3 h-3 mr-1" /> 导入
                  </Button>
                  <Button 
                    variant="outline" 
                    className="text-xs px-3 py-1.5 h-8"
                    onClick={activeTab === 'errors' ? onExportErrors : onExportVocab}
                    disabled={activeTab === 'errors' ? errorRecords.length === 0 : vocabList.length === 0}
                  >
                    <Download className="w-3 h-3 mr-1" /> 导出
                  </Button>
                </>
              )}
              
              {activeTab === 'vocab' && vocabList.length > 0 && (
                 <Button 
                   variant="danger"
                   className="text-xs px-3 py-1.5 h-8 ml-2"
                   onClick={handleClearVocabClick}
                 >
                   <Trash2 className="w-3 h-3 mr-1" /> 清空全部
                 </Button>
               )}
            </div>
          </div>

          {activeTab === 'errors' && (
            <div className="space-y-4">
              {errorRecords.length === 0 ? (
                <div className="text-center py-20 text-gray-400">
                  <p>太棒了！目前没有错题记录。</p>
                  <p className="text-xs mt-2">快去练习增加一些挑战吧。</p>
                </div>
              ) : (
                errorRecords.map((record) => (
                  <div key={record.id} className="bg-white p-4 pr-10 rounded-lg shadow-sm border border-gray-100 relative group hover:shadow-md transition-shadow animate-fade-in-up">
                    
                    {/* Delete Button */}
                    <button 
                      type="button"
                      onClick={(e) => handleDeleteErrorClick(e, record.id)}
                      className="absolute top-2 right-2 p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-all opacity-0 group-hover:opacity-100 z-20 cursor-pointer"
                      title="删除记录"
                    >
                      <Trash2 className="w-5 h-5 pointer-events-none" />
                    </button>

                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded ${record.evaluation.score < 60 ? 'bg-red-100 text-red-600' : 'bg-orange-100 text-orange-600'}`}>
                          得分: {record.evaluation.score}
                        </span>
                        <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                           {record.question.category}
                        </span>
                        <span className="text-xs text-gray-400">
                           {new Date(record.timestamp).toLocaleDateString()}
                        </span>
                      </div>
                      <h3 className="font-bold text-gray-800 mb-2 text-lg">{record.question.chinese}</h3>
                      <div className="space-y-1">
                        <p className="text-sm text-gray-500">
                          <span className="text-xs font-semibold uppercase text-gray-400 w-16 inline-block">你的回答:</span> 
                          <span className="line-through decoration-red-400 decoration-2">{record.userAnswer}</span>
                        </p>
                        <p className="text-sm text-green-700 font-medium bg-green-50 p-1 rounded inline-block pr-3">
                          <span className="text-xs font-semibold uppercase text-green-600 w-16 inline-block">最佳答案:</span> 
                          {record.evaluation.suggestedAnswer}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'practiced' && (
            <div className="space-y-4">
              {practicedRecords.length === 0 ? (
                <div className="text-center py-20 text-gray-400">
                  <p>还没有已练句子记录。</p>
                  <p className="text-xs mt-2">答对题目（得分 &ge; 80）或成功复习错题后，句子会出现在这里。</p>
                </div>
              ) : (
                practicedRecords.map((record) => (
                  <div key={record.id} className="bg-white p-4 pr-10 rounded-lg shadow-sm border-l-4 border-green-500 relative group hover:shadow-md transition-shadow animate-fade-in-up">
                    
                    {/* Delete Button */}
                    <button 
                      type="button"
                      onClick={(e) => handleDeletePracticedClick(e, record.id)}
                      className="absolute top-2 right-2 p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-all opacity-0 group-hover:opacity-100 z-20 cursor-pointer"
                      title="删除记录"
                    >
                      <Trash2 className="w-5 h-5 pointer-events-none" />
                    </button>

                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-green-100 text-green-700">
                          得分: {record.evaluation.score}
                        </span>
                        <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                           {record.question.category}
                        </span>
                        <span className="text-xs text-gray-400">
                           {new Date(record.timestamp).toLocaleDateString()}
                        </span>
                      </div>
                      <h3 className="font-bold text-gray-800 mb-2 text-lg">{record.question.chinese}</h3>
                      <div className="space-y-1">
                        <p className="text-sm text-green-700 font-medium bg-green-50 p-1 rounded inline-block pr-3">
                          <span className="text-xs font-semibold uppercase text-green-600 w-16 inline-block">最佳答案:</span> 
                          {record.evaluation.suggestedAnswer}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'vocab' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {vocabList.length === 0 ? (
                <div className="col-span-full text-center py-20 text-gray-400">
                  <p>生词本是空的！</p>
                  <p className="text-xs mt-2">只有真正拼写错误或缺失的单词才会出现在这里。</p>
                </div>
              ) : (
                vocabList.map((vocab, idx) => (
                  <div key={idx} className="bg-white p-4 pr-10 rounded-lg shadow-sm border-l-4 border-teal-500 animate-fade-in-up relative group hover:shadow-md transition-shadow">
                    
                    {/* Delete Button */}
                    <button 
                      type="button"
                      onClick={(e) => handleDeleteVocabClick(e, vocab.correctWord)}
                      className="absolute top-2 right-2 p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-all opacity-0 group-hover:opacity-100 z-20 cursor-pointer"
                      title="删除生词"
                    >
                      <Trash2 className="w-5 h-5 pointer-events-none" />
                    </button>

                    <div className="flex justify-between items-start mb-2">
                      <p className="text-xl font-bold text-teal-700">{vocab.correctWord}</p>
                    </div>
                    <div className="bg-red-50 px-2 py-1 rounded inline-block mb-3">
                      <p className="text-xs text-red-500">
                        <span className="font-semibold">错误拼写:</span> {vocab.wrongWord}
                      </p>
                    </div>
                    <p className="text-sm text-gray-600 italic border-t border-gray-100 pt-2 mt-1">
                      "{vocab.reason}"
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      <ConfirmationModal 
        isOpen={deleteModal.isOpen}
        onClose={() => setDeleteModal({ ...deleteModal, isOpen: false })}
        onConfirm={executeDelete}
        title="确认删除"
        message={deleteModal.message}
        confirmText="删除"
        cancelText="取消"
        variant="danger"
      />
    </div>
  );
};

// Helper icon
const BookOpenIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path>
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>
  </svg>
);