
import React, { useState, useEffect } from 'react';
import { X, Key, Check, Eye, EyeOff, ExternalLink, Trash2, AlertTriangle, Cpu } from 'lucide-react';
import { Button } from './ui/Button';
import { ConfirmationModal } from './ui/ConfirmationModal';
import { AIProvider } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onKeyUpdate?: () => void;
  onResetData: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onKeyUpdate,
  onResetData
}) => {
  const [provider, setProvider] = useState<AIProvider>(AIProvider.GEMINI);
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  
  // Modal state
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadSettings();
    }
  }, [isOpen]);

  const loadSettings = () => {
    const storedProvider = (localStorage.getItem('linguaFlow_provider') as AIProvider) || AIProvider.GEMINI;
    // Always read from the unified key storage
    const storedKey = localStorage.getItem('linguaFlow_apiKey') || '';
    
    setProvider(storedProvider);
    setApiKey(storedKey);
    setIsSaved(false);
  };

  const handleProviderChange = (newProvider: AIProvider) => {
    setProvider(newProvider);
    // Clear key input when switching providers to avoid confusion and enforce entering a new valid key
    setApiKey('');
    setIsSaved(false);
  };

  if (!isOpen) return null;

  const handleSaveSettings = () => {
    // 1. Save Provider
    localStorage.setItem('linguaFlow_provider', provider);

    // 2. Save Key to unified storage
    if (apiKey.trim()) {
      localStorage.setItem('linguaFlow_apiKey', apiKey.trim());
    } else {
      localStorage.removeItem('linguaFlow_apiKey');
    }

    // 3. CLEANUP: Strictly remove old legacy/specific keys to ensure no stale data remains
    localStorage.removeItem('linguaFlow_gemini_key');
    localStorage.removeItem('linguaFlow_deepseek_key');

    setIsSaved(true);
    if (onKeyUpdate) onKeyUpdate(); // Notify parent to refresh app state
    setTimeout(() => setIsSaved(false), 2000);
  };

  const handleResetClick = () => {
    setIsResetConfirmOpen(true);
  };

  const handleConfirmReset = () => {
    onResetData();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
          <h3 className="text-lg font-bold text-gray-800 flex items-center">
            <span className="mr-2">⚙️</span> 系统设置
          </h3>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-8">
          
          {/* AI Configuration Section */}
          <div className="space-y-4">
             <div className="flex items-center gap-2 text-gray-800 font-bold">
               <Cpu className="w-5 h-5 text-indigo-600" />
               <h4>AI 模型配置</h4>
             </div>
             
             <div className="bg-gray-50 p-5 rounded-xl border border-gray-200 space-y-4">
               {/* Provider Dropdown */}
               <div>
                 <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">选择模型提供商</label>
                 <select
                   value={provider}
                   onChange={(e) => handleProviderChange(e.target.value as AIProvider)}
                   className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-gray-800 font-medium"
                 >
                   <option value={AIProvider.GEMINI}>Google Gemini</option>
                   <option value={AIProvider.DEEPSEEK}>DeepSeek V3</option>
                 </select>
               </div>

               {/* API Key Input */}
               <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-semibold text-gray-500 uppercase">
                      {provider === AIProvider.GEMINI ? 'Gemini' : 'DeepSeek'} API Key
                    </label>
                    <a 
                      href={provider === AIProvider.GEMINI ? "https://aistudio.google.com/app/apikey" : "https://platform.deepseek.com/api_keys"}
                      target="_blank" 
                      rel="noreferrer"
                      className="text-xs text-indigo-600 hover:underline flex items-center"
                    >
                      获取 Key <ExternalLink className="w-3 h-3 ml-1" />
                    </a>
                  </div>
                  
                  <div className="relative">
                    <input 
                      type={showKey ? "text" : "password"}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={`在此输入 ${provider === AIProvider.GEMINI ? 'Gemini' : 'DeepSeek'} Key...`}
                      className="w-full pl-3 pr-10 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                    />
                    <button 
                      onClick={() => setShowKey(!showKey)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showKey ? <EyeOff className="w-4 h-4"/> : <Eye className="w-4 h-4"/>}
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mt-1.5">
                    切换模型会清空输入框。保存后将覆盖旧的 Key 配置。
                  </p>
               </div>

               {/* Save Button */}
               <div className="flex justify-end pt-2">
                 <Button 
                   onClick={handleSaveSettings} 
                   className="w-full sm:w-auto"
                   variant={isSaved ? "secondary" : "primary"}
                 >
                   {isSaved ? (
                     <span className="flex items-center justify-center"><Check className="w-4 h-4 mr-1"/> 配置已保存</span>
                   ) : "保存并生效"}
                 </Button>
               </div>
             </div>
          </div>

          <hr className="border-gray-100" />

          {/* Danger Zone */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-red-600 font-bold">
               <AlertTriangle className="w-5 h-5" />
               <h4>危险区域</h4>
            </div>
            <div className="bg-red-50 p-4 rounded-lg border border-red-100 flex items-center justify-between">
              <div className="text-sm text-red-800">
                <p className="font-semibold">清除缓存数据</p>
                <p className="text-xs opacity-75">清空所有学习记录、错题和生词（保留 API Key）。</p>
              </div>
              <Button variant="danger" onClick={handleResetClick} className="px-3 py-1 text-xs">
                <Trash2 className="w-4 h-4 mr-1" /> 清空数据
              </Button>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="bg-gray-50 px-6 py-4 flex justify-end">
          <Button onClick={onClose} variant="outline">关闭</Button>
        </div>

        {/* Nested Confirmation Modal */}
        <ConfirmationModal
          isOpen={isResetConfirmOpen}
          onClose={() => setIsResetConfirmOpen(false)}
          onConfirm={handleConfirmReset}
          title="清空数据"
          message="确定要清空所有学习进度、错题本和生词本吗？此操作无法撤销。"
          confirmText="确认清空"
          cancelText="取消"
          variant="danger"
        />
      </div>
    </div>
  );
};
