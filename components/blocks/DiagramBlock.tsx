'use client';

import React, { useMemo, useState } from 'react';
import { DiagramEdge, DiagramNode, LetterBlock, uid } from '@/lib/types';

function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sketchPath(shape: DiagramNode['shape'], x: number, y: number, w: number, h: number, seed: number): string {
  const rand = seededRand(seed);
  const j = (amt = 1.7) => (rand() * 2 - 1) * amt;
  const cx = x + w / 2;
  const cy = y + h / 2;

  if (shape === 'ellipse') {
    const steps = 24;
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2 + 0.3;
      const px = cx + Math.cos(a) * (w / 2) + j(1.1);
      const py = cy + Math.sin(a) * (h / 2) + j(1.1);
      d += i === 0 ? `M ${px.toFixed(1)} ${py.toFixed(1)}` : ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
    }
    return d;
  }

  if (shape === 'diamond') {
    const pts: [number, number][] = [
      [cx, y - 4],
      [x + w + 6, cy],
      [cx, y + h + 4],
      [x - 6, cy],
    ];
    let d = `M ${(pts[0][0] + j()).toFixed(1)} ${(pts[0][1] + j()).toFixed(1)}`;
    for (let i = 1; i <= 4; i++) {
      const p = pts[i - 1];
      const t = pts[i % 4];
      const mx = (p[0] + t[0]) / 2 + j(2.2);
      const my = (p[1] + t[1]) / 2 + j(2.2);
      d += ` Q ${mx.toFixed(1)} ${my.toFixed(1)}, ${(t[0] + j()).toFixed(1)} ${(t[1] + j()).toFixed(1)}`;
    }
    return d;
  }

  // Hand-drawn rounded box
  const r = 6;
  const corners: [number, number][] = [
    [x + r, y],
    [x + w - r, y],
    [x + w, y + r],
    [x + w, y + h - r],
    [x + w - r, y + h],
    [x + r, y + h],
    [x, y + h - r],
    [x, y + r],
  ];
  let d = `M ${(corners[0][0] + j()).toFixed(1)} ${(corners[0][1] + j()).toFixed(1)}`;
  for (let i = 1; i <= 8; i++) {
    const t = corners[i % 8];
    const p = corners[i - 1];
    if (i % 2 === 1) {
      d += ` Q ${((p[0] + t[0]) / 2 + j(2.1)).toFixed(1)} ${((p[1] + t[1]) / 2 + j(2.1)).toFixed(1)}, ${(t[0] + j()).toFixed(1)} ${(t[1] + j()).toFixed(1)}`;
    } else {
      const ctrlX = i === 2 || i === 4 ? x + w : x;
      const ctrlY = i === 2 || i === 8 ? y : y + h;
      d += ` Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)}, ${(t[0] + j(0.9)).toFixed(1)} ${(t[1] + j(0.9)).toFixed(1)}`;
    }
  }
  return d;
}

interface PlacedNode {
  node: DiagramNode;
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
}

function wrapLabel(label: string, maxChars = 15): string[] {
  const words = label.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

function layoutDiagram(nodes: DiagramNode[], edges: DiagramEdge[]) {
  const ids = nodes.map((n) => n.id);
  const incoming = new Map<string, number>(ids.map((id) => [id, 0]));
  const outgoing = new Map<string, string[]>();
  for (const e of edges) {
    incoming.set(e.to, (incoming.get(e.to) ?? 0) + 1);
    const list = outgoing.get(e.from) ?? [];
    list.push(e.to);
    outgoing.set(e.from, list);
  }

  const level = new Map<string, number>();
  const queue = ids.filter((id) => (incoming.get(id) ?? 0) === 0);
  if (queue.length === 0 && ids.length > 0) queue.push(ids[0]);
  for (const root of queue) level.set(root, 0);

  let guard = 0;
  while (queue.length > 0 && guard < 300) {
    guard++;
    const cur = queue.shift()!;
    const curLvl = level.get(cur) ?? 0;
    for (const next of outgoing.get(cur) ?? []) {
      if ((level.get(next) ?? -1) < curLvl + 1) {
        level.set(next, Math.min(curLvl + 1, ids.length));
        queue.push(next);
      }
    }
  }
  for (const id of ids) if (!level.has(id)) level.set(id, 0);

  const maxLevel = Math.max(0, ...level.values());
  const perRow = maxLevel >= 4 ? 4 : maxLevel + 1;
  const boxW = 148;
  const boxH = 54;
  const colGap = 58;
  const rowGap = 28;

  const byCol = new Map<number, DiagramNode[]>();
  for (const n of nodes) {
    const l = level.get(n.id) ?? 0;
    const arr = byCol.get(l) ?? [];
    arr.push(n);
    byCol.set(l, arr);
  }

  const placed: PlacedNode[] = [];
  let bandTop = 18;
  let totalW = 0;
  const bands = Math.floor(maxLevel / Math.max(1, perRow));

  for (let b = 0; b <= bands; b++) {
    const start = b * perRow;
    const end = Math.min((b + 1) * perRow, maxLevel + 1);
    let tallest = 1;
    for (let l = start; l < end; l++) {
      tallest = Math.max(tallest, byCol.get(l)?.length ?? 0);
    }
    const bandH = tallest * boxH + Math.max(0, tallest - 1) * rowGap;
    for (let l = start; l < end; l++) {
      const col = l - start;
      const group = byCol.get(l) ?? [];
      const groupH = group.length * boxH + Math.max(0, group.length - 1) * rowGap;
      group.forEach((node, idx) => {
        const x = 18 + col * (boxW + colGap);
        const y = bandTop + (bandH - groupH) / 2 + idx * (boxH + rowGap);
        placed.push({ node, x, y, w: boxW, h: boxH, lines: wrapLabel(node.label) });
        totalW = Math.max(totalW, x + boxW + 22);
      });
    }
    bandTop += bandH + rowGap * 1.9;
  }

  return {
    placed,
    width: Math.max(220, totalW),
    height: Math.max(96, bandTop - rowGap * 1.1 + 14),
  };
}

function anchors(from: PlacedNode, to: PlacedNode): [[number, number], [number, number]] {
  const fcx = from.x + from.w / 2;
  const fcy = from.y + from.h / 2;
  const tcx = to.x + to.w / 2;
  const tcy = to.y + to.h / 2;
  const dx = tcx - fcx;
  const dy = tcy - fcy;
  if (Math.abs(dx) * 0.6 >= Math.abs(dy)) {
    return dx >= 0
      ? [
          [from.x + from.w + 4, fcy],
          [to.x - 6, tcy],
        ]
      : [
          [from.x - 4, fcy],
          [to.x + to.w + 6, tcy],
        ];
  }
  return dy >= 0
    ? [
        [fcx, from.y + from.h + 4],
        [tcx, to.y - 6],
      ]
    : [
        [fcx, from.y - 4],
        [tcx, to.y + to.h + 6],
      ];
}

export function DiagramBlock({
  block,
  inkHex,
  fontSize,
  onChange,
  readOnly = false,
}: {
  block: LetterBlock;
  inkHex: string;
  fontSize: number;
  onChange: (next: LetterBlock) => void;
  readOnly?: boolean;
}) {
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);

  const nodes = block.nodes ?? [];
  const edges = block.edges ?? [];
  const layout = useMemo(() => layoutDiagram(nodes, edges), [nodes, edges]);
  const byId = useMemo(() => new Map(layout.placed.map((p) => [p.node.id, p])), [layout.placed]);

  const updateNodeLabel = (id: string, label: string) => {
    onChange({
      ...block,
      nodes: nodes.map((n) => (n.id === id ? { ...n, label } : n)),
    });
  };

  const addNode = () => {
    const newId = `n-${uid().slice(0, 4)}`;
    const last = nodes[nodes.length - 1];
    const nextNodes: DiagramNode[] = [...nodes, { id: newId, label: 'Next step', shape: 'box' }];
    const nextEdges: DiagramEdge[] = last ? [...edges, { from: last.id, to: newId }] : edges;
    onChange({ ...block, nodes: nextNodes, edges: nextEdges });
    setEditingNodeId(newId);
  };

  const cycleShape = (id: string) => {
    const order: DiagramNode['shape'][] = ['box', 'ellipse', 'diamond'];
    onChange({
      ...block,
      nodes: nodes.map((n) => {
        if (n.id !== id) return n;
        const next = order[(order.indexOf(n.shape) + 1) % order.length];
        return { ...n, shape: next };
      }),
    });
  };

  return (
    <div style={{ textAlign: 'center', margin: '10px 0' }}>
      {editingTitle ? (
        <input
          autoFocus
          value={block.text}
          placeholder="Diagram title"
          onChange={(e) => onChange({ ...block, text: e.target.value })}
          onBlur={() => setEditingTitle(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') setEditingTitle(false);
          }}
          className="font-type"
          style={{
            background: 'transparent',
            border: 'none',
            borderBottom: `1px dashed ${inkHex}`,
            textAlign: 'center',
            color: inkHex,
            fontSize: fontSize * 0.95,
            marginBottom: 8,
            width: '60%',
            outline: 'none',
          }}
        />
      ) : (
        (block.text || !readOnly) && (
          <div
            onClick={() => !readOnly && setEditingTitle(true)}
            className="font-type"
            style={{
              fontSize: fontSize * 0.95,
              color: inkHex,
              opacity: block.text ? 0.88 : 0.35,
              textDecoration: block.text ? 'underline' : 'none',
              textDecorationColor: `${inkHex}66`,
              marginBottom: 6,
              cursor: readOnly ? 'default' : 'text',
            }}
          >
            {block.text || 'Click to title diagram'}
          </div>
        )
      )}

      <div style={{ overflowX: 'auto', display: 'flex', justifyContent: 'center' }}>
        <svg
          width="100%"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          style={{ maxWidth: Math.max(420, layout.width), height: 'auto', overflow: 'visible' }}
          role="img"
          aria-label={block.text || 'Diagram'}
        >
          {/* Arrows */}
          {edges.map((edge, idx) => {
            const from = byId.get(edge.from);
            const to = byId.get(edge.to);
            if (!from || !to) return null;
            const [[sx, sy], [ex, ey]] = anchors(from, to);
            const cx = (sx + ex) / 2 + (ey - sy) * 0.12;
            const cy = (sy + ey) / 2 - (ex - sx) * 0.06;
            const angle = Math.atan2(ey - cy, ex - cx);
            const len = 8.5;
            const ax1 = ex - Math.cos(angle - 0.45) * len;
            const ay1 = ey - Math.sin(angle - 0.45) * len;
            const ax2 = ex - Math.cos(angle + 0.45) * len;
            const ay2 = ey - Math.sin(angle + 0.45) * len;
            const mx = (sx + 2 * cx + ex) / 4;
            const my = (sy + 2 * cy + ey) / 4 - 8;

            return (
              <g key={`${edge.from}-${edge.to}-${idx}`}>
                <path
                  d={`M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`}
                  fill="none"
                  stroke={inkHex}
                  strokeOpacity={0.78}
                  strokeWidth={1.35}
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray="1"
                  style={{ animation: 'pen-draw 0.55s ease-out both', animationDelay: `${0.15 + idx * 0.08}s` }}
                />
                <path
                  d={`M ${ax1.toFixed(1)} ${ay1.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)} L ${ax2.toFixed(1)} ${ay2.toFixed(1)}`}
                  fill="none"
                  stroke={inkHex}
                  strokeOpacity={0.82}
                  strokeWidth={1.35}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="ink-fade-in"
                  style={{ animationDelay: `${0.54 + idx * 0.08}s` }}
                />
                {edge.label && (
                  <text
                    x={mx}
                    y={my}
                    textAnchor="middle"
                    fill={inkHex}
                    fillOpacity={0.72}
                    fontSize={10.5}
                    className="font-ui ink-fade-in"
                    style={{ animationDelay: `${0.58 + idx * 0.08}s` }}
                  >
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Double-stroked hand-drawn nodes */}
          {layout.placed.map((p, idx) => {
            const seed = hashSeed(p.node.id);
            const pass1 = sketchPath(p.node.shape, p.x, p.y, p.w, p.h, seed);
            const pass2 = sketchPath(p.node.shape, p.x, p.y, p.w, p.h, seed + 97);
            const lineH = 14;
            const textStartY = p.y + p.h / 2 - ((p.lines.length - 1) * lineH) / 2 + 4;
            return (
              <g
                key={p.node.id}
                className={readOnly ? undefined : 'diagram-node'}
                style={{ cursor: readOnly ? 'default' : 'pointer' }}
                onClick={() => !readOnly && setEditingNodeId(p.node.id)}
                onDoubleClick={() => !readOnly && cycleShape(p.node.id)}
              >
                {!readOnly && <title>Click to rename · Double-click to change shape</title>}
                <path
                  d={pass1}
                  fill="transparent"
                  stroke={inkHex}
                  strokeOpacity={0.84}
                  strokeWidth={1.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  strokeDasharray="1"
                  style={{ animation: 'pen-draw 0.45s cubic-bezier(0.19, 1, 0.22, 1) both', animationDelay: `${idx * 0.07}s`, transition: 'fill 0.2s ease, stroke-width 0.18s ease' }}
                />
                <path
                  d={pass2}
                  fill="none"
                  stroke={inkHex}
                  strokeOpacity={0.34}
                  strokeWidth={0.85}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="ink-fade-in"
                  style={{ animationDelay: `${0.16 + idx * 0.07}s` }}
                />
                {p.lines.map((line, li) => (
                  <text
                    key={li}
                    x={p.x + p.w / 2}
                    y={textStartY + li * lineH}
                    textAnchor="middle"
                    fill={inkHex}
                    fillOpacity={0.9}
                    fontSize={12.5}
                    className="font-type ink-fade-in"
                    style={{ animationDelay: `${0.2 + idx * 0.07}s` }}
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Inline node editor */}
      {editingNodeId && !readOnly && (
        <div
          className="no-print"
          style={{
            marginTop: 8,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '4px 10px',
            borderRadius: 6,
            background: 'rgba(255,255,255,0.68)',
            border: '1px solid rgba(42,40,37,0.16)',
            fontSize: 12,
          }}
        >
          <input
            autoFocus
            value={nodes.find((n) => n.id === editingNodeId)?.label ?? ''}
            onChange={(e) => updateNodeLabel(editingNodeId, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') setEditingNodeId(null);
            }}
            className="font-ui"
            style={{ background: 'transparent', border: 'none', outline: 'none', width: 150, color: '#2a2825' }}
          />
          <button
            type="button"
            onClick={() => cycleShape(editingNodeId)}
            style={{ border: 'none', background: 'none', fontSize: 11, opacity: 0.85, color: '#b84a32' }}
          >
            Shape
          </button>
          <button
            type="button"
            onClick={() => setEditingNodeId(null)}
            style={{ border: 'none', background: 'none', fontSize: 11, fontWeight: 700, color: '#2a2825' }}
          >
            Done
          </button>
        </div>
      )}

      {!readOnly && nodes.length < 12 && (
        <div className="no-print" style={{ marginTop: 4, opacity: 0.45 }}>
          <button
            type="button"
            onClick={addNode}
            style={{ background: 'none', border: 'none', fontSize: 11, color: inkHex, textDecoration: 'underline' }}
          >
            + Add step
          </button>
        </div>
      )}
    </div>
  );
}
