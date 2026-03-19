/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Move, 
  FlipHorizontal, 
  RotateCw, 
  RefreshCcw,
  ChevronRight,
  Info,
  MousePointer2,
  Target,
  ArrowRightLeft,
  Trophy,
  BookOpen,
  Layers,
  CircleDot
} from 'lucide-react';

// --- Types ---

type Point = { x: number; y: number };
type TransformationType = 'translation' | 'reflection' | 'rotation' | 'symmetry' | 'practice';
type ReflectionAxis = 'x' | 'y' | 'y=x' | 'y=-x' | 'custom';

interface Shape {
  points: Point[];
  color: string;
  name?: string;
}

interface Challenge {
  id: number;
  title: string;
  instruction: string;
  type: TransformationType;
  startShape: Shape;
  targetPoints: Point[];
  initialParams: any;
}

// --- Constants ---

const GRID_SIZE = 30;
const VIEW_SIZE = 540;
const CENTER = VIEW_SIZE / 2;

// --- Helper Functions ---

const toScreen = (p: Point): Point => ({
  x: CENTER + p.x * GRID_SIZE,
  y: CENTER - p.y * GRID_SIZE
});

const fromScreen = (p: Point): Point => ({
  x: Math.round((p.x - CENTER) / GRID_SIZE),
  y: Math.round((CENTER - p.y) / GRID_SIZE)
});

const getDistance = (p1: Point, p2: Point) => Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));

// --- Components ---

const VectorNotation: React.FC<{ x: number, y: number, color?: string }> = ({ x, y, color = "currentColor" }) => (
  <div className="inline-flex items-center gap-2 font-mono font-bold" style={{ color }}>
    <span className="text-2xl font-light text-stone-300">(</span>
    <div className="flex flex-col items-center leading-none text-xl">
      <span>{x}</span>
      <span>{y}</span>
    </div>
    <span className="text-2xl font-light text-stone-300">)</span>
  </div>
);

const CoordinatePlane: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const lines = [];
  const range = Math.floor(VIEW_SIZE / GRID_SIZE / 2);

  for (let i = -range; i <= range; i++) {
    const pos = CENTER + i * GRID_SIZE;
    lines.push(
      <line 
        key={`v-${i}`} 
        x1={pos} y1={0} x2={pos} y2={VIEW_SIZE} 
        stroke={i === 0 ? "#141414" : "#f1f1f1"} 
        strokeWidth={i === 0 ? 2 : 1} 
      />
    );
    lines.push(
      <line 
        key={`h-${i}`} 
        x1={0} y1={pos} x2={VIEW_SIZE} y2={pos} 
        stroke={i === 0 ? "#141414" : "#f1f1f1"} 
        strokeWidth={i === 0 ? 2 : 1} 
      />
    );

    if (i !== 0 && i % 2 === 0) {
      lines.push(
        <text key={`lx-${i}`} x={pos} y={CENTER + 15} fontSize="10" textAnchor="middle" className="fill-stone-300 font-mono select-none">{i}</text>
      );
      lines.push(
        <text key={`ly-${i}`} x={CENTER - 15} y={pos + 5} fontSize="10" textAnchor="end" className="fill-stone-300 font-mono select-none">{i}</text>
      );
    }
  }

  return (
    <svg width={VIEW_SIZE} height={VIEW_SIZE} className="bg-white border-2 border-stone-100 shadow-sm rounded-3xl overflow-hidden cursor-crosshair">
      {lines}
      {children}
    </svg>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState<TransformationType>('translation');
  const [originalShape, setOriginalShape] = useState<Shape>({
    points: [{ x: 1, y: 1 }, { x: 4, y: 1 }, { x: 1, y: 4 }],
    color: '#3b82f6'
  });
  
  // Transformation parameters
  const [translation, setTranslation] = useState<Point>({ x: 3, y: 2 });
  const [reflectionAxis, setReflectionAxis] = useState<ReflectionAxis>('y');
  const [customReflection, setCustomReflection] = useState<{ type: 'v' | 'h', value: number }>({ type: 'v', value: 0 });
  const [rotationAngle, setRotationAngle] = useState<number>(90);
  const [rotationCenter, setRotationCenter] = useState<Point>({ x: 0, y: 0 });

  // Symmetry Mode State
  const [symmetryShapeType, setSymmetryShapeType] = useState<'square' | 'triangle' | 'hexagon'>('square');
  const [symmetryAngle, setSymmetryAngle] = useState(0);
  const [showSymmetryLines, setShowSymmetryLines] = useState(false);

  // Practice Mode State
  const [currentChallengeIdx, setCurrentChallengeIdx] = useState(0);
  const [showSuccess, setShowSuccess] = useState(false);

  const challenges: Challenge[] = useMemo(() => [
    {
      id: 1,
      title: "基础平移 (Translation)",
      instruction: "将三角形向右平移 6 个单位，向上平移 4 个单位。观察 (x, y) 坐标的变化。",
      type: 'translation',
      startShape: { points: [{ x: -7, y: -6 }, { x: -4, y: -6 }, { x: -7, y: -3 }], color: '#3b82f6' },
      targetPoints: [{ x: -1, y: -2 }, { x: 2, y: -2 }, { x: -1, y: 1 }],
      initialParams: { x: 0, y: 0 }
    },
    {
      id: 2,
      title: "垂直反射 (Reflection x=k)",
      instruction: "拖动绿色虚线（反射轴），使其位于 x = 1 的位置。观察物体与像的距离。",
      type: 'reflection',
      startShape: { points: [{ x: -4, y: 1 }, { x: -1, y: 1 }, { x: -4, y: 4 }], color: '#3b82f6' },
      targetPoints: [{ x: 6, y: 1 }, { x: 3, y: 1 }, { x: 6, y: 4 }],
      initialParams: { axis: 'custom', custom: { type: 'v', value: -2 } }
    },
    {
      id: 3,
      title: "绕原点旋转 (Rotation)",
      instruction: "绕原点 (0,0) 顺时针旋转 180°。提示：180° 旋转后的坐标为 (-x, -y)。",
      type: 'rotation',
      startShape: { points: [{ x: 2, y: 2 }, { x: 5, y: 2 }, { x: 2, y: 4 }], color: '#3b82f6' },
      targetPoints: [{ x: -2, y: -2 }, { x: -5, y: -2 }, { x: -2, y: -4 }],
      initialParams: { angle: 0, center: { x: 0, y: 0 } }
    },
    {
      id: 4,
      title: "水平反射 (Reflection y=k)",
      instruction: "将图形关于直线 y = -1 进行反射。注意 y 坐标的变化规律。",
      type: 'reflection',
      startShape: { points: [{ x: 1, y: 2 }, { x: 4, y: 2 }, { x: 1, y: 5 }], color: '#3b82f6' },
      targetPoints: [{ x: 1, y: -4 }, { x: 4, y: -4 }, { x: 1, y: -7 }],
      initialParams: { axis: 'custom', custom: { type: 'h', value: 1 } }
    },
    {
      id: 5,
      title: "组合平移 (Complex Translation)",
      instruction: "将图形平移到第二象限。目标向量为 (-8, 5)。",
      type: 'translation',
      startShape: { points: [{ x: 2, y: -6 }, { x: 5, y: -6 }, { x: 2, y: -3 }], color: '#3b82f6' },
      targetPoints: [{ x: -6, y: -1 }, { x: -3, y: -1 }, { x: -6, y: 2 }],
      initialParams: { x: 0, y: 0 }
    },
    {
      id: 6,
      title: "非原点旋转 (Rotation)",
      instruction: "绕点 (1, 1) 顺时针旋转 90°。拖动橙色圆点来改变旋转中心。",
      type: 'rotation',
      startShape: { points: [{ x: 3, y: 1 }, { x: 5, y: 1 }, { x: 3, y: 4 }], color: '#3b82f6' },
      targetPoints: [{ x: 1, y: -1 }, { x: 1, y: -3 }, { x: 4, y: -1 }],
      initialParams: { angle: 0, center: { x: -2, y: -2 } }
    }
  ], []);

  const [isDragging, setIsDragging] = useState(false);
  const [dragTarget, setDragTarget] = useState<'shape' | 'translation' | 'rotation-center' | 'rotation-handle' | 'reflection-line' | null>(null);

  // Calculate transformed shape (The "Image")
  const transformedShape = useMemo(() => {
    let newPoints = [...originalShape.points];

    if (activeTab === 'translation' || (activeTab === 'practice' && challenges[currentChallengeIdx].type === 'translation')) {
      newPoints = newPoints.map(p => ({
        x: p.x + translation.x,
        y: p.y + translation.y
      }));
    } else if (activeTab === 'reflection' || (activeTab === 'practice' && challenges[currentChallengeIdx].type === 'reflection')) {
      newPoints = newPoints.map(p => {
        if (reflectionAxis === 'x') return { x: p.x, y: -p.y };
        if (reflectionAxis === 'y') return { x: -p.x, y: p.y };
        if (reflectionAxis === 'y=x') return { x: p.y, y: p.x };
        if (reflectionAxis === 'y=-x') return { x: -p.y, y: -p.x };
        if (reflectionAxis === 'custom') {
          if (customReflection.type === 'v') return { x: 2 * customReflection.value - p.x, y: p.y };
          if (customReflection.type === 'h') return { x: p.x, y: 2 * customReflection.value - p.y };
        }
        return p;
      });
    } else if (activeTab === 'rotation' || (activeTab === 'practice' && challenges[currentChallengeIdx].type === 'rotation')) {
      const rad = (rotationAngle * Math.PI) / 180;
      newPoints = newPoints.map(p => {
        const tx = p.x - rotationCenter.x;
        const ty = p.y - rotationCenter.y;
        const rx = tx * Math.cos(rad) + ty * Math.sin(rad); // Clockwise for screen coords usually, but let's stick to standard math
        const ry = -tx * Math.sin(rad) + ty * Math.cos(rad);
        // Wait, standard math rotation is counter-clockwise. 
        // Let's use standard: x' = x cos θ - y sin θ, y' = x sin θ + y cos θ
        const radCCW = (-rotationAngle * Math.PI) / 180;
        const rxCCW = tx * Math.cos(radCCW) - ty * Math.sin(radCCW);
        const ryCCW = tx * Math.sin(radCCW) + ty * Math.cos(radCCW);
        
        return {
          x: Math.round(rxCCW + rotationCenter.x),
          y: Math.round(ryCCW + rotationCenter.y)
        };
      });
    }

    return { ...originalShape, points: newPoints, color: '#ef4444' };
  }, [originalShape, activeTab, translation, reflectionAxis, customReflection, rotationAngle, rotationCenter, currentChallengeIdx, challenges]);

  // Check for success in practice mode
  useEffect(() => {
    if (activeTab === 'practice') {
      const target = challenges[currentChallengeIdx].targetPoints;
      const current = transformedShape.points;
      const isMatch = target.every((tp, i) => 
        Math.abs(tp.x - current[i].x) < 0.1 && Math.abs(tp.y - current[i].y) < 0.1
      );
      if (isMatch) setShowSuccess(true);
      else setShowSuccess(false);
    }
  }, [transformedShape, activeTab, currentChallengeIdx, challenges]);

  // Handle mode changes
  useEffect(() => {
    if (activeTab === 'practice') {
      const challenge = challenges[currentChallengeIdx];
      setOriginalShape(challenge.startShape);
      if (challenge.type === 'translation') setTranslation(challenge.initialParams);
      if (challenge.type === 'reflection') {
        setReflectionAxis(challenge.initialParams.axis);
        setCustomReflection(challenge.initialParams.custom);
      }
      if (challenge.type === 'rotation') {
        setRotationAngle(challenge.initialParams.angle);
        setRotationCenter(challenge.initialParams.center);
      }
    }
  }, [activeTab, currentChallengeIdx, challenges]);

  // Rotational Symmetry Logic
  const symmetryShapePoints = useMemo(() => {
    if (symmetryShapeType === 'square') {
      return [{ x: -2, y: 2 }, { x: 2, y: 2 }, { x: 2, y: -2 }, { x: -2, y: -2 }];
    } else if (symmetryShapeType === 'triangle') {
      return [{ x: 0, y: 2.3 }, { x: 2, y: -1.15 }, { x: -2, y: -1.15 }];
    } else { // hexagon
      return [
        { x: 0, y: 2 }, { x: 1.73, y: 1 }, { x: 1.73, y: -1 },
        { x: 0, y: -2 }, { x: -1.73, y: -1 }, { x: -1.73, y: 1 }
      ];
    }
  }, [symmetryShapeType]);

  const rotatedSymmetryPoints = useMemo(() => {
    const rad = (symmetryAngle * Math.PI) / 180;
    return symmetryShapePoints.map(p => ({
      x: p.x * Math.cos(rad) - p.y * Math.sin(rad),
      y: p.x * Math.sin(rad) + p.y * Math.cos(rad)
    }));
  }, [symmetryShapePoints, symmetryAngle]);

  // Symmetry Lines Logic
  const symmetryLines = useMemo(() => {
    if (symmetryShapeType === 'square') {
      return [
        { x1: 0, y1: -3, x2: 0, y2: 3 }, // Vertical
        { x1: -3, y1: 0, x2: 3, y2: 0 }, // Horizontal
        { x1: -2.5, y1: -2.5, x2: 2.5, y2: 2.5 }, // Diagonal
        { x1: -2.5, y1: 2.5, x2: 2.5, y2: -2.5 }, // Diagonal
      ];
    } else if (symmetryShapeType === 'triangle') {
      return [
        { x1: 0, y1: -2, x2: 0, y2: 3 },
        { x1: -2, y1: 1.15, x2: 2, y2: -1.15 },
        { x1: 2, y1: 1.15, x2: -2, y2: -1.15 },
      ];
    } else { // Hexagon
      return [
        { x1: 0, y1: -3, x2: 0, y2: 3 },
        { x1: -2.6, y1: -1.5, x2: 2.6, y2: 1.5 },
        { x1: -2.6, y1: 1.5, x2: 2.6, y2: -1.5 },
        { x1: -1.73, y1: -3, x2: 1.73, y2: 3 },
        { x1: 1.73, y1: -3, x2: -1.73, y2: 3 },
        { x1: -3, y1: 0, x2: 3, y2: 0 },
      ];
    }
  }, [symmetryShapeType]);

  const handleReset = () => {
    setOriginalShape({
      points: [{ x: 1, y: 1 }, { x: 4, y: 1 }, { x: 1, y: 4 }],
      color: '#3b82f6'
    });
    setTranslation({ x: 3, y: 2 });
    setRotationAngle(90);
    setRotationCenter({ x: 0, y: 0 });
    setReflectionAxis('y');
    setSymmetryAngle(0);
    setShowSymmetryLines(false);
  };

  const handleMouseDown = useCallback((target: typeof dragTarget) => {
    setIsDragging(true);
    setDragTarget(target);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isDragging || !dragTarget) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const gridPos = fromScreen({ x, y });

    if (dragTarget === 'shape') {
      const dx = gridPos.x - originalShape.points[0].x;
      const dy = gridPos.y - originalShape.points[0].y;
      setOriginalShape(prev => ({
        ...prev,
        points: prev.points.map(p => ({ x: p.x + dx, y: p.y + dy }))
      }));
    } else if (dragTarget === 'translation') {
      setTranslation({
        x: gridPos.x - originalShape.points[0].x,
        y: gridPos.y - originalShape.points[0].y
      });
    } else if (dragTarget === 'rotation-center') {
      setRotationCenter(gridPos);
    } else if (dragTarget === 'rotation-handle') {
      const dx = gridPos.x - rotationCenter.x;
      const dy = gridPos.y - rotationCenter.y;
      let angle = Math.atan2(dy, dx) * (180 / Math.PI);
      const snappedAngle = Math.round(angle / 90) * 90;
      setRotationAngle(((snappedAngle % 360) + 360) % 360);
    } else if (dragTarget === 'reflection-line') {
      setCustomReflection(prev => ({ ...prev, value: customReflection.type === 'v' ? gridPos.x : gridPos.y }));
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDragTarget(null);
  };

  const renderShape = (shape: Shape, isOriginal: boolean) => {
    const pointsStr = shape.points.map(p => {
      const s = toScreen(p);
      return `${s.x},${s.y}`;
    }).join(' ');

    return (
      <g key={isOriginal ? 'orig' : 'trans'}>
        <polygon 
          points={pointsStr} 
          fill={shape.color} 
          fillOpacity={isOriginal ? 0.1 : 0.4}
          stroke={shape.color}
          strokeWidth="3"
          strokeDasharray={isOriginal ? "8 4" : "0"}
          className={isOriginal ? "cursor-move" : ""}
          onMouseDown={() => isOriginal && handleMouseDown('shape')}
        />
        {shape.points.map((p, i) => {
          const s = toScreen(p);
          return (
            <g key={i}>
              <circle cx={s.x} cy={s.y} r="5" fill={shape.color} />
              <text x={s.x + 10} y={s.y - 10} fontSize="14" className="font-mono font-bold select-none" fill={shape.color}>
                {String.fromCharCode(65 + i)}{isOriginal ? '' : "'"}
              </text>
            </g>
          );
        })}
        
        {!isOriginal && (activeTab === 'translation' || (activeTab === 'practice' && challenges[currentChallengeIdx].type === 'translation')) && (
          <circle 
            cx={toScreen(transformedShape.points[0]).x} 
            cy={toScreen(transformedShape.points[0]).y} 
            r="15" 
            fill="#ef4444" 
            fillOpacity="0.2"
            stroke="#ef4444"
            strokeWidth="2"
            className="cursor-move animate-pulse"
            onMouseDown={() => handleMouseDown('translation')}
          />
        )}

        {!isOriginal && (activeTab === 'rotation' || (activeTab === 'practice' && challenges[currentChallengeIdx].type === 'rotation')) && (
          <g 
            className="cursor-pointer"
            onMouseDown={() => handleMouseDown('rotation-handle')}
          >
            <circle 
              cx={toScreen(transformedShape.points[0]).x} 
              cy={toScreen(transformedShape.points[0]).y} 
              r="18" 
              fill="#ef4444" 
              fillOpacity="0.2"
              stroke="#ef4444"
              strokeWidth="2"
              className="animate-pulse"
            />
            <path 
              d="M -10 -10 A 15 15 0 1 1 10 -10" 
              transform={`translate(${toScreen(transformedShape.points[0]).x}, ${toScreen(transformedShape.points[0]).y})`}
              fill="none" stroke="#ef4444" strokeWidth="3" strokeLinecap="round"
            />
          </g>
        )}
      </g>
    );
  };

  return (
    <div className="min-h-screen bg-[#FDFDFB] text-[#1C1917] font-sans p-4 md:p-8">
      <header className="max-w-7xl mx-auto mb-12 flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-stone-100 pb-8">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-stone-900 rounded-2xl flex items-center justify-center text-white font-serif italic text-3xl shadow-lg">11</div>
          <div>
            <h1 className="text-4xl font-serif italic font-medium tracking-tight text-stone-900">全等变换 (Isometric Transformations)</h1>
            <p className="text-stone-400 mt-1 text-sm font-medium uppercase tracking-widest">Chapter 11 · Interactive Learning Lab</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={handleReset}
            className="flex items-center gap-2 px-6 py-3 bg-white border-2 border-stone-200 rounded-2xl hover:border-stone-400 transition-all text-xs font-bold shadow-sm active:scale-95 uppercase tracking-widest"
          >
            <RefreshCcw size={16} /> 重置实验
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto grid grid-cols-1 xl:grid-cols-12 gap-12">
        {/* Sidebar Controls */}
        <div className="xl:col-span-4 space-y-8">
          {/* Mode Selector */}
          <div className="flex p-1.5 bg-stone-100 rounded-[2rem] shadow-inner">
            {(['translation', 'reflection', 'rotation', 'symmetry', 'practice'] as const).map((type) => (
              <button
                key={type}
                onClick={() => setActiveTab(type)}
                className={`flex-1 py-4 rounded-[1.5rem] text-[10px] font-bold transition-all flex flex-col items-center gap-2 uppercase tracking-tighter ${
                  activeTab === type 
                    ? "bg-white shadow-md text-stone-900 scale-105" 
                    : "text-stone-400 hover:text-stone-600"
                }`}
              >
                {type === 'translation' && <Move size={20} />}
                {type === 'reflection' && <FlipHorizontal size={20} />}
                {type === 'rotation' && <RotateCw size={20} />}
                {type === 'symmetry' && <CircleDot size={20} />}
                {type === 'practice' && <Trophy size={20} />}
                <span>{type === 'translation' ? '平移' : type === 'reflection' ? '反射' : type === 'rotation' ? '旋转' : type === 'symmetry' ? '对称' : '练习'}</span>
              </button>
            ))}
          </div>

          {/* Contextual Controls */}
          <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-stone-100 min-h-[400px] flex flex-col">
            <AnimatePresence mode="wait">
              {activeTab === 'translation' && (
                <motion.div key="trans" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6 flex-1">
                  <div className="flex items-center gap-4 text-blue-600">
                    <div className="p-3 bg-blue-50 rounded-2xl"><Move size={24} /></div>
                    <h3 className="font-serif italic text-2xl">平移 (Translation)</h3>
                  </div>
                  <div className="p-6 bg-stone-50 rounded-3xl border border-stone-100 space-y-4">
                    <p className="text-stone-500 text-sm leading-relaxed">
                      平移是图形在平面上沿相同方向移动相同距离。图形的形状、大小和<span className="text-stone-900 font-bold">方向</span>保持不变。
                    </p>
                    <div className="bg-white p-4 rounded-2xl border border-stone-100">
                      <div className="text-[10px] uppercase font-bold text-stone-400 mb-2">平移向量 (Translation Vector)</div>
                      <div className="flex items-center gap-4">
                        <VectorNotation x={translation.x} y={translation.y} color="#2563eb" />
                        <div className="text-xs text-stone-400 italic leading-tight">
                          向{translation.x >= 0 ? '右' : '左'} {Math.abs(translation.x)} 单位<br/>
                          向{translation.y >= 0 ? '上' : '下'} {Math.abs(translation.y)} 单位
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'reflection' && (
                <motion.div key="refl" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6 flex-1">
                  <div className="flex items-center gap-4 text-emerald-600">
                    <div className="p-3 bg-emerald-50 rounded-2xl"><FlipHorizontal size={24} /></div>
                    <h3 className="font-serif italic text-2xl">反射 (Reflection)</h3>
                  </div>
                  <p className="text-stone-500 text-sm">
                    反射是图形关于一条直线（反射轴）的镜像。图形的形状和大小不变，但<span className="text-stone-900 font-bold">方向相反</span>。
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {(['x', 'y', 'y=x', 'y=-x', 'custom'] as const).map((axis) => (
                      <button 
                        key={axis}
                        onClick={() => setReflectionAxis(axis)}
                        className={`py-4 rounded-2xl border-2 transition-all font-bold text-sm ${
                          reflectionAxis === axis ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-stone-100 text-stone-400 hover:border-stone-200"
                        }`}
                      >
                        {axis === 'x' ? 'X 轴 (y=0)' : axis === 'y' ? 'Y 轴 (x=0)' : axis === 'custom' ? '自定义轴' : `直线 ${axis}`}
                      </button>
                    ))}
                  </div>
                  {reflectionAxis === 'custom' && (
                    <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 space-y-4">
                      <div className="flex gap-2">
                        <button 
                          onClick={() => setCustomReflection(p => ({ ...p, type: 'v' }))}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold ${customReflection.type === 'v' ? 'bg-emerald-600 text-white' : 'bg-white text-stone-400'}`}
                        >
                          垂直 (x=k)
                        </button>
                        <button 
                          onClick={() => setCustomReflection(p => ({ ...p, type: 'h' }))}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold ${customReflection.type === 'h' ? 'bg-emerald-600 text-white' : 'bg-white text-stone-400'}`}
                        >
                          水平 (y=k)
                        </button>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-emerald-600">{customReflection.type === 'v' ? 'x' : 'y'} = {customReflection.value}</span>
                        <input 
                          type="range" min="-8" max="8" step="1" value={customReflection.value}
                          onChange={(e) => setCustomReflection(p => ({ ...p, value: parseInt(e.target.value) }))}
                          className="w-2/3 accent-emerald-600"
                        />
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {activeTab === 'rotation' && (
                <motion.div key="rota" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6 flex-1">
                  <div className="flex items-center gap-4 text-orange-600">
                    <div className="p-3 bg-orange-50 rounded-2xl"><RotateCw size={24} /></div>
                    <h3 className="font-serif italic text-2xl">旋转 (Rotation)</h3>
                  </div>
                  <div className="space-y-4">
                    <p className="text-stone-500 text-sm">
                      旋转是图形绕固定点（旋转中心）转动一定角度。形状和大小不变。
                    </p>
                    <div className="p-6 bg-orange-50 rounded-3xl border border-orange-100">
                      <div className="flex justify-between items-end mb-2">
                        <span className="text-[10px] font-bold text-orange-400 uppercase tracking-widest">旋转角度</span>
                        <span className="text-4xl font-mono font-bold text-orange-600">{rotationAngle}°</span>
                      </div>
                      <div className="flex gap-2 mt-4">
                        {[90, 180, 270].map(angle => (
                          <button 
                            key={angle}
                            onClick={() => setRotationAngle(angle)}
                            className={`flex-1 py-2 rounded-xl text-xs font-bold border ${rotationAngle === angle ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-stone-400 border-stone-200'}`}
                          >
                            {angle}°
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'symmetry' && (
                <motion.div key="symm" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6 flex-1">
                  <div className="flex items-center gap-4 text-purple-600">
                    <div className="p-3 bg-purple-50 rounded-2xl"><CircleDot size={24} /></div>
                    <h3 className="font-serif italic text-2xl">旋转对称 (Rotational Symmetry)</h3>
                  </div>
                  <p className="text-stone-500 text-sm">
                    如果一个图形旋转小于 360° 后能与原图形重合，则称其具有旋转对称性。
                  </p>
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      {(['triangle', 'square', 'hexagon'] as const).map(type => (
                        <button 
                          key={type}
                          onClick={() => { setSymmetryShapeType(type); setSymmetryAngle(0); }}
                          className={`flex-1 py-3 rounded-2xl border-2 transition-all font-bold text-[10px] uppercase ${symmetryShapeType === type ? "border-purple-500 bg-purple-50 text-purple-700" : "border-stone-100 text-stone-400"}`}
                        >
                          {type === 'triangle' ? '三角形' : type === 'square' ? '正方形' : '六边形'}
                        </button>
                      ))}
                    </div>
                    <div className="p-6 bg-stone-50 rounded-3xl border border-stone-100">
                      <div className="flex justify-between items-end mb-4">
                        <span className="text-[10px] font-bold text-stone-400 uppercase">旋转角度</span>
                        <span className="text-3xl font-mono font-bold text-purple-600">{symmetryAngle}°</span>
                      </div>
                      <input 
                        type="range" min="0" max="360" step="1" value={symmetryAngle} 
                        onChange={(e) => setSymmetryAngle(parseInt(e.target.value))}
                        className="w-full accent-purple-600"
                      />
                    </div>
                    
                    <button 
                      onClick={() => setShowSymmetryLines(!showSymmetryLines)}
                      className={`w-full py-3 rounded-2xl border-2 transition-all font-bold text-xs uppercase flex items-center justify-center gap-2 ${showSymmetryLines ? "border-purple-500 bg-purple-50 text-purple-700" : "border-stone-100 text-stone-400"}`}
                    >
                      <Layers size={16} /> {showSymmetryLines ? '隐藏对称轴' : '显示对称轴'}
                    </button>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-4 bg-purple-900 text-white rounded-2xl shadow-lg text-center">
                        <div className="text-[10px] uppercase font-bold opacity-50 mb-1">旋转对称阶数</div>
                        <div className="text-2xl font-serif italic">
                          {symmetryShapeType === 'triangle' ? '3' : symmetryShapeType === 'square' ? '4' : '6'}
                        </div>
                      </div>
                      <div className="p-4 bg-purple-100 text-purple-900 rounded-2xl text-center">
                        <div className="text-[10px] uppercase font-bold opacity-50 mb-1">对称轴数量</div>
                        <div className="text-2xl font-serif italic">
                          {symmetryShapeType === 'triangle' ? '3' : symmetryShapeType === 'square' ? '4' : '6'}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
              {activeTab === 'practice' && (
                <motion.div key="prac" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6 flex-1">
                  <div className="flex items-center gap-4 text-amber-600">
                    <div className="p-3 bg-amber-50 rounded-2xl"><Trophy size={24} /></div>
                    <h3 className="font-serif italic text-2xl">挑战模式 (Challenge)</h3>
                  </div>
                  <div className="space-y-4">
                    <div className="p-4 bg-stone-50 rounded-2xl border border-stone-100">
                      <div className="text-[10px] font-bold text-stone-400 uppercase mb-2">关卡 {currentChallengeIdx + 1} / {challenges.length}</div>
                      <h4 className="font-bold text-stone-800 mb-2">{challenges[currentChallengeIdx].title}</h4>
                      <p className="text-xs text-stone-500 leading-relaxed">{challenges[currentChallengeIdx].instruction}</p>
                    </div>

                    {showSuccess ? (
                      <motion.div 
                        initial={{ scale: 0.8, opacity: 0 }} 
                        animate={{ scale: 1, opacity: 1 }}
                        className="p-6 bg-emerald-500 text-white rounded-3xl text-center shadow-lg"
                      >
                        <Trophy size={40} className="mx-auto mb-2" />
                        <div className="font-bold text-xl mb-1">太棒了！</div>
                        <p className="text-xs opacity-90 mb-4">你已成功完成此项全等变换。</p>
                        <button 
                          onClick={() => {
                            if (currentChallengeIdx < challenges.length - 1) {
                              setCurrentChallengeIdx(prev => prev + 1);
                              setShowSuccess(false);
                            } else {
                              setActiveTab('translation');
                            }
                          }}
                          className="w-full py-3 bg-white text-emerald-600 rounded-xl font-bold text-sm shadow-sm"
                        >
                          {currentChallengeIdx < challenges.length - 1 ? '下一关' : '完成所有挑战'}
                        </button>
                      </motion.div>
                    ) : (
                      <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100 flex items-center gap-3">
                        <Info size={16} className="text-amber-500" />
                        <p className="text-[10px] text-amber-700 font-medium">拖动图形或调整参数，使红色像与目标重合。</p>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mt-auto pt-8 border-t border-stone-100">
              <div className="flex items-center gap-2 text-stone-400 mb-2">
                <Layers size={14} />
                <span className="text-[10px] font-bold uppercase tracking-widest">全等性质 (Isometry)</span>
              </div>
              <div className="text-xs text-stone-500 italic leading-relaxed">
                变换前后的图形是<span className="text-stone-900 font-bold">全等 (Congruent)</span>的：形状、大小完全相同。
              </div>
            </div>
          </div>
        </div>

        {/* Canvas Area */}
        <div className="xl:col-span-8 flex flex-col items-center justify-center bg-white rounded-[3rem] p-10 shadow-sm border border-stone-100 relative overflow-hidden">
          <div className="absolute top-8 left-10 flex items-center gap-3 text-stone-300">
            <MousePointer2 size={18} />
            <span className="text-xs uppercase font-bold tracking-widest">交互式数学画布</span>
          </div>
          
          <div onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp} className="relative select-none">
            <CoordinatePlane>
              {activeTab !== 'symmetry' && (
                <>
                  {/* Target Shape for Practice Mode */}
                  {activeTab === 'practice' && (
                    <polygon 
                      points={challenges[currentChallengeIdx].targetPoints.map(p => `${toScreen(p).x},${toScreen(p).y}`).join(' ')}
                      fill="#10b981" fillOpacity="0.1" stroke="#10b981" strokeWidth="2" strokeDasharray="5 5"
                    />
                  )}

                  {/* Reflection Axis */}
                  {(activeTab === 'reflection' || (activeTab === 'practice' && challenges[currentChallengeIdx].type === 'reflection')) && (
                    <g>
                      {reflectionAxis === 'x' && <line x1={0} y1={CENTER} x2={VIEW_SIZE} y2={CENTER} stroke="#10b981" strokeWidth="4" strokeDasharray="10 5" />}
                      {reflectionAxis === 'y' && <line x1={CENTER} y1={0} x2={CENTER} y2={VIEW_SIZE} stroke="#10b981" strokeWidth="4" strokeDasharray="10 5" />}
                      {reflectionAxis === 'y=x' && <line x1={0} y1={VIEW_SIZE} x2={VIEW_SIZE} y2={0} stroke="#10b981" strokeWidth="4" strokeDasharray="10 5" />}
                      {reflectionAxis === 'y=-x' && <line x1={0} y1={0} x2={VIEW_SIZE} y2={VIEW_SIZE} stroke="#10b981" strokeWidth="4" strokeDasharray="10 5" />}
                      {reflectionAxis === 'custom' && (
                        <g className="cursor-move" onMouseDown={() => handleMouseDown('reflection-line')}>
                          {customReflection.type === 'v' ? (
                            <line x1={toScreen({ x: customReflection.value, y: 0 }).x} y1={0} x2={toScreen({ x: customReflection.value, y: 0 }).x} y2={VIEW_SIZE} stroke="#10b981" strokeWidth="6" strokeDasharray="10 5" />
                          ) : (
                            <line x1={0} y1={toScreen({ x: 0, y: customReflection.value }).y} x2={VIEW_SIZE} y2={toScreen({ x: 0, y: customReflection.value }).y} stroke="#10b981" strokeWidth="6" strokeDasharray="10 5" />
                          )}
                          <rect 
                            x={customReflection.type === 'v' ? toScreen({ x: customReflection.value, y: 0 }).x - 10 : 0}
                            y={customReflection.type === 'h' ? toScreen({ x: 0, y: customReflection.value }).y - 10 : 0}
                            width={customReflection.type === 'v' ? 20 : VIEW_SIZE}
                            height={customReflection.type === 'h' ? 20 : VIEW_SIZE}
                            fill="transparent"
                          />
                        </g>
                      )}
                      {originalShape.points.map((p, i) => {
                        const s1 = toScreen(p);
                        const s2 = toScreen(transformedShape.points[i]);
                        return <line key={i} x1={s1.x} y1={s1.y} x2={s2.x} y2={s2.y} stroke="#10b981" strokeWidth="1" strokeDasharray="2 2" opacity="0.3" />;
                      })}
                    </g>
                  )}

                  {/* Rotation Center */}
                  {(activeTab === 'rotation' || (activeTab === 'practice' && challenges[currentChallengeIdx].type === 'rotation')) && (
                    <g>
                      {originalShape.points.map((p, i) => {
                        const s1 = toScreen(p);
                        const s2 = toScreen(transformedShape.points[i]);
                        const c = toScreen(rotationCenter);
                        const r = Math.sqrt(Math.pow(s1.x - c.x, 2) + Math.pow(s1.y - c.y, 2));
                        return <circle key={i} cx={c.x} cy={c.y} r={r} fill="none" stroke="#f97316" strokeWidth="1" strokeDasharray="4 4" opacity="0.15" />;
                      })}
                      <circle cx={toScreen(rotationCenter).x} cy={toScreen(rotationCenter).y} r="10" fill="#f97316" className="cursor-move hover:scale-125 transition-transform shadow-lg" onMouseDown={() => handleMouseDown('rotation-center')} />
                      <text x={toScreen(rotationCenter).x + 15} y={toScreen(rotationCenter).y + 5} className="fill-orange-600 font-bold text-xs">旋转中心 (Pusat Putaran)</text>
                    </g>
                  )}

                  {/* Translation Traces */}
                  {(activeTab === 'translation' || (activeTab === 'practice' && challenges[currentChallengeIdx].type === 'translation')) && (
                    <g>
                      {originalShape.points.map((p, i) => {
                        const s1 = toScreen(p);
                        const s2 = toScreen(transformedShape.points[i]);
                        return <line key={i} x1={s1.x} y1={s1.y} x2={s2.x} y2={s2.y} stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="5 5" opacity="0.2" />;
                      })}
                    </g>
                  )}

                  {renderShape(originalShape, true)}
                  {renderShape(transformedShape, false)}
                </>
              )}
              {activeTab === 'symmetry' && (
                <g>
                  {/* Rotational Symmetry Visualization */}
                  <polygon 
                    points={symmetryShapePoints.map(p => `${toScreen(p).x},${toScreen(p).y}`).join(' ')} 
                    fill="#a855f7" fillOpacity="0.1" stroke="#a855f7" strokeWidth="2" strokeDasharray="4 4"
                  />
                  <polygon 
                    points={rotatedSymmetryPoints.map(p => `${toScreen(p).x},${toScreen(p).y}`).join(' ')} 
                    fill="#a855f7" fillOpacity="0.4" stroke="#a855f7" strokeWidth="3"
                  />
                  
                  {showSymmetryLines && symmetryLines.map((line, i) => {
                    const s1 = toScreen({ x: line.x1, y: line.y1 });
                    const s2 = toScreen({ x: line.x2, y: line.y2 });
                    return (
                      <line 
                        key={i} 
                        x1={s1.x} y1={s1.y} x2={s2.x} y2={s2.y} 
                        stroke="#a855f7" strokeWidth="2" strokeDasharray="8 4" opacity="0.6"
                      />
                    );
                  })}
                  
                  <circle cx={CENTER} cy={CENTER} r="6" fill="#a855f7" />
                  <text x={CENTER + 10} y={CENTER - 10} className="fill-purple-600 font-bold text-[10px] uppercase">旋转中心</text>
                </g>
              )}
            </CoordinatePlane>
          </div>

          {/* Labels & Legend */}
          <div className="mt-10 flex flex-wrap justify-center gap-10">
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 rounded-lg bg-blue-500/10 border-2 border-dashed border-blue-500"></div>
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">物体 (Object)</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 rounded-lg bg-red-500/40 border-2 border-red-500"></div>
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">像 (Image)</span>
            </div>
            {activeTab !== 'symmetry' && (
              <div className="flex items-center gap-3 bg-stone-50 px-4 py-2 rounded-full border border-stone-100">
                <Trophy size={14} className="text-amber-500" />
                <span className="text-[10px] font-bold text-stone-600 uppercase tracking-widest">
                  全等性验证: <span className="text-emerald-600">通过 (Congruent)</span>
                </span>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="max-w-7xl mx-auto mt-20 pb-12 grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-stone-100 pt-12">
        <div className="space-y-3">
          <h4 className="font-serif italic text-xl text-stone-800">学习要点 (Learning Points)</h4>
          <ul className="text-xs text-stone-400 space-y-2">
            <li>• 全等变换 (Isometry) 保持图形的形状和大小不变。</li>
            <li>• 平移由向量决定，所有点移动的方向和距离都相同。</li>
            <li>• 反射轴是连接物体与像对应点连线的垂直平分线。</li>
            <li>• 旋转由旋转中心、旋转角度和旋转方向决定。</li>
          </ul>
        </div>
        <div className="flex items-center justify-center">
          <div className="px-6 py-3 bg-stone-900 text-white rounded-2xl text-[10px] font-bold uppercase tracking-[0.4em] shadow-xl">
            Isometric Lab v3.0
          </div>
        </div>
        <div className="text-right space-y-3">
          <h4 className="font-serif italic text-xl text-stone-800">术语表 (Glossary)</h4>
          <div className="flex flex-wrap justify-end gap-2">
            {['Object', 'Image', 'Isometry', 'Congruency', 'Vector', 'Axis'].map(word => (
              <span key={word} className="px-2 py-1 bg-stone-100 rounded text-[9px] font-bold text-stone-500 uppercase">{word}</span>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
