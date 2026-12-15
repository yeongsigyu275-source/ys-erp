import { GridBar } from '../ops/ui'
import { useMemo, useRef, useState } from 'react'
import { Icon } from '../Icon'
import { TODAY, fmt, type DrawKind, type DrawingFile } from './model'
import { latestDrawings, usePlm } from './store'
import { Badge, DrawIcons, Field, PageHead } from './ui'

type MatchState = '성공' | '개정' | '이미 있음' | '품번 없음' | '형식 오류'
interface Match { fileName: string; size: number; partNo: string; rev: string; kind?: DrawKind; state: MatchState; detail: string; overwrite: boolean; url?: string; real: boolean }

const FILE_RE = /^(.+?)(?:[_\s-]REV)?(?:_([A-Z0-9]{1,2}))?\.(dwg|pdf|step|stp)$/i
const KIND: Record<string, DrawKind> = { dwg: 'DWG', pdf: 'PDF', step: 'STEP', stp: 'STEP' }

/** 도면 일괄 업로드 + 파일명 = 품번 매칭 (도면 등록 화면과 BOM 신규 등록 마법사에서 공용) */
export function DrawingMatcher({ scope, onRegistered }: { scope?: string[]; onRegistered?: (n: number) => void }) {
  const { s, addDrawings, toast, openViewer } = usePlm()
  const [items, setItems] = useState<Match[]>([])
  const [over, setOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const partIndex = useMemo(() => new Map(s.bom.map((l) => [l.partNo.toUpperCase(), l])), [s.bom])

  const analyze = (files: { name: string; size: number; file?: File }[]) => {
    const out = files.map((f): Match => {
      const m = FILE_RE.exec(f.name.trim())
      const real = !!f.file
      if (!m) return { fileName: f.name, size: f.size, partNo: '', rev: '', state: '형식 오류', detail: 'DWG/PDF/STEP 파일만 등록할 수 있습니다', overwrite: false, real }
      const partNo = m[1].toUpperCase(); const rev = (m[2] ?? 'A').toUpperCase(); const kind = KIND[m[3].toLowerCase()]
      const line = partIndex.get(partNo)
      const url = real && kind === 'PDF' ? URL.createObjectURL(f.file!) : undefined
      if (!line) return { fileName: f.name, size: f.size, partNo, rev, kind, state: '품번 없음', detail: 'BOM에 없는 품번입니다. BOM을 먼저 등록하세요', overwrite: false, url, real }
      const { list, latest } = latestDrawings(s.drawings, line.partNo)
      const same = list.find((d) => d.rev === rev && d.kind === kind)
      if (same) return { fileName: f.name, size: f.size, partNo: line.partNo, rev, kind, state: '이미 있음', detail: `같은 리비전 ${kind}가 있습니다 (${same.uploadedAt})`, overwrite: false, url, real }
      if (latest && rev > latest) return { fileName: f.name, size: f.size, partNo: line.partNo, rev, kind, state: '개정', detail: `REV ${latest} → ${rev}, 이전 도면은 구판 처리`, overwrite: true, url, real }
      return { fileName: f.name, size: f.size, partNo: line.partNo, rev, kind, state: '성공', detail: `${line.projectNo}-${line.unitCode} · ${line.name}`, overwrite: true, url, real }
    })
    setItems((cur) => [...out, ...cur.filter((c) => !out.some((o) => o.fileName === c.fileName))])
  }
  const sample = () => {
    if (scope?.length) {
      const mach = s.bom.filter((l) => scope.includes(`${l.projectNo}-${l.unitCode}`) && (l.proc === '가공' || l.proc === '조립'))
      analyze([...mach.slice(0, Math.max(1, mach.length - 2)).flatMap((l) => [{ name: `${l.partNo}_A.dwg`, size: 312_000 }, { name: `${l.partNo}_A.pdf`, size: 148_000 }]), { name: `${scope[0].split('-')[0]}-0999990_A.dwg`, size: 201_000 }])
      return
    }
    const mach = s.bom.filter((l) => l.projectNo === '1260' && (l.proc === '가공' || l.proc === '조립'))
    const has = s.bom.find((l) => l.projectNo === '1248' && l.proc === '가공' && latestDrawings(s.drawings, l.partNo).files.some((f) => f.kind === 'DWG'))!
    const latest = latestDrawings(s.drawings, has.partNo).latest
    analyze([
      ...mach.slice(0, 7).flatMap((l) => [{ name: `${l.partNo}_A.dwg`, size: 312_000 }, { name: `${l.partNo}_A.pdf`, size: 148_000 }]),
      { name: `${has.partNo}_${latest}.dwg`, size: 280_000 },
      { name: `${has.partNo}_${String.fromCharCode(latest.charCodeAt(0) + 1)}.dwg`, size: 295_000 },
      { name: '1260-0309990_A.dwg', size: 201_000 },
      { name: '조립도_최종.xlsx', size: 30_000 },
    ])
  }
  const counts = items.reduce<Record<string, number>>((a, m) => ({ ...a, [m.state]: (a[m.state] ?? 0) + 1 }), {})
  const ok = items.filter((m) => (m.state === '성공' || m.state === '개정' || m.state === '이미 있음') && m.overwrite)
  const apply = () => {
    const files: DrawingFile[] = ok.map((m) => ({ fileName: m.fileName, partNo: m.partNo, rev: m.rev, kind: m.kind!, size: m.size, uploadedAt: TODAY, url: m.url, real: m.real }))
    addDrawings(files)
    setItems((cur) => cur.filter((c) => !ok.includes(c)))
    toast(`도면 ${files.length}건을 품번에 연결했습니다.`)
    onRegistered?.(files.length)
  }

  return (
    <>
      <div className={`dropzone ${over ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); analyze([...e.dataTransfer.files].map((f) => ({ name: f.name, size: f.size, file: f }))) }}
        onClick={() => inputRef.current?.click()}>
        <Icon name="upload" size={28} />
        <div><b>도면 파일(DWG·PDF·STEP)을 여러 개 끌어다 놓거나 클릭해서 선택</b></div>
        <div className="muted">파일명 규칙: <code>품번_리비전.확장자</code> (예: 1248-0102020_A.dwg) · 리비전이 없으면 A로 봅니다</div>
        <input ref={inputRef} type="file" multiple hidden accept=".dwg,.pdf,.step,.stp" onChange={(e) => { analyze([...(e.target.files ?? [])].map((f) => ({ name: f.name, size: f.size, file: f }))); e.target.value = '' }} />
      </div>
      <div className="content-card">
        <div className="card-head">
          <b>매칭 결과</b>
          {(['성공', '개정', '이미 있음', '품번 없음', '형식 오류'] as MatchState[]).map((k) => <Badge key={k} v={`${k} ${counts[k] ?? 0}`} t={k === '성공' ? 'green' : k === '개정' || k === '이미 있음' ? 'amber' : 'red'} />)}
          <span className="grow" />
          <button className="btn sm" onClick={sample}><Icon name="file" />샘플 파일명으로 시험</button>
          {items.length > 0 && <button className="btn sm" onClick={() => setItems([])}>비우기</button>}
          <button className="btn sm primary" disabled={!ok.length} onClick={apply}><Icon name="save" />{ok.length}건 등록</button>
        </div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>파일명</th><th>종류</th><th className="r">크기</th><th>품번</th><th className="c">REV</th><th className="c">결과</th><th>내용</th><th className="c">등록</th></tr></thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={8} className="empty">아직 올린 파일이 없습니다. 위 영역에 파일을 놓거나 "샘플 파일명으로 시험"을 눌러 보세요.</td></tr>}
              {items.map((m) => (
                <tr key={m.fileName}>
                  <td>{m.fileName}{m.real && <span className="muted small"> (실제 파일)</span>}</td>
                  <td>{m.kind && <span className={`dicon ${m.kind === 'DWG' ? 'dwg' : m.kind === 'PDF' ? 'pdf' : 'stp'}`}>{m.kind === 'STEP' ? '3D' : m.kind}</span>}</td>
                  <td className="r">{fmt(Math.round(m.size / 1024))} KB</td>
                  <td>{m.partNo && partIndex.has(m.partNo) ? <a className="link" onClick={() => openViewer(m.partNo)}>{m.partNo}</a> : m.partNo}</td>
                  <td className="c">{m.rev}</td>
                  <td className="c"><Badge v={m.state} t={m.state === '성공' ? 'green' : m.state === '개정' || m.state === '이미 있음' ? 'amber' : 'red'} /></td>
                  <td className="muted">{m.detail}</td>
                  <td className="c">{m.state === '이미 있음' ? <label className="chk"><input type="checkbox" checked={m.overwrite} onChange={(e) => setItems((c) => c.map((x) => (x === m ? { ...x, overwrite: e.target.checked } : x)))} />덮어쓰기</label> : m.overwrite ? '✓' : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

export default function DrawingRegister() {
  return (
    <div className="screen">
      <PageHead crumb="설계·개발" title="도면 등록" desc="DWG·PDF·STEP 파일을 여러 개 끌어다 놓으면 파일명에서 품번과 리비전을 읽어 BOM 품목에 자동 연결합니다. (예: 1248-0102020_B.dwg → 품번 1248-0102020, REV B)" />
      <DrawingMatcher />
    </div>
  )
}

/** 도면 조회: 프로젝트/Unit별 도면 현황, 품번 클릭 → 뷰어 */
export function DrawingList() {
  const { s, openViewer } = usePlm()
  const [pj, setPj] = useState('1248')
  const [unit, setUnit] = useState('')
  const [q, setQ] = useState('')
  const [only, setOnly] = useState<'all' | 'has' | 'missing'>('all')
  const rows = s.bom.filter((l) => l.projectNo === pj && (!unit || l.unitCode === unit) && (l.proc === '가공' || l.proc === '조립') && (!q || (l.partNo + l.name).toLowerCase().includes(q.toLowerCase())))
    .map((l) => ({ l, d: latestDrawings(s.drawings, l.partNo) }))
    .filter((r) => only === 'all' || (only === 'has' ? r.d.files.length : !r.d.files.length))
  const all = s.bom.filter((l) => l.projectNo === pj && (!unit || l.unitCode === unit) && (l.proc === '가공' || l.proc === '조립'))
  const has = all.filter((l) => latestDrawings(s.drawings, l.partNo).files.length).length
  return (
    <div className="screen">
      <PageHead crumb="설계·개발" title="도면 조회" desc="프로젝트·Unit 단위로 도면 등록 현황을 보고, 품번을 누르면 DWG 웹뷰 / PDF로 엽니다. 이전 리비전은 구판으로 표시됩니다." />
      <div className="search-panel">
        <div className="search-fields">
          <Field label="프로젝트"><select value={pj} onChange={(e) => { setPj(e.target.value); setUnit('') }}>{s.projects.map((p) => <option key={p.no} value={p.no}>{p.no} {p.name}</option>)}</select></Field>
          <Field label="Unit"><select value={unit} onChange={(e) => setUnit(e.target.value)}><option value="">전체</option>{s.units.filter((u) => u.projectNo === pj).map((u) => <option key={u.code} value={u.code}>{u.code} {u.name}</option>)}</select></Field>
          <Field label="도면 유무"><select value={only} onChange={(e) => setOnly(e.target.value as typeof only)}><option value="all">전체</option><option value="has">등록됨</option><option value="missing">누락</option></select></Field>
          <Field label="품번/품명"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="검색어" /></Field>
        </div>
        <div className="stat-row compact">
          <div className="stat"><span>도면 대상</span><b>{all.length}</b></div>
          <div className="stat"><span>등록</span><b>{has}</b></div>
          <div className={`stat ${all.length - has ? 'bad' : ''}`}><span>누락</span><b>{all.length - has}</b></div>
          <div className="stat"><span>매칭률</span><b>{all.length ? Math.round((has / all.length) * 100) : 0}%</b></div>
        </div>
      </div>
      <GridBar name="도면 조회" />
      <div className="content-card">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Unit</th><th>품번(도번)</th><th>품명</th><th>재질</th><th className="c">BOM REV</th><th className="c">도면 REV</th><th>파일</th><th className="c">구판</th><th>등록일</th></tr></thead>
            <tbody>
              {rows.map(({ l, d }) => (
                <tr key={l.id} className="click" onClick={() => d.files.length && openViewer(l.partNo)}>
                  <td>{l.unitCode}</td><td><b>{l.partNo}</b></td><td>{l.name}</td><td>{l.material}</td><td className="c">{l.rev}</td>
                  <td className="c">{d.latest ? (d.latest === l.rev ? d.latest : <Badge v={`${d.latest} (BOM ${l.rev})`} t="red" />) : '-'}</td>
                  <td><DrawIcons partNo={l.partNo} /></td>
                  <td className="c">{new Set(d.list.map((x) => x.rev)).size - (d.latest ? 1 : 0) || ''}</td>
                  <td>{d.files[0]?.uploadedAt ?? <Badge v="누락" />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
