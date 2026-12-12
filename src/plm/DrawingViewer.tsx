import { useMemo, useRef, useState } from 'react'
import { Icon } from '../Icon'
import { fmt, type BomLine, type DrawingFile } from './model'
import { latestDrawings, usePlm } from './store'
import { Badge } from './ui'

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)

/** 목업 도면: 품번으로 모양을 정해 그리는 2D 도면 (서버 변환본 자리) */
export function MockDrawing({ line, rev, paper }: { line?: BomLine; rev: string; paper?: boolean }) {
  const h = hash((line?.partNo ?? 'x') + rev)
  const w = 360 + (h % 140), ht = 160 + ((h >> 4) % 90)
  const holes = 2 + ((h >> 8) % 4)
  const x0 = 140, y0 = 150
  const bg = paper ? '#ffffff' : '#0f1720'
  const ink = paper ? '#1f2633' : '#e6edf7'
  const dim = paper ? '#2563c9' : '#4fd1b5'
  const ctr = paper ? '#c2410c' : '#f59e0b'
  return (
    <svg viewBox="0 0 1000 700" className="drawing-svg" style={{ background: bg }}>
      <rect x="20" y="20" width="960" height="660" fill="none" stroke={ink} strokeWidth="2" />
      <rect x="30" y="30" width="940" height="640" fill="none" stroke={ink} strokeWidth="0.6" />
      {/* 정면도 */}
      <g stroke={ink} strokeWidth="2" fill="none">
        <rect x={x0} y={y0} width={w} height={ht} rx={(h % 3) * 6} />
        {Array.from({ length: holes }, (_, i) => <circle key={i} cx={x0 + ((i + 1) * w) / (holes + 1)} cy={y0 + ht / 2} r={10 + (h % 7)} />)}
        {h % 2 === 0 && <rect x={x0 + w * 0.15} y={y0 + ht * 0.7} width={w * 0.7} height={ht * 0.12} />}
      </g>
      <g className="lyr" stroke={ctr} strokeWidth="0.8" strokeDasharray="14 4 2 4">
        <line x1={x0 - 20} y1={y0 + ht / 2} x2={x0 + w + 20} y2={y0 + ht / 2} />
        {Array.from({ length: holes }, (_, i) => { const cx = x0 + ((i + 1) * w) / (holes + 1); return <line key={i} x1={cx} y1={y0 - 15} x2={cx} y2={y0 + ht + 15} /> })}
      </g>
      {/* 측면도 */}
      <g stroke={ink} strokeWidth="2" fill="none"><rect x={x0 + w + 80} y={y0} width={40 + (h % 30)} height={ht} /></g>
      {/* 평면도 */}
      <g stroke={ink} strokeWidth="2" fill="none"><rect x={x0} y={y0 + ht + 70} width={w} height={40 + (h % 30)} /></g>
      {/* 치수 */}
      <g className="lyr" stroke={dim} strokeWidth="1" fill={dim} fontSize="14" fontFamily="monospace">
        <line x1={x0} y1={y0 - 40} x2={x0 + w} y2={y0 - 40} />
        <line x1={x0} y1={y0 - 48} x2={x0} y2={y0 - 5} /><line x1={x0 + w} y1={y0 - 48} x2={x0 + w} y2={y0 - 5} />
        <text x={x0 + w / 2 - 20} y={y0 - 46} stroke="none">{w}</text>
        <line x1={x0 - 40} y1={y0} x2={x0 - 40} y2={y0 + ht} />
        <line x1={x0 - 48} y1={y0} x2={x0 - 5} y2={y0} /><line x1={x0 - 48} y1={y0 + ht} x2={x0 - 5} y2={y0 + ht} />
        <text x={x0 - 95} y={y0 + ht / 2 + 5} stroke="none">{ht}</text>
        <text x={x0 + w / (holes + 1) + 18} y={y0 + ht / 2 - 18} stroke="none">{holes}-Ø{(10 + (h % 7)) * 2 / 4} THRU</text>
      </g>
      {/* 표제란 */}
      <g fontFamily="'Noto Sans KR', sans-serif" fill={ink} fontSize="13">
        <rect x="600" y="550" width="370" height="120" fill="none" stroke={ink} strokeWidth="1.5" />
        <line x1="600" y1="580" x2="970" y2="580" stroke={ink} /><line x1="600" y1="610" x2="970" y2="610" stroke={ink} /><line x1="600" y1="640" x2="970" y2="640" stroke={ink} />
        <line x1="690" y1="550" x2="690" y2="670" stroke={ink} /><line x1="860" y1="580" x2="860" y2="670" stroke={ink} />
        <text x="610" y="570">도번</text><text x="700" y="571" fontSize="15" fontWeight="700">{line?.partNo ?? '-'}</text>
        <text x="610" y="600">품명</text><text x="700" y="600">{line?.name ?? '-'}</text><text x="870" y="600">REV {rev}</text>
        <text x="610" y="630">재질</text><text x="700" y="630">{line?.material ?? '-'}</text><text x="870" y="630">1:2</text>
        <text x="610" y="660">표면처리</text><text x="700" y="660">{line?.surface ?? '-'}</text><text x="870" y="660">YS-ERP</text>
      </g>
    </svg>
  )
}

export default function DrawingViewerModal() {
  const { s, viewer, openViewer } = usePlm()
  const partNo = viewer
  const line = s.bom.find((l) => l.partNo === partNo)
  const { list, latest } = useMemo(() => latestDrawings(s.drawings, partNo ?? ''), [s.drawings, partNo])
  const [rev, setRev] = useState<string | null>(null)
  const curRev = rev ?? latest
  const files = list.filter((f) => f.rev === curRev)
  const kinds = files.map((f) => f.kind)
  const [tab, setTab] = useState<'DWG' | 'PDF' | 'STEP'>('DWG')
  const view = kinds.includes(tab) ? tab : (kinds[0] ?? 'DWG')
  const file = files.find((f) => f.kind === view)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number } | null>(null)
  const [layers, setLayers] = useState(true)
  if (!partNo) return null
  const close = () => { openViewer(null); setRev(null); setZoom(1); setPan({ x: 0, y: 0 }) }
  const revs = [...new Set(list.map((f) => f.rev))].sort().reverse()

  return (
    <div className="modal-back" onClick={close}>
      <div className="viewer" onClick={(e) => e.stopPropagation()}>
        <div className="viewer-head">
          <div>
            <b>{partNo}</b> <span className="muted">{line?.name}</span>
            {curRev && <Badge v={curRev === latest ? `REV ${curRev} 최신` : `REV ${curRev} 구판`} t={curRev === latest ? 'green' : 'red'} />}
          </div>
          <div className="viewer-tabs">
            {(['DWG', 'PDF', 'STEP'] as const).map((k) => (
              <button key={k} className={view === k ? 'on' : ''} disabled={!kinds.includes(k)} onClick={() => setTab(k)}>{k === 'DWG' ? 'DWG 웹뷰' : k === 'PDF' ? 'PDF' : '3D'}</button>
            ))}
          </div>
          <button className="icon-btn" onClick={close} aria-label="닫기"><Icon name="x" /></button>
        </div>
        <div className="viewer-body">
          <aside className="viewer-side">
            <div className="side-title">리비전</div>
            {revs.length === 0 && <div className="muted small">등록된 도면이 없습니다. 설계 › 도면 등록에서 올려 주세요.</div>}
            {revs.map((r) => (
              <button key={r} className={`rev-item ${r === curRev ? 'on' : ''}`} onClick={() => setRev(r)}>
                <span>REV {r}</span>{r === latest ? <Badge v="최신" t="green" /> : <Badge v="구판" t="gray" />}
              </button>
            ))}
            <div className="side-title">파일</div>
            {files.map((f: DrawingFile) => (
              <div key={f.fileName} className="file-item"><span className={`dicon ${f.kind === 'DWG' ? 'dwg' : f.kind === 'PDF' ? 'pdf' : 'stp'}`}>{f.kind === 'STEP' ? '3D' : f.kind}</span><div><div>{f.fileName}</div><div className="muted small">{fmt(Math.round(f.size / 1024))} KB · {f.uploadedAt}</div></div></div>
            ))}
            {line && (<>
              <div className="side-title">품목 정보</div>
              <dl className="kv"><dt>재질</dt><dd>{line.material}</dd><dt>표면처리</dt><dd>{line.surface}</dd><dt>수량</dt><dd>{line.qty} {line.uom}</dd><dt>조달</dt><dd>{line.proc}</dd><dt>공급업체</dt><dd>{line.supplier || '미정'}</dd></dl>
            </>)}
          </aside>
          <div className="viewer-canvas">
            {view === 'DWG' && (
              <>
                <div className="canvas-tools">
                  <button className="btn sm" onClick={() => setZoom((z) => Math.min(6, z * 1.25))}>＋</button>
                  <button className="btn sm" onClick={() => setZoom((z) => Math.max(0.4, z / 1.25))}>－</button>
                  <button className="btn sm" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }}>맞춤</button>
                  <label className="chk"><input type="checkbox" checked={layers} onChange={(e) => setLayers(e.target.checked)} />치수·중심선 레이어</label>
                  <span className="muted small">휠: 확대/축소 · 드래그: 이동</span>
                </div>
                <div className={`pan-area ${layers ? '' : 'no-layers'}`}
                  onWheel={(e) => setZoom((z) => Math.min(6, Math.max(0.4, z * (e.deltaY < 0 ? 1.1 : 0.9))))}
                  onMouseDown={(e) => { drag.current = { x: e.clientX - pan.x, y: e.clientY - pan.y } }}
                  onMouseMove={(e) => { if (drag.current) setPan({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y }) }}
                  onMouseUp={() => { drag.current = null }} onMouseLeave={() => { drag.current = null }}>
                  <div style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }} className="pan-inner">
                    <MockDrawing line={line} rev={curRev ?? 'A'} />
                  </div>
                </div>
                <div className="viewer-note">{file?.real ? '실제 DWG 파일이 업로드되었습니다. 서버 변환(웹뷰 데이터·PDF·썸네일)이 연결되면 원본 도면이 이 자리에 표시됩니다. 지금은 목업 도면입니다.' : '목업 도면입니다. 백엔드 연결 후 업로드 시 미리 변환된 웹뷰 데이터가 표시됩니다.'}</div>
              </>
            )}
            {view === 'PDF' && (
              file?.url ? <iframe className="pdf-frame" src={file.url} title={file.fileName} /> : (
                <div className="pdf-paper"><div className="paper"><MockDrawing line={line} rev={curRev ?? 'A'} paper /></div>
                  <div className="canvas-tools"><button className="btn sm" onClick={() => window.print()}><Icon name="print" />인쇄</button><span className="muted small">PDF 미리보기 (목업). 실제 PDF를 올리면 그 파일이 바로 열립니다.</span></div></div>
              )
            )}
            {view === 'STEP' && <div className="empty">3D(STEP) 경량 뷰어는 백엔드 변환(glTF) 연결 후 제공됩니다.<br />파일: {file?.fileName}</div>}
          </div>
        </div>
      </div>
    </div>
  )
}
