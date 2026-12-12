import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import readXlsxFile from 'read-excel-file/browser'
import { Icon } from '../Icon'
import { ME, fmt, lineId, unitKey, unitQty, type BomLine } from './model'
import ProjectTree, { type Sel } from './ProjectTree'
import { SHEET_COLS, TEMPLATE_CSV, autoNumber, emptyRow, isEmpty, lineToRow, normalize, parseCsv, parseTsv, tableToRows, validate, PROCS, type SheetKey, type SheetRow } from './sheet'
import { latestDrawings, usePlm } from './store'
import { Badge, DrawIcons, Modal, PageHead } from './ui'

const download = (name: string, text: string, type = 'text/csv;charset=utf-8') => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click()
}

/** BOM 트리 (읽기): 레벨 1~4 표시, Assy 접기 */
export function BomTreeTable({ projectNo, unitCode }: { projectNo: string; unitCode?: string }) {
  const { s } = usePlm()
  const project = s.projects.find((p) => p.no === projectNo)!
  const units = s.units.filter((u) => u.projectNo === projectNo && (!unitCode || u.code === unitCode))
  const [fold, setFold] = useState<Record<string, boolean>>({})
  const rows: { lv: number; key: string; node: BomLine | null; label: string; sub?: string; state?: string }[] = []
  if (!unitCode) rows.push({ lv: 1, key: 'p', node: null, label: `${project.no}`, sub: `${project.name} · ${project.customer} · ${project.qty}대` })
  units.forEach((u) => {
    rows.push({ lv: 2, key: u.code, node: null, label: `${projectNo}-${u.code}`, sub: `${u.name} · 설계 ${u.designer} · V${u.version}`, state: u.state })
    if (fold[u.code]) return
    const lines = s.bom.filter((l) => l.projectNo === projectNo && l.unitCode === u.code)
    lines.filter((l) => l.level === 3).forEach((a) => {
      rows.push({ lv: 3, key: a.id, node: a, label: a.partNo })
      if (fold[a.id]) return
      lines.filter((l) => l.level === 4 && l.parent === a.partNo).forEach((c) => rows.push({ lv: 4, key: c.id, node: c, label: c.partNo }))
    })
  })
  const hasKids = (r: (typeof rows)[number]) => r.lv === 2 || (r.node?.proc === '조립')
  return (
    <div className="tbl-wrap">
      <table className="tbl tree">
        <thead><tr><th colSpan={4} className="c">레벨</th><th>품번(도번)</th><th>도면</th><th>품명</th><th>규격/형번</th><th>재질</th><th>표면처리</th><th className="r">수량</th><th>단위</th><th>조달</th><th>메이커</th><th className="c">REV</th><th>비고</th></tr>
          <tr className="sub"><th className="c">1</th><th className="c">2</th><th className="c">3</th><th className="c">4</th><th colSpan={12} /></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={`lv${r.lv} ${r.node?.eco ? 'eco' : ''}`}>
              {[1, 2, 3, 4].map((n) => <td key={n} className="c lvmark">{r.lv === n ? '●' : ''}</td>)}
              <td style={{ paddingLeft: 8 + (r.lv - 1) * 16 }} className="pn">
                {hasKids(r) && <button className={`fold ${fold[r.key] ? '' : 'open'}`} onClick={() => setFold((f) => ({ ...f, [r.key]: !f[r.key] }))}><Icon name="chev" size={12} /></button>}
                {r.lv <= 2 ? <b>{r.label}</b> : r.label}
              </td>
              <td>{r.node && (r.node.proc === '가공' || r.node.proc === '조립') ? <DrawIcons partNo={r.node.partNo} /> : null}</td>
              {r.node ? (<>
                <td>{r.node.name}</td><td>{r.node.spec}</td><td>{r.node.material}</td><td>{r.node.surface}</td>
                <td className="r">{r.node.qty}</td><td>{r.node.uom}</td><td><span className={`proc p-${r.node.proc}`}>{r.node.proc}</span></td><td>{r.node.maker}</td><td className="c">{r.node.rev}</td>
                <td>{r.node.eco && <Badge v={`설변 ${r.node.eco}`} t="amber" />} {r.node.note}</td>
              </>) : <td colSpan={10} className="muted">{r.sub} {r.state && <Badge v={r.state} />}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function BomEditor() {
  const { s, focus, go, saveUnitBom, submit, toast } = usePlm()
  const [sel, setSel] = useState<Sel>({ projectNo: '1248', unitCode: '05' })
  useEffect(() => { const f = focus.bom; if (f) { const [p, u] = f.split('-'); setSel({ projectNo: p, unitCode: u }) } }, [focus.bom])
  const unit = s.units.find((u) => u.projectNo === sel.projectNo && u.code === sel.unitCode)
  const project = s.projects.find((p) => p.no === sel.projectNo)!
  const editable = unit?.state === '작업중'
  const [tab, setTab] = useState<'tree' | 'sheet'>('tree')
  const [rows, setRows] = useState<SheetRow[]>([])
  const [dirty, setDirty] = useState(false)
  const [showRelease, setShowRelease] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const loadRows = () => {
    const lines = s.bom.filter((l) => l.projectNo === sel.projectNo && l.unitCode === sel.unitCode)
    const ordered: BomLine[] = []
    lines.filter((l) => l.level === 3).forEach((a) => { ordered.push(a); ordered.push(...lines.filter((c) => c.level === 4 && c.parent === a.partNo)) })
    setRows([...ordered.map(lineToRow), ...Array.from({ length: 8 }, emptyRow)])
    setDirty(false)
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadRows(); setTab(unit?.state === '작업중' ? 'sheet' : 'tree') }, [sel.projectNo, sel.unitCode])

  const otherParts = useMemo(() => {
    const m = new Map<string, string>()
    s.bom.forEach((l) => { if ((l.proc === '가공' || l.proc === '조립') && !(l.projectNo === sel.projectNo && l.unitCode === sel.unitCode)) m.set(l.partNo, `${l.projectNo}-${l.unitCode} Unit`) })
    return m
  }, [s.bom, sel])
  const errors = useMemo(() => (unit ? validate(rows, sel.projectNo, unit.code, otherParts) : {}), [rows, sel, unit, otherParts])
  const filled = rows.filter((r) => !isEmpty(r))
  const errCount = Object.keys(errors).length

  const setCell = (i: number, k: SheetKey, v: string) => { setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r))); setDirty(true) }
  const onPaste = (e: ClipboardEvent<HTMLElement>, i: number, c: number) => {
    const text = e.clipboardData.getData('text/plain')
    if (!text.includes('\t') && !text.includes('\n')) return
    e.preventDefault()
    const table = parseTsv(text)
    setRows((rs) => {
      const next = [...rs]
      table.forEach((cells, di) => {
        const ri = i + di
        while (next.length <= ri) next.push(emptyRow())
        const row = { ...next[ri] }
        cells.forEach((v, dc) => { const col = SHEET_COLS[c + dc]; if (col) row[col.key] = v.trim() })
        next[ri] = normalize(row)
      })
      while (next.filter(isEmpty).length < 5) next.push(emptyRow())
      return next
    })
    setDirty(true)
    toast(`${table.length}행을 붙여넣었습니다.`)
  }
  const onKey = (e: KeyboardEvent<HTMLElement>, i: number, c: number) => {
    const move = (r: number, cc: number) => (document.querySelector(`[data-cell="${r}-${cc}"]`) as HTMLElement | null)?.focus()
    if (e.key === 'Enter' || (e.key === 'ArrowDown' && !(e.target instanceof HTMLSelectElement))) { e.preventDefault(); move(i + 1, c) }
    if (e.key === 'ArrowUp' && !(e.target instanceof HTMLSelectElement)) { e.preventDefault(); move(i - 1, c) }
  }
  const onFile = async (f: File) => {
    try {
      const table: unknown[][] = /\.csv$/i.test(f.name) ? parseCsv(await f.text()) : ((await readXlsxFile(f))[0]?.data ?? []) as unknown[][]
      const parsed = tableToRows(table)
      setRows([...parsed, ...Array.from({ length: 5 }, emptyRow)]); setDirty(true); setTab('sheet')
      toast(`${f.name}에서 ${parsed.length}행을 읽었습니다. 검사 결과를 확인하고 저장하세요.`)
    } catch { toast('파일을 읽지 못했습니다. .xlsx 또는 .csv 양식을 확인하세요.') }
  }
  const save = () => {
    if (!unit) return
    if (errCount) return toast(`오류 ${errCount}행을 먼저 고쳐 주세요.`)
    const old = s.bom.filter((l) => l.projectNo === sel.projectNo && l.unitCode === unit.code)
    let parent = ''
    const lines: BomLine[] = filled.map((r) => {
      const level = Number(r.level) as 3 | 4
      if (level === 3) parent = r.partNo
      const prev = old.find((o) => o.partNo === r.partNo) ?? s.bom.find((o) => o.partNo === r.partNo)
      const price = s.prices.find((p) => p.partNo === r.partNo)
      return {
        id: old.find((o) => o.partNo === r.partNo)?.id ?? lineId(), projectNo: sel.projectNo, unitCode: unit.code, level, parent: level === 3 ? unit.code : parent,
        partNo: r.partNo, name: r.name, spec: r.spec, material: r.material || '-', surface: r.surface || '-', qty: Number(r.qty), uom: r.uom || 'EA', proc: r.proc as BomLine['proc'], maker: r.maker, rev: r.rev || '-', note: r.note,
        supplier: prev?.supplier ?? price?.supplier ?? '', price: prev?.price ?? price?.price ?? 0, supplyType: prev?.supplyType ?? (r.proc === '소재' ? '사급' : '자급'),
      }
    })
    saveUnitBom(sel.projectNo, unit.code, lines)
    setDirty(false)
    toast(`${unit.name} BOM ${lines.length}행을 저장했습니다.`)
  }

  return (
    <div className="screen">
      <PageHead crumb="설계·개발" title="BOM 등록" desc="프로젝트(1) → Unit(2) → Assy(3) → 부품(4) 트리로 BOM을 만듭니다. 엑셀 업로드 또는 엑셀에서 복사해 그리드에 붙여넣기 할 수 있고, 저장 전에 품번 규칙·중복·필수값을 검사합니다.">
        <button className="btn" onClick={() => download('BOM_등록양식.csv', TEMPLATE_CSV)}><Icon name="download" />양식 다운로드</button>
        <button className="btn" disabled={!editable} onClick={() => fileRef.current?.click()}><Icon name="upload" />엑셀 업로드</button>
        <input ref={fileRef} type="file" accept=".xlsx,.csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = '' }} />
        <button className="btn primary" disabled={!editable || !dirty} onClick={save}><Icon name="save" />저장</button>
        <button className="btn" disabled={!editable || dirty || !filled.length} onClick={() => setShowRelease(true)}><Icon name="send" />배포 요청</button>
      </PageHead>
      <div className="split">
        <ProjectTree sel={sel} onSel={setSel} />
        <div className="content-card">
          {!unit ? (<>
            <div className="card-head"><b>{project.no} {project.name}</b><span className="muted">{project.customer} · {project.equipment} · 수주 {project.qty}대 · 납기 {project.due}</span></div>
            <BomTreeTable projectNo={project.no} />
          </>) : (<>
            <div className="card-head">
              <b>{project.no}-{unit.code} {unit.name}</b><Badge v={unit.state} /><span className="muted">V{unit.version} · 설계 {unit.designer} · 수주 {project.qty}대</span>
              <div className="view-tabs inline">
                <button className={tab === 'tree' ? 'on' : ''} onClick={() => setTab('tree')}><Icon name="tree" />BOM 트리</button>
                <button className={tab === 'sheet' ? 'on' : ''} onClick={() => setTab('sheet')}><Icon name="table" />엑셀형 편집</button>
              </div>
            </div>
            {!editable && (
              <div className={`banner ${unit.state === '배포' ? 'info' : 'warn'}`}>
                {unit.state === '배포' ? <>배포된 BOM은 직접 고칠 수 없습니다. 설계변경(ECR → ECO)으로 개정하면 V{unit.version + 1}로 올라갑니다.</> : unit.state === '검토중' ? <>배포 결재가 진행 중이라 잠겨 있습니다.</> : <>ECO 결재 중이라 잠겨 있습니다.</>}
                {unit.state === '배포' && <button className="btn sm" onClick={() => go('ecr', unitKey(unit.projectNo, unit.code))}>ECR 요청</button>}
              </div>
            )}
            {tab === 'tree' ? <BomTreeTable projectNo={project.no} unitCode={unit.code} /> : (
              <>
                <div className="sheet-bar">
                  <span>엑셀에서 범위를 복사한 뒤 시작할 칸을 클릭하고 <kbd>Ctrl</kbd>+<kbd>V</kbd>. 레벨 3 = Assy/부품, 레벨 4 = Assy 아래 부품.</span>
                  <span className="grow" />
                  <button className="btn sm" disabled={!editable} onClick={() => { setRows((r) => autoNumber(r, sel.projectNo, unit.code)); setDirty(true) }}>빈 품번 자동채번</button>
                  <button className="btn sm" disabled={!editable} onClick={() => { setRows((r) => [...r, ...Array.from({ length: 10 }, emptyRow)]) }}>행 10개 추가</button>
                  <button className="btn sm" disabled={!editable} onClick={loadRows}>되돌리기</button>
                  <span className={`pill ${errCount ? 'red' : 'green'}`}>{filled.length}행 · 오류 {errCount}</span>
                </div>
                <div className="tbl-wrap">
                  <table className="tbl sheet">
                    <thead><tr><th className="c">#</th>{SHEET_COLS.map((c) => <th key={c.key} style={{ width: c.w }}>{c.label}</th>)}<th /></tr></thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={i} className={`${errors[i] ? 'err' : ''} ${r.level === '3' ? 'lv3' : ''}`}>
                          <td className="c muted">{i + 1}</td>
                          {SHEET_COLS.map((c, ci) => {
                            const msg = errors[i]?.[c.key]
                            return (
                              <td key={c.key} className={msg ? 'bad' : ''} title={msg}>
                                {c.key === 'proc' ? (
                                  <select data-cell={`${i}-${ci}`} disabled={!editable} value={r.proc} onChange={(e) => setCell(i, 'proc', e.target.value)} onKeyDown={(e) => onKey(e, i, ci)}><option value="" />{PROCS.map((p) => <option key={p}>{p}</option>)}</select>
                                ) : (
                                  <input data-cell={`${i}-${ci}`} readOnly={!editable} value={r[c.key]} style={c.key === 'partNo' && r.level === '4' ? { paddingLeft: 16 } : undefined}
                                    onChange={(e) => setCell(i, c.key, e.target.value)} onPaste={(e) => editable && onPaste(e, i, ci)} onKeyDown={(e) => onKey(e, i, ci)} />
                                )}
                              </td>
                            )
                          })}
                          <td>{!isEmpty(r) && editable && <button className="icon-btn sm" onClick={() => { setRows((rs) => rs.filter((_, j) => j !== i)); setDirty(true) }} title="행 삭제"><Icon name="x" size={13} /></button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {errCount > 0 && (
                  <div className="err-list">
                    {Object.entries(errors).slice(0, 6).map(([i, e]) => <div key={i}><b>{Number(i) + 1}행</b> {Object.values(e).join(' · ')}</div>)}
                    {errCount > 6 && <div className="muted">외 {errCount - 6}행</div>}
                  </div>
                )}
              </>
            )}
          </>)}
        </div>
      </div>
      {showRelease && unit && <ReleaseModal projectNo={sel.projectNo} unitCode={unit.code} onClose={() => setShowRelease(false)} onSubmit={(line, opinion) => {
        const no = submit({ kind: 'BOM배포', title: `[${sel.projectNo}] ${unit.name} BOM V${s.history[unitKey(sel.projectNo, unit.code)]?.length ?? 0} 배포 요청`, refs: [unitKey(sel.projectNo, unit.code)], line, opinion })
        setShowRelease(false); toast(`배포 결재 ${no}를 상신했습니다. 결재함에서 확인하세요.`)
      }} />}
    </div>
  )
}

export const LINES = { 팀장: ['김민준 팀장', '박지훈 이사'], 대표: ['김민준 팀장', '박지훈 이사', '최유진 대표'], 간이: ['김민준 팀장'] }

export function LinePicker({ value, onChange }: { value: keyof typeof LINES; onChange: (v: keyof typeof LINES) => void }) {
  return (
    <div className="line-pick">
      {(Object.keys(LINES) as (keyof typeof LINES)[]).map((k) => (
        <label key={k} className={`line-opt ${value === k ? 'on' : ''}`}><input type="radio" checked={value === k} onChange={() => onChange(k)} />
          <span className="steps"><i>{ME}</i>{LINES[k].map((n) => <i key={n}>{n}</i>)}</span></label>
      ))}
    </div>
  )
}

/** 배포 결재: 도면 누락 검사 (글로벌 PLM의 Release 체크) */
export function ReleaseModal({ projectNo, unitCode, onClose, onSubmit }: { projectNo: string; unitCode: string; onClose: () => void; onSubmit: (line: string[], opinion: string) => void }) {
  const { s } = usePlm()
  const lines = s.bom.filter((l) => l.projectNo === projectNo && l.unitCode === unitCode)
  const needDraw = lines.filter((l) => l.proc === '가공' || l.proc === '조립')
  const missing = needDraw.filter((l) => !latestDrawings(s.drawings, l.partNo).files.length)
  const [line, setLine] = useState<keyof typeof LINES>('팀장')
  const [opinion, setOpinion] = useState('')
  const total = lines.filter((l) => l.proc !== '조립').reduce((a, l) => a + unitQty(l, lines) * l.price, 0)
  return (
    <Modal title="BOM 배포 결재 요청" onClose={onClose} foot={<><button className="btn" onClick={onClose}>취소</button><button className="btn primary" onClick={() => onSubmit(LINES[line], opinion)}>결재 상신</button></>}>
      <div className="stat-row">
        <div className="stat"><span>품목 수</span><b>{lines.length}</b></div>
        <div className="stat"><span>도면 대상</span><b>{needDraw.length}</b></div>
        <div className={`stat ${missing.length ? 'bad' : ''}`}><span>도면 누락</span><b>{missing.length}</b></div>
        <div className="stat"><span>예상 재료비(1대)</span><b>{fmt(total)}</b></div>
      </div>
      {missing.length > 0 && <div className="banner warn">도면이 없는 가공품이 있습니다: {missing.slice(0, 5).map((m) => m.partNo).join(', ')}{missing.length > 5 && ` 외 ${missing.length - 5}건`}. 그대로 상신할 수 있지만 구매에서 가공 발주 시 도면이 첨부되지 않습니다.</div>}
      <div className="form-label">결재선</div>
      <LinePicker value={line} onChange={setLine} />
      <div className="form-label">상신 의견</div>
      <textarea className="ta" value={opinion} onChange={(e) => setOpinion(e.target.value)} placeholder="배포 후 구매팀에서 구매 BOM 작성 예정" />
    </Modal>
  )
}
