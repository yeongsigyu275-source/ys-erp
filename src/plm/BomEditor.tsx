import { SplitToggle } from '../ops/ui'
import { receivedQty, useOps } from '../ops/store'
import { useEta } from '../ops/eta'
import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import readXlsxFile from 'read-excel-file/browser'
import { Icon } from '../Icon'
import { DESIGNERS, ME, TODAY, dateAdd, fmt, lineId, unitKey, unitQty, type BomLine, type EcoItem } from './model'
import ProjectTree, { type Sel } from './ProjectTree'
import { SHEET_COLS, TEMPLATE_CSV, autoNumber, emptyRow, isEmpty, lineToRow, normalize, parseCsv, parseTsv, tableToRows, validate, PROCS, type SheetKey, type SheetRow } from './sheet'
import { latestDrawings, usePlm, type ItemInput } from './store'
import { DrawingMatcher } from './Drawings'
import { Badge, DrawIcons, Field, Modal, PageHead } from './ui'

/** 시트 행 → 품목 등록 입력 (승인상태·한도·검사구분) */
const rowsToItems = (rows: SheetRow[]): ItemInput[] => rows.filter((r) => !isEmpty(r) && r.partNo && r.proc !== '조립').map((r) => ({ partNo: r.partNo, name: r.name, proc: r.proc as ItemInput['proc'], approval: (r.approval || undefined) as ItemInput['approval'], limit: Number(r.limit) || 0, insp: (r.insp || undefined) as ItemInput['insp'] }))
const itemMsg = (r: { created: string[]; updated: string[] }) => (r.created.length || r.updated.length ? ` 품목 자동 등록 ${r.created.length}개${r.updated.length ? ` · 승인/검사 갱신 ${r.updated.length}개` : ''}.` : '')

/** 품목 승인 상태 배지 */
export function ApprovalBadge({ partNo }: { partNo: string }) {
  const { s } = usePlm()
  const p = s.prices.find((x) => x.partNo === partNo)
  if (!p) return null
  return <span title={p.source}><Badge v={p.approval === '한도승인' ? `한도 ${p.limitQty}` : p.approval} t={p.approval === '승인' ? 'green' : p.approval === '한도승인' ? 'amber' : 'red'} /></span>
}

const download = (name: string, text: string, type = 'text/csv;charset=utf-8') => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click()
}

/** BOM 트리 (읽기): 레벨 1~4 표시, Assy 접기 */
export function BomTreeTable({ projectNo, unitCode, picked, onPick }: { projectNo: string; unitCode?: string; picked?: string; onPick?: (l: BomLine) => void }) {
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
        <thead><tr><th colSpan={4} className="c">레벨</th><th>품번(도번)</th><th>도면</th><th>품명</th><th>규격/형번</th><th>재질</th><th>표면처리</th><th className="r">수량</th><th>단위</th><th>조달</th><th>메이커</th><th className="c">REV</th><th className="c">승인</th><th>비고</th></tr>
          <tr className="sub"><th className="c">1</th><th className="c">2</th><th className="c">3</th><th className="c">4</th><th colSpan={13} /></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={`lv${r.lv} ${r.node?.eco ? 'eco' : ''} ${onPick && r.node ? 'click' : ''} ${r.node && r.node.id === picked ? 'sel' : ''}`} onClick={() => r.node && onPick?.(r.node)}>
              {[1, 2, 3, 4].map((n) => <td key={n} className="c lvmark">{r.lv === n ? '●' : ''}</td>)}
              <td style={{ paddingLeft: 8 + (r.lv - 1) * 16 }} className="pn">
                {hasKids(r) && <button className={`fold ${fold[r.key] ? '' : 'open'}`} onClick={(e) => { e.stopPropagation(); setFold((f) => ({ ...f, [r.key]: !f[r.key] })) }}><Icon name="chev" size={12} /></button>}
                {r.lv <= 2 ? <b>{r.label}</b> : r.label}
              </td>
              <td>{r.node && (r.node.proc === '가공' || r.node.proc === '조립') ? <DrawIcons partNo={r.node.partNo} /> : null}</td>
              {r.node ? (<>
                <td>{r.node.name}</td><td>{r.node.spec}</td><td>{r.node.material}</td><td>{r.node.surface}</td>
                <td className="r">{r.node.qty}</td><td>{r.node.uom}</td><td><span className={`proc p-${r.node.proc}`}>{r.node.proc}</span></td><td>{r.node.maker}</td><td className="c">{r.node.rev}</td><td className="c">{r.node.proc !== '조립' && <ApprovalBadge partNo={r.node.partNo} />}</td>
                <td>{r.node.eco && <Badge v={`설변 ${r.node.eco}`} t="amber" />} {r.node.note}</td>
              </>) : <td colSpan={11} className="muted">{r.sub} {r.state && <Badge v={r.state} />}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** 개정 작업본과 현재 BOM 차이 → ECO 대상 품목 */
const diffItems = (before: BomLine[], after: BomLine[]): EcoItem[] => {
  const k = (l: BomLine) => `${l.parent}|${l.partNo}`
  const mb = new Map(before.map((l) => [k(l), l])); const ma = new Map(after.map((l) => [k(l), l]))
  const bump = (r: string) => (r === '-' || !r ? '-' : String.fromCharCode(r.charCodeAt(0) + 1))
  const LBL: Record<string, string> = { qty: '수량', name: '품명', spec: '규격', material: '재질', surface: '표면처리', proc: '조달', maker: '메이커' }
  const out: EcoItem[] = []
  after.forEach((l) => {
    const o = mb.get(k(l))
    if (!o) return out.push({ partNo: l.partNo, name: l.name, change: '추가', before: '', after: `${l.name} ${l.spec || l.material} ×${l.qty}`, newRev: l.rev, policy: '구매BOM 자동 반영' })
    const ch = (Object.keys(LBL) as (keyof BomLine)[]).filter((f) => String(o[f]) !== String(l[f]))
    if (ch.length) out.push({ partNo: l.partNo, name: l.name, change: '수정', before: ch.map((f) => `${LBL[f]} ${o[f]}`).join(', '), after: ch.map((f) => `${LBL[f]} ${l[f]}`).join(', '), newRev: l.proc === '가공' || l.proc === '조립' ? (l.rev !== o.rev ? l.rev : bump(o.rev)) : l.rev, policy: '구매BOM 자동 반영' })
  })
  before.forEach((l) => { if (!ma.has(k(l))) out.push({ partNo: l.partNo, name: l.name, change: '삭제', before: `${l.name} ×${l.qty}`, after: '', newRev: l.rev, policy: '해당 없음' }) })
  return out
}

export default function BomEditor() {
  const { s, focus, go, saveUnitBom, saveRevision, submit, toast, upsertItems } = usePlm()
  const [sel, setSel] = useState<Sel>({ projectNo: '1248', unitCode: '05' })
  useEffect(() => { const f = focus.bom; if (f) { const [p, u] = f.split('-'); setSel({ projectNo: p, unitCode: u }) } }, [focus.bom])
  const unit = s.units.find((u) => u.projectNo === sel.projectNo && u.code === sel.unitCode)
  const project = s.projects.find((p) => p.no === sel.projectNo)!
  const key = unit ? unitKey(sel.projectNo, unit.code) : ''
  const draft = key ? s.drafts[key] : undefined
  const draftEco = unit ? s.ecos.find((e) => e.fromDraft && e.projectNo === sel.projectNo && e.unitCode === unit.code && e.status !== '승인') : undefined
  const canEdit = unit?.state === '작업중' || (unit?.state === '배포' && draftEco?.status !== '결재중')
  const revising = unit?.state === '배포'
  const [editing, setEditing] = useState(false)
  const [tab, setTab] = useState<'tree' | 'sheet'>('tree')
  const [picked, setPicked] = useState<string>()
  const pickedLine = s.bom.find((l) => l.id === picked && l.projectNo === sel.projectNo && l.unitCode === sel.unitCode)
  const [rows, setRows] = useState<SheetRow[]>([])
  const [dirty, setDirty] = useState(false)
  const [showRelease, setShowRelease] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [pendingRows, setPendingRows] = useState<SheetRow[] | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const editable = editing && canEdit

  const currentLines = (useDraft = true) => (useDraft && draft) ? draft : s.bom.filter((l) => l.projectNo === sel.projectNo && l.unitCode === sel.unitCode)
  const loadRows = (useDraft = true) => {
    const lines = currentLines(useDraft)
    const ordered: BomLine[] = []
    lines.filter((l) => l.level === 3).forEach((a) => { ordered.push(a); ordered.push(...lines.filter((c) => c.level === 4 && c.parent === a.partNo)) })
    setRows([...ordered.map((l) => lineToRow(l, s.prices.find((p) => p.partNo === l.partNo))), ...Array.from({ length: 8 }, emptyRow)])
    setDirty(false)
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    loadRows()
    const empty = unit?.state === '작업중' && !s.bom.some((l) => l.projectNo === sel.projectNo && l.unitCode === sel.unitCode)
    setEditing(empty); setTab(empty ? 'sheet' : 'tree')
  }, [sel.projectNo, sel.unitCode])
  useEffect(() => {
    if (!pendingRows) return
    setRows([...pendingRows, ...Array.from({ length: 5 }, emptyRow)]); setDirty(true); setEditing(true); setTab('sheet'); setPendingRows(null)
  }, [pendingRows, sel.unitCode])

  const otherParts = useMemo(() => {
    const m = new Map<string, string>()
    s.bom.forEach((l) => { if ((l.proc === '가공' || l.proc === '조립') && !(l.projectNo === sel.projectNo && l.unitCode === sel.unitCode)) m.set(l.partNo, `${l.projectNo}-${l.unitCode} Unit`) })
    return m
  }, [s.bom, sel])
  const errors = useMemo(() => (unit ? validate(rows, sel.projectNo, unit.code, otherParts) : {}), [rows, sel, unit, otherParts])
  const filled = rows.filter((r) => !isEmpty(r))
  const errCount = Object.keys(errors).length

  const startEdit = () => { loadRows(); setEditing(true); setTab('sheet') }
  const cancelEdit = () => { loadRows(); setEditing(false); setTab('tree') }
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
      setRows([...parsed, ...Array.from({ length: 5 }, emptyRow)]); setDirty(true); setEditing(true); setTab('sheet')
      toast(`${f.name}에서 ${parsed.length}행을 읽었습니다. 검사 결과를 확인하고 저장하세요.`)
    } catch { toast('파일을 읽지 못했습니다. .xlsx 또는 .csv 양식을 확인하세요.') }
  }
  const save = () => {
    if (!unit) return
    if (errCount) return toast(`오류 ${errCount}행을 먼저 고쳐 주세요.`)
    const old = s.bom.filter((l) => l.projectNo === sel.projectNo && l.unitCode === unit.code)
    const lines = rowsToLines(rows, sel.projectNo, unit.code, s.bom, s.prices)
    const im = itemMsg(upsertItems(rowsToItems(rows), `${sel.projectNo}-${unit.code} BOM 업로드 (${TODAY})`))
    if (revising) {
      const items = diffItems(old, lines)
      if (!items.length) { toast(im ? `BOM 구성 변경은 없습니다.${im}` : '현재 배포본과 달라진 내용이 없습니다.'); if (im) { setDirty(false); setEditing(false); setTab('tree') } return }
      const eco = saveRevision(sel.projectNo, unit.code, lines, items)
      setDirty(false); setEditing(false); setTab('tree')
      toast(`개정 내용 ${items.length}건으로 ${eco} 초안을 만들었습니다. ECO 결재가 승인되면 V${unit.version + 1}로 반영됩니다.${im}`)
      go('eco', eco)
      return
    }
    saveUnitBom(sel.projectNo, unit.code, lines)
    setDirty(false); setEditing(false); setTab('tree')
    toast(`${unit.name} BOM ${lines.length}행을 저장했습니다.${im}`)
  }

  return (
    <div className="screen">
      <PageHead crumb="설계·개발" title="BOM 등록" desc="프로젝트(1) → Unit(2) → Assy(3) → 부품(4) 트리로 BOM을 만듭니다. 새 수주는 'BOM 신규 등록'으로 프로젝트와 Unit을 만들고, 'BOM 수정'으로 엑셀형 그리드를 열어 붙여넣기·엑셀 업로드로 고칩니다. 배포된 BOM을 수정하면 ECO 초안이 자동으로 만들어집니다.">
        <button className="btn primary" onClick={() => setShowNew(true)}><Icon name="plus" />BOM 신규 등록</button>
        {!editing ? (
          <button className="btn" disabled={!unit || !canEdit} title={!unit ? 'Unit을 선택하세요' : !canEdit ? '결재 진행 중에는 수정할 수 없습니다' : ''} onClick={startEdit}><Icon name="edit" />BOM 수정</button>
        ) : (<>
          <button className="btn" onClick={() => fileRef.current?.click()}><Icon name="upload" />엑셀 업로드</button>
          <button className="btn primary" disabled={!dirty} onClick={save}><Icon name="save" />{revising ? '개정 저장 (ECO 생성)' : '저장'}</button>
          <button className="btn" onClick={cancelEdit}>취소</button>
        </>)}
        <button className="btn" onClick={() => download('BOM_등록양식.csv', TEMPLATE_CSV)}><Icon name="download" />양식</button>
        <input ref={fileRef} type="file" accept=".xlsx,.csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = '' }} />
        {!editing && unit?.state === '작업중' && <button className="btn" disabled={!filled.length} onClick={() => setShowRelease(true)}><Icon name="send" />배포 요청</button>}
      </PageHead>
      <div className="split">
        <SplitToggle name="bom" label="프로젝트·Unit" />
        <ProjectTree sel={sel} onSel={(x) => { if (editing && dirty && !window.confirm?.('저장하지 않은 수정 내용이 있습니다. 이동할까요?')) return; setSel(x) }} />
        <div className="content-card">
          {!unit ? (<>
            <div className="card-head"><b>{project.no} {project.name}</b><span className="muted">{project.customer} · {project.equipment} · 수주 {project.qty}대 · 납기 {project.due}</span></div>
            <BomTreeTable projectNo={project.no} />
          </>) : (<>
            <div className="card-head">
              <b>{project.no}-{unit.code} {unit.name}</b><Badge v={unit.state} /><span className="muted">V{unit.version} · 설계 {unit.designer} · 수주 {project.qty}대</span>
              {editing && <Badge v={revising ? `개정 편집 중 → V${unit.version + 1}` : '수정 중'} t="amber" />}
              <div className="view-tabs inline">
                <button className={tab === 'tree' ? 'on' : ''} onClick={() => setTab('tree')}><Icon name="tree" />BOM 트리</button>
                <button className={tab === 'sheet' ? 'on' : ''} onClick={() => setTab('sheet')}><Icon name="table" />엑셀형 그리드</button>
              </div>
            </div>
            {editing && revising && <div className="banner warn">배포된 BOM(V{unit.version})의 개정본을 편집하고 있습니다. 저장하면 바뀐 줄로 ECO 초안이 만들어지고, ECO 결재가 승인되어야 V{unit.version + 1}로 반영됩니다. 그 전까지 구매는 V{unit.version} 기준으로 진행됩니다.</div>}
            {!editing && draft && draftEco && <div className="banner info">개정 작업본이 있습니다 ({draftEco.no} {draftEco.status}). 아래 트리는 현재 배포본 V{unit.version}입니다. <button className="btn sm" onClick={() => go('eco', draftEco.no)}>ECO 보기</button></div>}
            {!editing && !canEdit && <div className="banner warn">{unit.state === '검토중' ? '배포 결재가 진행 중이라 수정할 수 없습니다.' : 'ECO 결재가 진행 중이라 수정할 수 없습니다.'}</div>}
            {!editing && !filled.length && unit.state === '작업중' && <div className="banner info">아직 BOM이 없습니다. <button className="btn sm primary" onClick={startEdit}>BOM 입력 시작</button></div>}
            {tab === 'tree' ? (
              <div className={`bom-with-side ${pickedLine ? 'on' : ''}`}>
                <BomTreeTable projectNo={project.no} unitCode={unit.code} picked={pickedLine?.id} onPick={(l) => setPicked(l.id === picked ? undefined : l.id)} />
                {pickedLine ? <BomItemSide l={pickedLine} onClose={() => setPicked(undefined)} /> : null}
              </div>
            ) : (
              <>
                <div className="sheet-bar">
                  {editable ? <span>엑셀에서 범위를 복사한 뒤 시작할 칸을 클릭하고 <kbd>Ctrl</kbd>+<kbd>V</kbd>. 레벨 3 = Assy/부품, 레벨 4 = Assy 아래 부품.</span> : <span className="muted">읽기 전용입니다. 'BOM 수정'을 누르면 편집할 수 있습니다.</span>}
                  <span className="grow" />
                  {editable && <>
                    <button className="btn sm" onClick={() => { setRows((r) => autoNumber(r, sel.projectNo, unit.code)); setDirty(true) }}>빈 품번 자동채번</button>
                    <button className="btn sm" onClick={() => { setRows((r) => [...r, ...Array.from({ length: 10 }, emptyRow)]) }}>행 10개 추가</button>
                    <button className="btn sm" onClick={() => loadRows(false)}>배포본으로 되돌리기</button>
                  </>}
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
                                ) : c.key === 'approval' || c.key === 'insp' ? (
                                  <select data-cell={`${i}-${ci}`} disabled={!editable} value={r[c.key]} onChange={(e) => setCell(i, c.key, e.target.value)} onKeyDown={(e) => onKey(e, i, ci)}><option value="">{r.proc === '조립' || !r.partNo ? '' : '(기본값)'}</option>{(c.key === 'approval' ? ['승인', '한도승인', '미승인'] : ['전수', '샘플', '무검사']).map((p) => <option key={p}>{p}</option>)}</select>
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
                {errCount > 0 && editable && (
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
      {showNew && <NewBomModal onClose={() => setShowNew(false)} onDone={(p, u, r) => { setShowNew(false); setSel({ projectNo: p, unitCode: u }); if (r) setPendingRows(r) }} />}
    </div>
  )
}

/** 시트 행 → BOM 줄 (기존 줄의 구매 정보 유지, 단가 마스터로 채움) */
const rowsToLines = (rows: SheetRow[], projectNo: string, unitCode: string, all: BomLine[], prices: { partNo: string; supplier: string; price: number }[]): BomLine[] => {
  const old = all.filter((l) => l.projectNo === projectNo && l.unitCode === unitCode)
  let parent = ''
  return rows.filter((r) => !isEmpty(r)).map((r) => {
    const level = Number(r.level) as 3 | 4
    if (level === 3) parent = r.partNo
    const prev = old.find((o) => o.partNo === r.partNo) ?? all.find((o) => o.partNo === r.partNo)
    const price = prices.find((p) => p.partNo === r.partNo)
    return {
      id: old.find((o) => o.partNo === r.partNo)?.id ?? lineId(), projectNo, unitCode, level, parent: level === 3 ? unitCode : parent,
      partNo: r.partNo, name: r.name, spec: r.spec, material: r.material || '-', surface: r.surface || '-', qty: Number(r.qty), uom: r.uom || 'EA', proc: r.proc as BomLine['proc'], maker: r.maker, rev: r.rev || '-', note: r.note,
      supplier: prev?.supplier ?? price?.supplier ?? '', price: prev?.price ?? price?.price ?? 0, supplyType: prev?.supplyType ?? (r.proc === '소재' ? '사급' : '자급'), eco: prev?.eco,
    }
  })
}

/** 데모용: 엑셀에서 읽은 것과 같은 모양의 BOM 시트 */
const sampleSheet = (unitName: string): SheetRow[] => {
  const nm = unitName.replace(/\s*Unit$/i, '').toUpperCase() || 'MAIN'
  const r = (level: string, name: string, proc: string, qty: string, extra: Partial<SheetRow> = {}): SheetRow => ({ ...emptyRow(), level, name, proc, qty, maker: proc === '가공' ? '자체설계' : proc === '조립' ? '자체' : extra.maker ?? '', uom: proc === '조립' ? 'SET' : 'EA', rev: proc === '구매' ? '-' : 'A', ...extra })
  return [
    r('3', `${nm} ASSY-1`, '조립', '1'),
    r('4', 'BASE PLATE', '가공', '1', { material: 'SS400', surface: '흑색 산화' }),
    r('4', 'SIDE FRAME', '가공', '2', { material: 'AL6061', surface: '아노다이징(흑)' }),
    r('4', 'BRACKET', '가공', '4', { material: 'SUS304' }),
    r('4', 'LM 가이드', '구매', '2', { partNo: 'MIS-SSEBZ15-300', spec: 'SSEBZ15-300', maker: 'MISUMI' }),
    r('4', '실린더', '구매', '1', { partNo: 'SMC-CDQ2B20-30DZ', spec: 'CDQ2B20-30DZ', maker: 'SMC' }),
    r('3', `${nm} ASSY-2`, '조립', '1'),
    r('4', 'SHAFT', '가공', '2', { material: 'S45C', surface: '경질 크롬' }),
    r('4', 'HOLDER', '가공', '2', { material: 'MC나일론' }),
    r('4', '베어링', '구매', '4', { partNo: 'NSK-6202ZZ', spec: '6202ZZ', maker: 'NSK' }),
  ]
}

type UnitUpload = { rows: SheetRow[]; errors: number; file: string; saved: boolean }

/** BOM 신규 등록 마법사: ① 프로젝트·Unit → ② 엑셀 BOM 일괄 업로드 → ③ 도면(DWG) 일괄 업로드·품번 매칭 */
function NewBomModal({ onClose, onDone }: { onClose: () => void; onDone: (projectNo: string, unitCode: string, rows?: SheetRow[]) => void }) {
  const { s, addProject, addUnit, saveUnitBom, toast, upsertItems } = usePlm()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [mode, setMode] = useState<'new' | 'exist'>('new')
  const nextNo = String(Math.max(...s.projects.map((p) => Number(p.no))) + 1)
  const [p, setP] = useState({ no: nextNo, name: '', customer: '', equipment: '', qty: 1, due: dateAdd(TODAY, 120), pm: ME })
  const [exist, setExist] = useState(s.projects[0].no)
  const [units, setUnits] = useState([{ name: '프레임 Unit', designer: DESIGNERS[0], copy: '' }, { name: '', designer: DESIGNERS[1], copy: '' }, { name: '', designer: DESIGNERS[2], copy: '' }])
  const [created, setCreated] = useState<{ projectNo: string; codes: string[] } | null>(null)
  const [uploads, setUploads] = useState<Record<string, UnitUpload>>({})
  const [drawCount, setDrawCount] = useState(0)
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const valid = units.filter((u) => u.name.trim())
  const dup = mode === 'new' && s.projects.some((x) => x.no === p.no)
  const ok = valid.length > 0 && (mode === 'exist' || (/^\d{4}$/.test(p.no) && !dup && p.name && p.customer && p.qty > 0))
  const setU = (i: number, patch: Partial<(typeof units)[number]>) => setUnits((us) => us.map((u, j) => (j === i ? { ...u, ...patch } : u)))
  const target = created?.projectNo ?? (mode === 'new' ? p.no : exist)
  const newUnits = created ? s.units.filter((u) => u.projectNo === created.projectNo && created.codes.includes(u.code)) : []

  const create = () => {
    const startCount = s.units.filter((u) => u.projectNo === target).length
    if (mode === 'new') addProject({ ...p, status: '설계중', orderDate: TODAY }, valid.map((u) => ({ name: u.name, designer: u.designer, copy: u.copy || undefined })))
    else valid.forEach((u) => addUnit(target, u.name, u.designer, u.copy || undefined))
    setCreated({ projectNo: target, codes: valid.map((_, i) => String(startCount + i + 1).padStart(2, '0')) })
    toast(mode === 'new' ? `프로젝트 ${target}와 Unit ${valid.length}개를 만들었습니다.` : `${target}에 Unit ${valid.length}개를 추가했습니다.`)
    setStep(2)
  }
  const ingest = (code: string, unitName: string, table: unknown[][] | null, file: string) => {
    const parsed = table ? tableToRows(table) : sampleSheet(unitName)
    const rows = autoNumber(parsed, target, code)
    const other = new Map<string, string>()
    s.bom.forEach((l) => { if ((l.proc === '가공' || l.proc === '조립') && !(l.projectNo === target && l.unitCode === code)) other.set(l.partNo, `${l.projectNo}-${l.unitCode} Unit`) })
    const errors = Object.keys(validate(rows, target, code, other)).length
    const saved = errors === 0 && rows.length > 0
    let im = ''
    if (saved) { saveUnitBom(target, code, rowsToLines(rows, target, code, s.bom, s.prices)); im = itemMsg(upsertItems(rowsToItems(rows), `${target}-${code} BOM 업로드 (${TODAY})`)) }
    setUploads((u) => ({ ...u, [code]: { rows, errors, file, saved } }))
    toast(saved ? `${unitName}: ${rows.length}행을 등록했습니다.${im}` : `${unitName}: 오류 ${errors}행이 있습니다. 그리드에서 고쳐 주세요.`)
  }
  const onFile = async (code: string, unitName: string, f: File) => {
    try {
      const table: unknown[][] = /\.csv$/i.test(f.name) ? parseCsv(await f.text()) : ((await readXlsxFile(f))[0]?.data ?? []) as unknown[][]
      ingest(code, unitName, table, f.name)
    } catch { toast('파일을 읽지 못했습니다. .xlsx 또는 .csv 양식을 확인하세요.') }
  }
  const lineCount = (code: string) => s.bom.filter((l) => l.projectNo === target && l.unitCode === code).length
  const drawStat = () => {
    const need = s.bom.filter((l) => l.projectNo === target && created?.codes.includes(l.unitCode) && (l.proc === '가공' || l.proc === '조립'))
    return { need: need.length, has: need.filter((l) => latestDrawings(s.drawings, l.partNo).files.length).length }
  }
  const firstCode = created?.codes[0] ?? '01'
  const finish = () => { onDone(target, firstCode) }

  const foot = step === 1
    ? <><button className="btn" onClick={onClose}>취소</button><button className="btn primary" disabled={!ok} onClick={create}>다음: 엑셀 BOM 업로드 →</button></>
    : step === 2
      ? <><button className="btn" onClick={finish}>여기서 마치기</button><button className="btn primary" disabled={!newUnits.some((u) => lineCount(u.code))} onClick={() => setStep(3)}>다음: 도면 일괄 업로드 →</button></>
      : <><button className="btn" onClick={() => setStep(2)}>← 이전</button><button className="btn primary" onClick={finish}><Icon name="check" />완료하고 BOM 보기</button></>

  return (
    <Modal title="BOM 신규 등록" wide onClose={onClose} foot={foot}>
      <div className="wizard-steps">
        {['프로젝트·Unit', '엑셀 BOM 일괄 업로드', '도면(DWG) 일괄 업로드'].map((t, i) => <div key={t} className={`ws ${step === i + 1 ? 'on' : step > i + 1 ? 'done' : ''}`}><i>{step > i + 1 ? '✓' : i + 1}</i>{t}</div>)}
      </div>

      {step === 1 && (<>
        <div className="seg big">
          <button type="button" className={mode === 'new' ? 'on' : ''} onClick={() => setMode('new')}>신규 수주 프로젝트<small>프로젝트(1단계)부터 새로 등록</small></button>
          <button type="button" className={mode === 'exist' ? 'on' : ''} onClick={() => setMode('exist')}>기존 프로젝트에 Unit 추가<small>이미 등록된 프로젝트에 BOM 추가</small></button>
        </div>
        {mode === 'new' ? (
          <div className="form-grid mt">
            <Field label="프로젝트번호 (4자리)"><input value={p.no} onChange={(e) => setP({ ...p, no: e.target.value.replace(/\D/g, '').slice(0, 4) })} />{dup && <em className="err-text">이미 있는 번호</em>}</Field>
            <Field label="프로젝트명" wide><input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="예: 파우치 실링 설비" /></Field>
            <Field label="고객사"><input value={p.customer} onChange={(e) => setP({ ...p, customer: e.target.value })} /></Field>
            <Field label="설비명"><input value={p.equipment} onChange={(e) => setP({ ...p, equipment: e.target.value })} placeholder={`예: PS-${p.no} 실링기`} /></Field>
            <Field label="수주 대수"><input type="number" min={1} value={p.qty} onChange={(e) => setP({ ...p, qty: Number(e.target.value) })} /></Field>
            <Field label="납기"><input type="date" value={p.due} onChange={(e) => setP({ ...p, due: e.target.value })} /></Field>
            <Field label="PM"><select value={p.pm} onChange={(e) => setP({ ...p, pm: e.target.value })}>{[ME, ...DESIGNERS].map((d) => <option key={d}>{d}</option>)}</select></Field>
          </div>
        ) : (
          <div className="form-grid mt"><Field label="프로젝트" wide><select value={exist} onChange={(e) => setExist(e.target.value)}>{s.projects.map((x) => <option key={x.no} value={x.no}>{x.no} {x.name}</option>)}</select></Field></div>
        )}
        <div className="form-label">Unit 구성 (2단계) · 가공품 품번은 {target}-Unit번호·Assy·순번으로 매겨집니다</div>
        <table className="tbl">
          <thead><tr><th className="c">Unit</th><th>Unit명</th><th>설계 담당</th><th>템플릿 복사 (선택)</th><th /></tr></thead>
          <tbody>{units.map((u, i) => (
            <tr key={i}>
              <td className="c muted">{String(s.units.filter((x) => x.projectNo === target).length + units.slice(0, i).filter((x) => x.name.trim()).length + 1).padStart(2, '0')}</td>
              <td><input className="cell-in" style={{ width: '100%' }} value={u.name} onChange={(e) => setU(i, { name: e.target.value })} placeholder="예: 공급 Unit" /></td>
              <td><select className="cell-in" value={u.designer} onChange={(e) => setU(i, { designer: e.target.value })}>{DESIGNERS.map((d) => <option key={d}>{d}</option>)}</select></td>
              <td><select className="cell-in" value={u.copy} onChange={(e) => setU(i, { copy: e.target.value })}><option value="">빈 BOM (엑셀 업로드)</option>{s.units.map((x) => <option key={unitKey(x.projectNo, x.code)} value={unitKey(x.projectNo, x.code)}>{unitKey(x.projectNo, x.code)} {x.name}</option>)}</select></td>
              <td><button className="icon-btn sm" onClick={() => setUnits((us) => us.filter((_, j) => j !== i))}><Icon name="x" size={13} /></button></td>
            </tr>
          ))}</tbody>
        </table>
        <button className="btn sm mt" onClick={() => setUnits((us) => [...us, { name: '', designer: DESIGNERS[0], copy: '' }])}><Icon name="plus" />Unit 추가</button>
      </>)}

      {step === 2 && (<>
        <p className="muted">Unit마다 엑셀(.xlsx) 또는 CSV BOM 파일을 올리세요. 첫 줄 머리글(레벨·품번·품명·규격·재질·수량·조달구분·메이커…)로 열을 맞추고, 빈 가공품 품번은 자동채번한 뒤 검사합니다. 오류가 없으면 바로 등록됩니다. <a className="link" onClick={() => download('BOM_등록양식.csv', TEMPLATE_CSV)}>양식 내려받기</a></p>
        <table className="tbl">
          <thead><tr><th>Unit</th><th>Unit명</th><th>파일</th><th className="r">행</th><th className="c">결과</th><th /></tr></thead>
          <tbody>{newUnits.map((u) => {
            const up = uploads[u.code]; const n = lineCount(u.code)
            return (
              <tr key={u.code}>
                <td>{target}-{u.code}</td><td>{u.name}</td>
                <td className="muted">{up?.file ?? (n ? '템플릿 복사' : '-')}</td>
                <td className="r">{up && !up.saved ? up.rows.length : n || ''}</td>
                <td className="c">{up ? (up.saved ? <Badge v="등록 완료" t="green" /> : <Badge v={`오류 ${up.errors}행`} t="red" />) : n ? <Badge v="등록됨" t="green" /> : <Badge v="대기" t="gray" />}</td>
                <td className="nowrap">
                  <input ref={(el) => { fileRefs.current[u.code] = el }} type="file" accept=".xlsx,.csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(u.code, u.name, f); e.target.value = '' }} />
                  <button className="btn sm primary" onClick={() => fileRefs.current[u.code]?.click()}><Icon name="upload" />엑셀 업로드</button>{' '}
                  <button className="btn sm" onClick={() => ingest(u.code, u.name, null, '샘플 BOM.xlsx')}>샘플로 시험</button>{' '}
                  {up && !up.saved && <button className="btn sm" onClick={() => onDone(target, u.code, up.rows)}>그리드에서 고치기</button>}
                </td>
              </tr>
            )
          })}</tbody>
        </table>
        <div className="hint">파일 하나에 여러 Unit이 섞여 있으면 Unit별로 나눠 올려 주세요. 오류가 난 Unit은 "그리드에서 고치기"로 엑셀형 그리드에 불러와 빨간 칸을 고친 뒤 저장할 수 있습니다.</div>
      </>)}

      {step === 3 && (<>
        {(() => { const d = drawStat(); return (
          <div className="stat-row">
            <div className="stat"><span>도면 대상 (가공·Assy)</span><b>{d.need}</b></div>
            <div className="stat"><span>연결됨</span><b>{d.has}</b></div>
            <div className={`stat ${d.need - d.has ? 'bad' : ''}`}><span>누락</span><b>{d.need - d.has}</b></div>
            <div className="stat"><span>이번에 등록</span><b>{drawCount}</b></div>
          </div>) })()}
        <div className="mt" />
        <DrawingMatcher scope={(created?.codes ?? []).map((c) => unitKey(target, c))} onRegistered={(n) => setDrawCount((x) => x + n)} />
        <div className="section-title">품번별 도면 연결 상태</div>
        <div className="tbl-wrap" style={{ maxHeight: 260 }}>
          <table className="tbl">
            <thead><tr><th>Unit</th><th>품번</th><th>도면</th><th>품명</th><th>재질</th><th className="c">REV</th></tr></thead>
            <tbody>{s.bom.filter((l) => l.projectNo === target && created?.codes.includes(l.unitCode) && (l.proc === '가공' || l.proc === '조립')).map((l) => (
              <tr key={l.id}><td>{l.unitCode}</td><td style={{ paddingLeft: l.level === 4 ? 22 : 8 }}>{l.level === 3 ? <b>{l.partNo}</b> : l.partNo}</td><td><DrawIcons partNo={l.partNo} /></td><td>{l.name}</td><td>{l.material}</td><td className="c">{l.rev}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </>)}
    </Modal>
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

/** 2안 상세 패널: 트리에서 고른 품목의 도면·발주·입고 현황 */
function BomItemSide({ l, onClose }: { l: BomLine; onClose: () => void }) {
  const { s, go, openViewer } = usePlm()
  const { o } = useOps()
  const p = s.projects.find((x) => x.no === l.projectNo)
  const lines = s.bom.filter((x) => x.projectNo === l.projectNo && x.unitCode === l.unitCode)
  const need = l.proc === '조립' ? 0 : unitQty(l, lines) * (p?.qty ?? 1)
  const pos = s.orders.filter((x) => x.projectNo === l.projectNo && x.status !== '취소' && x.lines.some((y) => y.partNo === l.partNo && y.unitCode === l.unitCode))
  const draws = s.drawings.filter((d) => d.partNo === l.partNo)
  const ordered = pos.reduce((a, x) => a + x.lines.filter((y) => y.partNo === l.partNo && y.unitCode === l.unitCode).reduce((b, y) => b + y.qty, 0), 0)
  const got = pos.reduce((a, x) => a + receivedQty(o.receipts, x.no, l.partNo), 0)
  const etaOf = useEta()
  const eta = etaOf(l.projectNo, l.unitCode, l.partNo)
  const pi = s.prices.find((x) => x.partNo === l.partNo)
  return (
    <aside className="md-side bom-side">
      <div className="mds-head"><div><span>{l.projectNo}-{l.unitCode} · 레벨 {l.level}</span><b>{l.partNo}</b></div><button className="icon-btn sm" onClick={onClose} aria-label="닫기"><Icon name="x" size={14} /></button></div>
      <div className="mds-title">{l.name} <span className={`proc p-${l.proc}`}>{l.proc}</span></div>
      <div className="mds-kv">
        <div><span>규격/형번</span>{l.spec || '-'}</div><div><span>재질·표면</span>{l.material || '-'} {l.surface && l.surface !== '-' ? `/ ${l.surface}` : ''}</div>
        <div><span>수량 (Unit당 × {p?.qty ?? 1}대)</span>{l.qty} {l.uom} → 소요 {need || '-'}</div><div><span>REV</span>{l.rev}{l.eco ? ` · 설변 ${l.eco}` : ''}</div>
        <div><span>공급업체</span>{l.supplier || pi?.supplier || '-'}</div><div><span>L/T</span>{pi?.leadDays ? `${pi.leadDays}일` : '-'}</div>
      </div>
      <div className="mds-sec">도면 <em>{draws.length}개 파일</em></div>
      {draws.length ? <div className="bom-draws">{draws.map((d) => <button key={d.fileName} className="btn sm" onClick={() => openViewer(l.partNo)}><Icon name="file" size={13} />{d.kind} Rev.{d.rev}</button>)}</div> : <div className="muted small">{l.proc === '가공' || l.proc === '조립' ? '등록된 도면이 없습니다.' : '구매품은 도면이 없습니다.'} {(l.proc === '가공' || l.proc === '조립') && <span className="link" onClick={() => go('drawreg')}>도면 등록</span>}</div>}
      {l.proc !== '조립' && <>
        <div className="mds-sec">발주·입고</div>
        <div className="mds-amt"><div><span>소요</span><b>{need}</b></div><div><span>발주</span><b className={ordered < need ? 'warn' : 'good'}>{ordered}</b></div><div><span>입고</span><b className={got < need ? 'warn' : 'good'}>{got}</b></div></div>
        <div className="mds-bar"><span>발주율</span><span><i style={{ width: `${Math.min(100, ordered / Math.max(1, need) * 100)}%` }} /></span><em>{Math.round(ordered / Math.max(1, need) * 100)}%</em></div>
        <div className="mds-bar"><span>입고율</span><span><i style={{ width: `${Math.min(100, got / Math.max(1, need) * 100)}%` }} /></span><em>{Math.round(got / Math.max(1, need) * 100)}%</em></div>
        {pos.length ? <table className="mds-tbl"><thead><tr><th>발주서</th><th>상태</th><th className="r">수량</th><th>입고 예정</th></tr></thead>
          <tbody>{pos.map((x) => <tr key={x.no}><td><span className="link" onClick={() => go('polist', x.no)}>{x.no}</span></td><td><Badge v={x.status} /></td><td className="r">{x.lines.filter((y) => y.partNo === l.partNo && y.unitCode === l.unitCode).reduce((a, y) => a + y.qty, 0)}</td><td>{eta.eta ?? x.dueDate}</td></tr>)}</tbody></table>
          : <div className="mds-box warn"><span>아직 발주되지 않은 품목</span><span className="link" onClick={() => go('pocreate', l.projectNo)}>발주 생성 →</span></div>}
        <div className="muted small">현재 재고 {s.stock[l.partNo] ?? 0} · 검사구분 {pi?.insp ?? '전수'}</div>
      </>}
    </aside>
  )
}
