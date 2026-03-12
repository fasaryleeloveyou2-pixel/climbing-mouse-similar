/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Upload, Play, ChevronRight, BarChart3, Info, RefreshCw, ZoomIn, Activity, Home, Check, Copy } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { analyzeClimbingFrames, AnalysisResult } from './services/gemini';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
type AppState = 'landing' | 'upload' | 'analyzing' | 'result';

interface VideoData {
  file: File;
  url: string;
  frames: string[];
}

// --- Components ---

const IPhoneContainer = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-climb-bg flex items-center justify-center p-4">
    <div className="relative w-[393px] h-[852px] bg-climb-bg rounded-[55px] shadow-2xl overflow-hidden border-[8px] border-climb-accent flex flex-col">
      {/* Dynamic Island */}
      <div className="absolute top-2 left-1/2 -translate-x-1/2 w-32 h-8 bg-climb-dark rounded-full z-50 flex items-center justify-center">
        <div className="w-12 h-1 bg-white/10 rounded-full" />
      </div>
      
      <div className="flex-1 overflow-y-auto scrollbar-hide relative pt-10">
        {children}
      </div>
      
      {/* Home Indicator */}
      <div className="h-8 w-full flex items-center justify-center bg-transparent">
        <div className="w-32 h-1.5 bg-climb-dark/20 rounded-full" />
      </div>
    </div>
  </div>
);

const LandingPage = ({ onEnter }: { onEnter: () => void }) => {
  return (
    <div className="relative h-full w-full flex flex-col items-center justify-center overflow-hidden bg-climb-bg px-6">
      <div className="absolute inset-0 data-grid pointer-events-none" />
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="z-10 text-center mb-8"
      >
        <h1 className="font-display text-6xl font-bold tracking-tighter uppercase leading-none">
          CLIMB<span className="text-climb-primary">WISE</span>
        </h1>
        <p className="font-mono text-[10px] mt-2 opacity-60 uppercase tracking-widest">
          AI 驱动的抱石动作分析 / Beta 对比
        </p>
      </motion.div>

      <div className="relative w-48 h-72 cursor-pointer group" onClick={onEnter}>
        <motion.div
          animate={{
            y: [0, -10, 0],
            rotate: [-1, 1, -1]
          }}
          transition={{
            duration: 3,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className="absolute inset-0 flex items-center justify-center"
        >
          <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-xl">
            {/* Cute Monkey Style from image */}
            {/* Body */}
            <path d="M60 140 Q100 160 140 140 L140 100 Q100 80 60 100 Z" fill="#5D4037" />
            {/* Head */}
            <circle cx="100" cy="80" r="45" fill="#5D4037" />
            {/* Face area */}
            <path d="M70 85 Q100 110 130 85 Q130 50 100 50 Q70 50 70 85" fill="#F7E9E1" />
            {/* Ears */}
            <circle cx="55" cy="80" r="12" fill="#5D4037" />
            <circle cx="145" cy="80" r="12" fill="#5D4037" />
            <circle cx="55" cy="80" r="6" fill="#F7E9E1" />
            <circle cx="145" cy="80" r="6" fill="#F7E9E1" />
            {/* Eyes */}
            <circle cx="88" cy="78" r="3" fill="#3E2723" />
            <circle cx="112" cy="78" r="3" fill="#3E2723" />
            {/* Mouth */}
            <path d="M92 92 Q100 98 108 92" stroke="#3E2723" strokeWidth="2" fill="none" strokeLinecap="round" />
            {/* Arms */}
            <path d="M60 110 Q30 130 40 160" stroke="#5D4037" strokeWidth="14" fill="none" strokeLinecap="round" />
            <path d="M140 110 Q170 130 160 160" stroke="#5D4037" strokeWidth="14" fill="none" strokeLinecap="round" />
            {/* Hands/Feet */}
            <circle cx="40" cy="165" r="8" fill="#F7E9E1" />
            <circle cx="160" cy="165" r="8" fill="#F7E9E1" />
          </svg>
        </motion.div>

        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="bg-climb-primary text-white px-6 py-2 rounded-full font-display font-bold uppercase tracking-wider flex items-center gap-2 text-sm">
            点击进入 <ChevronRight size={16} />
          </div>
        </div>
      </div>

      <div className="mt-8 font-mono text-[10px] opacity-40 uppercase text-center">
        点击这只猴子开始分析
      </div>
    </div>
  );
};

const VideoUpload = ({ onVideosReady }: { onVideosReady: (v1: VideoData, v2: VideoData) => void }) => {
  const [v1, setV1] = useState<VideoData | null>(null);
  const [v2, setV2] = useState<VideoData | null>(null);
  const [extracting, setExtracting] = useState(false);

  const extractFrames = async (file: File): Promise<string[]> => {
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.src = URL.createObjectURL(file);
      video.crossOrigin = 'anonymous';
      
      const frames: string[] = [];
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      video.onloadedmetadata = () => {
        canvas.width = 480;
        canvas.height = 270;
        const duration = video.duration;
        const captureTimes = [duration * 0.2, duration * 0.4, duration * 0.6, duration * 0.8];
        let currentIdx = 0;

        const capture = () => {
          if (currentIdx >= captureTimes.length) {
            resolve(frames);
            return;
          }
          video.currentTime = captureTimes[currentIdx];
        };

        video.onseeked = () => {
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            frames.push(canvas.toDataURL('image/jpeg', 0.7));
            currentIdx++;
            capture();
          }
        };
        capture();
      };
    });
  };

  const handleDrop = async (files: File[], index: number) => {
    const file = files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (index === 1) setV1({ file, url, frames: [] });
    else setV2({ file, url, frames: [] });
  };

  const handleCompare = async () => {
    if (!v1 || !v2) return;
    setExtracting(true);
    const f1 = await extractFrames(v1.file);
    const f2 = await extractFrames(v2.file);
    onVideosReady({ ...v1, frames: f1 }, { ...v2, frames: f2 });
  };

  return (
    <div className="h-full flex flex-col p-6">
      <header className="mb-8">
        <h2 className="font-display text-3xl font-bold uppercase tracking-tighter">上传视频</h2>
        <p className="font-mono text-[10px] opacity-50 uppercase mt-1">对比两段攀爬尝试进行技术分析</p>
      </header>

      <div className="flex-1 space-y-6">
        {[1, 2].map((i) => (
          <div key={i} className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-mono text-[10px] uppercase opacity-60">尝试 {i === 1 ? 'A' : 'B'}</span>
              {(i === 1 ? v1 : v2) && <span className="text-emerald-600 text-[10px] font-bold uppercase">已就绪</span>}
            </div>
            <DropzoneBox onDrop={(files) => handleDrop(files, i)} videoUrl={i === 1 ? v1?.url : v2?.url} />
          </div>
        ))}
      </div>

      <div className="mt-8">
        <button
          disabled={!v1 || !v2 || extracting}
          onClick={handleCompare}
          className={cn(
            "w-full group relative py-4 bg-climb-dark text-white rounded-2xl font-display font-bold uppercase tracking-widest overflow-hidden transition-all",
            (!v1 || !v2 || extracting) ? "opacity-30 cursor-not-allowed" : "active:scale-95"
          )}
        >
          <span className="relative z-10 flex items-center justify-center gap-3">
            {extracting ? "正在处理..." : "开始分析对比"}
            {!extracting && <ChevronRight size={18} />}
          </span>
        </button>
      </div>
    </div>
  );
};

const DropzoneBox = ({ onDrop, videoUrl }: { onDrop: (f: File[]) => void, videoUrl?: string }) => {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (acceptedFiles: File[]) => onDrop(acceptedFiles),
    accept: { 'video/mp4': ['.mp4'], 'video/quicktime': ['.mov'], 'video/x-msvideo': ['.avi'] },
    multiple: false
  } as any);

  return (
    <div 
      {...getRootProps()} 
      className={cn(
        "aspect-video border-2 border-dashed border-climb-dark/20 rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden relative bg-white/50",
        isDragActive && "border-climb-primary bg-climb-primary/5",
        videoUrl && "border-solid border-climb-dark"
      )}
    >
      <input {...getInputProps()} />
      {videoUrl ? (
        <video src={videoUrl} className="w-full h-full object-cover" muted loop onMouseOver={e => e.currentTarget.play()} onMouseOut={e => e.currentTarget.pause()} />
      ) : (
        <>
          <Upload className="w-8 h-8 opacity-20 mb-2" />
          <p className="font-mono text-[10px] uppercase opacity-40">拖拽或点击上传</p>
        </>
      )}
    </div>
  );
};

const AnalysisResultView = ({ v1, v2, result, onReset }: { v1: VideoData, v2: VideoData, result: AnalysisResult, onReset: () => void }) => {
  return (
    <div className="h-full bg-climb-bg text-climb-dark flex flex-col">
      <div className="flex-1 p-6 overflow-y-auto scrollbar-hide">
        <header className="mb-8 flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Activity className="text-climb-primary" size={16} />
              <span className="font-mono text-[10px] uppercase tracking-widest text-climb-primary">技术分析报告</span>
            </div>
            <h2 className="font-display text-3xl font-bold uppercase tracking-tighter">对比结果</h2>
          </div>
          <div className="flex gap-2">
            <button onClick={onReset} className="p-2 border border-climb-dark/20 hover:bg-climb-dark/5 transition-colors rounded-full">
              <Home size={16} />
            </button>
            <button onClick={onReset} className="p-2 border border-climb-dark/20 hover:bg-climb-dark/5 transition-colors rounded-full">
              <RefreshCw size={16} />
            </button>
          </div>
        </header>

        <div className="space-y-6">
          {/* Scores */}
          <div className="bg-white border border-climb-dark/5 p-5 rounded-2xl shadow-sm">
            <h3 className="font-display text-sm font-bold uppercase mb-4 flex items-center gap-2">
              <BarChart3 size={16} /> 相似度指标
            </h3>
            <div className="space-y-4">
              <ScoreBar label="手抓岩点" score={result.scores.hands} />
              <ScoreBar label="手臂动作" score={result.scores.arms} />
              <ScoreBar label="核心稳定" score={result.scores.core} />
              <ScoreBar label="腿部发力" score={result.scores.legs} />
              <ScoreBar label="脚法技术" score={result.scores.feet} />
            </div>
          </div>

          {/* Coach Advice */}
          <div className="bg-climb-primary p-5 rounded-2xl text-white shadow-md">
            <h3 className="font-display text-sm font-bold uppercase mb-2 flex items-center gap-2">
              <Info size={16} /> 教练建议
            </h3>
            <p className="font-sans text-xs leading-relaxed opacity-90">
              {result.advice}
            </p>
          </div>

          {/* Videos */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="font-mono text-[8px] uppercase opacity-50">尝试 A</span>
              <div className="aspect-video rounded-lg overflow-hidden border border-climb-dark/10">
                <video src={v1.url} className="w-full h-full object-cover" muted loop autoPlay />
              </div>
            </div>
            <div className="space-y-1">
              <span className="font-mono text-[8px] uppercase opacity-50">尝试 B</span>
              <div className="aspect-video rounded-lg overflow-hidden border border-climb-dark/10">
                <video src={v2.url} className="w-full h-full object-cover" muted loop autoPlay />
              </div>
            </div>
          </div>

          {/* Critical Frame */}
          <div className="bg-white border border-climb-dark/5 p-5 rounded-2xl shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-display text-sm font-bold uppercase flex items-center gap-2">
                <ZoomIn className="text-climb-primary" size={16} /> 关键差异点 (慢动作回放)
              </h3>
              <span className="font-mono text-[8px] bg-climb-bg px-2 py-0.5 rounded uppercase">帧对 #{result.dissimilarFrameIndex + 1}</span>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="relative aspect-video rounded-xl overflow-hidden border border-climb-dark/10">
                <video 
                  src={v1.url} 
                  className="w-full h-full object-cover" 
                  autoPlay 
                  muted 
                  loop 
                  onLoadedMetadata={(e) => {
                    const video = e.currentTarget;
                    const duration = video.duration;
                    const startTime = duration * (0.2 * (result.dissimilarFrameIndex + 1)) - 1;
                    video.currentTime = Math.max(0, startTime);
                    video.playbackRate = 0.5;
                  }}
                />
                <div className="absolute top-1 left-1 bg-black/40 px-1.5 py-0.5 rounded text-[8px] font-mono uppercase text-white">尝试 A</div>
              </div>
              <motion.div 
                animate={{ scale: [1, 1.02, 1] }}
                transition={{ duration: 3, repeat: Infinity }}
                className="relative aspect-video rounded-xl overflow-hidden border-2 border-climb-primary"
              >
                <video 
                  src={v2.url} 
                  className="w-full h-full object-cover" 
                  autoPlay 
                  muted 
                  loop 
                  onLoadedMetadata={(e) => {
                    const video = e.currentTarget;
                    const duration = video.duration;
                    const startTime = duration * (0.2 * (result.dissimilarFrameIndex + 1)) - 1;
                    video.currentTime = Math.max(0, startTime);
                    video.playbackRate = 0.5;
                  }}
                />
                <div className="absolute bottom-1 right-1 bg-climb-primary px-1.5 py-0.5 rounded text-[8px] font-mono uppercase text-white">差异</div>
              </motion.div>
            </div>

            <div className="mt-4 p-3 bg-climb-bg/50 rounded-lg border border-climb-dark/5">
              <p className="font-mono text-[10px] leading-relaxed text-climb-dark/70 italic">
                "{result.summary}"
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ScoreBar = ({ label, score }: { label: string, score: number }) => (
  <div className="space-y-1.5">
    <div className="flex justify-between items-end">
      <span className="font-mono text-[10px] uppercase opacity-60">{label}</span>
      <span className="font-display font-bold text-sm">{score}%</span>
    </div>
    <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden">
      <motion.div 
        initial={{ width: 0 }}
        animate={{ width: `${score}%` }}
        transition={{ duration: 1, ease: "easeOut" }}
        className={cn(
          "h-full rounded-full",
          score > 80 ? "bg-emerald-500" : score > 50 ? "bg-climb-primary" : "bg-red-500"
        )}
      />
    </div>
  </div>
);

// --- Main App ---

export default function App() {
  const [state, setState] = useState<AppState>('landing');
  const [v1, setV1] = useState<VideoData | null>(null);
  const [v2, setV2] = useState<VideoData | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  const handleVideosReady = async (video1: VideoData, video2: VideoData) => {
    setV1(video1);
    setV2(video2);
    setState('analyzing');
    const analysis = await analyzeClimbingFrames(video1.frames, video2.frames);
    setResult(analysis);
    setState('result');
  };

  return (
    <IPhoneContainer>
      <AnimatePresence mode="wait">
        {state === 'landing' && (
          <motion.div key="landing" className="h-full" exit={{ opacity: 0, scale: 1.1 }} transition={{ duration: 0.5 }}>
            <LandingPage onEnter={() => setState('upload')} />
          </motion.div>
        )}

        {state === 'upload' && (
          <motion.div key="upload" className="h-full" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <VideoUpload onVideosReady={handleVideosReady} />
          </motion.div>
        )}

        {state === 'analyzing' && (
          <motion.div key="analyzing" className="h-full flex flex-col items-center justify-center bg-climb-dark text-white p-6 text-center">
            <div className="relative w-20 h-20 mb-6">
              <motion.div 
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 border-4 border-climb-primary border-t-transparent rounded-full"
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <Activity className="text-climb-primary animate-pulse" size={30} />
              </div>
            </div>
            <h3 className="font-display text-xl font-bold uppercase tracking-widest mb-2">正在分析生物识别</h3>
            <p className="font-mono text-[10px] opacity-40 uppercase">提取关键帧并计算相似度向量...</p>
          </motion.div>
        )}

        {state === 'result' && v1 && v2 && result && (
          <motion.div key="result" className="h-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <AnalysisResultView v1={v1} v2={v2} result={result} onReset={() => setState('landing')} />
          </motion.div>
        )}
      </AnimatePresence>
    </IPhoneContainer>
  );
}
