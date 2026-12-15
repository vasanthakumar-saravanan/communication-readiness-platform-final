import React, { useState, useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, Clock, MessageSquare, TrendingUp, Zap } from 'lucide-react';

interface TurnData {
  turnIndex: number;
  questionText: string;
  candidateAnswer: string;
  technicalScore?: number;
  communicationScore?: number;
  wpm?: number;
  fillerWordCount?: number;
  timestamp: Date;
}

interface TestingSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  turnHistory: TurnData[];
  timeRemaining: number; // seconds
  totalTime: number; // seconds
  onTimeUp?: () => void;
}

export const TestingSidebar: React.FC<TestingSidebarProps> = ({
  isOpen,
  onToggle,
  turnHistory,
  timeRemaining,
  totalTime,
  onTimeUp
}) => {
  const [isMinimized, setIsMinimized] = useState(false);

  // Auto-conclude when time expires
  useEffect(() => {
    if (timeRemaining <= 0 && onTimeUp) {
      onTimeUp();
    }
  }, [timeRemaining, onTimeUp]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getTimeColor = () => {
    const percentRemaining = (timeRemaining / totalTime) * 100;
    if (percentRemaining > 50) return 'text-emerald-600 bg-emerald-50 border-emerald-200';
    if (percentRemaining > 25) return 'text-amber-600 bg-amber-50 border-amber-200';
    return 'text-rose-600 bg-rose-50 border-rose-200 animate-pulse';
  };

  if (!isOpen) {
    return (
      <button
        onClick={onToggle}
        className="fixed right-4 bottom-4 z-50 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl shadow-lg flex items-center space-x-2 text-sm font-medium transition-all cursor-pointer border border-indigo-500"
        title="Open Test Inspector"
      >
        <MessageSquare className="w-4 h-4" />
        <span>Test Inspector</span>
      </button>
    );
  }

  return (
    <div className={`fixed right-0 top-0 bottom-0 z-40 bg-white border-l border-neutral-200 shadow-2xl transition-all duration-300 ${
      isMinimized ? 'w-16' : 'w-96'
    }`}>
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 p-4 flex items-center justify-between">
        <div className={`flex items-center space-x-2 ${isMinimized ? 'hidden' : ''}`}>
          <MessageSquare className="w-5 h-5 text-white" />
          <h3 className="text-white font-semibold text-sm">Test Inspector</h3>
          <span className="px-2 py-0.5 bg-white/20 text-white text-xs rounded-full font-mono">
            SANDBOX
          </span>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className="p-1.5 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            title={isMinimized ? 'Expand' : 'Minimize'}
          >
            {isMinimized ? (
              <ChevronLeft className="w-4 h-4 text-white" />
            ) : (
              <ChevronRight className="w-4 h-4 text-white" />
            )}
          </button>
          {!isMinimized && (
            <button
              onClick={onToggle}
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4 text-white" />
            </button>
          )}
        </div>
      </div>

      {!isMinimized && (
        <div className="flex flex-col h-[calc(100%-4rem)] overflow-hidden">
          {/* Timer Section */}
          <div className="p-4 border-b border-neutral-200 bg-neutral-50">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-neutral-600 uppercase tracking-wide">
                Interview Duration
              </span>
              <span className="text-xs text-neutral-500">
                {formatTime(totalTime - timeRemaining)} / {formatTime(totalTime)}
              </span>
            </div>
            <div className={`flex items-center justify-center space-x-2 px-4 py-3 rounded-xl border ${getTimeColor()}`}>
              <Clock className="w-5 h-5" />
              <span className="text-2xl font-mono font-bold">
                {formatTime(timeRemaining)}
              </span>
            </div>
            <div className="mt-2 w-full bg-neutral-200 rounded-full h-2 overflow-hidden">
              <div
                className={`h-full transition-all duration-1000 ${
                  timeRemaining / totalTime > 0.5
                    ? 'bg-emerald-500'
                    : timeRemaining / totalTime > 0.25
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${(timeRemaining / totalTime) * 100}%` }}
              />
            </div>
          </div>

          {/* Q&A Transcript */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold text-neutral-700 uppercase tracking-wide">
                Q&A Transcript
              </h4>
              <span className="px-2 py-0.5 bg-neutral-100 text-neutral-600 text-xs rounded-full font-mono">
                {turnHistory.length} turns
              </span>
            </div>

            {turnHistory.length === 0 ? (
              <div className="text-center py-8 text-neutral-400">
                <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-xs">No turns recorded yet</p>
              </div>
            ) : (
              turnHistory.map((turn, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-neutral-200 rounded-xl p-3 space-y-2 hover:shadow-md transition-shadow"
                >
                  {/* Turn Header */}
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-xs rounded-full font-mono font-semibold">
                      Turn {turn.turnIndex + 1}
                    </span>
                    <span className="text-[10px] text-neutral-400 font-mono">
                      {turn.timestamp.toLocaleTimeString()}
                    </span>
                  </div>

                  {/* Question */}
                  <div className="space-y-1">
                    <div className="flex items-center space-x-1">
                      <MessageSquare className="w-3 h-3 text-indigo-500" />
                      <span className="text-[10px] font-semibold text-neutral-600 uppercase tracking-wide">
                        Question
                      </span>
                    </div>
                    <p className="text-xs text-neutral-700 leading-relaxed pl-4 border-l-2 border-indigo-200">
                      {turn.questionText}
                    </p>
                  </div>

                  {/* Answer */}
                  <div className="space-y-1">
                    <div className="flex items-center space-x-1">
                      <Zap className="w-3 h-3 text-emerald-500" />
                      <span className="text-[10px] font-semibold text-neutral-600 uppercase tracking-wide">
                        Answer
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600 leading-relaxed pl-4 border-l-2 border-emerald-200">
                      {turn.candidateAnswer || '(No answer recorded)'}
                    </p>
                  </div>

                  {/* Scores */}
                  {(turn.technicalScore !== undefined || turn.communicationScore !== undefined) && (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-100">
                      {turn.technicalScore !== undefined && (
                        <div className="bg-blue-50 rounded-lg p-2">
                          <div className="text-[10px] text-blue-600 font-medium mb-1">
                            Technical
                          </div>
                          <div className="text-lg font-bold text-blue-700 font-mono">
                            {turn.technicalScore}%
                          </div>
                        </div>
                      )}
                      {turn.communicationScore !== undefined && (
                        <div className="bg-purple-50 rounded-lg p-2">
                          <div className="text-[10px] text-purple-600 font-medium mb-1">
                            Communication
                          </div>
                          <div className="text-lg font-bold text-purple-700 font-mono">
                            {turn.communicationScore}%
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Delivery Metrics */}
                  {(turn.wpm !== undefined || turn.fillerWordCount !== undefined) && (
                    <div className="flex items-center space-x-3 pt-2 border-t border-neutral-100">
                      {turn.wpm !== undefined && (
                        <div className="flex items-center space-x-1">
                          <TrendingUp className="w-3 h-3 text-amber-500" />
                          <span className="text-[10px] text-neutral-600">
                            <span className="font-semibold font-mono">{turn.wpm}</span> WPM
                          </span>
                        </div>
                      )}
                      {turn.fillerWordCount !== undefined && (
                        <div className="flex items-center space-x-1">
                          <span className="text-xs">🗣️</span>
                          <span className="text-[10px] text-neutral-600">
                            <span className="font-semibold font-mono">{turn.fillerWordCount}</span> fillers
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Minimized View */}
      {isMinimized && (
        <div className="p-4 space-y-4">
          <div className={`w-full aspect-square rounded-xl border ${getTimeColor()} flex items-center justify-center`}>
            <div className="text-center">
              <Clock className="w-6 h-6 mx-auto mb-1" />
              <div className="text-sm font-mono font-bold">
                {formatTime(timeRemaining)}
              </div>
            </div>
          </div>
          <div className="text-center">
            <div className="w-10 h-10 mx-auto bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center font-bold text-sm">
              {turnHistory.length}
            </div>
            <div className="text-[9px] text-neutral-500 mt-1">turns</div>
          </div>
        </div>
      )}
    </div>
  );
};
