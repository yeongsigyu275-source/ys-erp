import { GridBar } from '../ops/ui'
import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../Icon'
import { unitKey, unitQty, type BomLine } from './model'
import { ReleaseModal } from './BomEditor'
import { latestDrawings, orderedQty, usePlm } from './store'
import { Badge, DrawIcons, Field, PageHead } from './ui'
import { EtaCell, useEta } from '../ops/eta'

/** BOM 배포 현황: Unit별 상태·버전·도면 매칭률, 배포 결재 요청 */
export function BomRelease() {
  const { s, go, submit, toast } = usePlm()
  const [pj, setPj] = useState('')
  const [target, setTarget] = useState<string | null>(null)
  const rows = s.units.filter((u) => !pj || u.projectNo === pj).map((u) => {
    const lines = s.bom.filter((l) => l.projectNo === u.projectNo && l.unitCode === u.code)
    const need = lines.filter((l) => l.proc === '가공' || l.proc === '조립')
    const has = need.filter((l) => latestDrawings(s.drawings, l.partNo).files.length).length
    const ap = s.approvals.find((a) => a.kind === 'BOM배포' && a.refs.includes(unitKey(u.projectNo, u.code)) && a.status === '진행중')
    return { u, count: lines.length, rate: need.length ? Math.round((has / need.length) * 100) : 0, ap }
  })
  return (
    <div className="screen">
      <PageHead crumb="설계·개발" title="BOM 배포" desc="Unit 단위로 BOM을 결재받아 배포합니다. 배포된 BOM만 구매 BOM·발주 대상이 되고, 이후 변경은 ECO로만 할 수 있습니다 (작업중 → 검토중 → 배포 → 개정중)." />
      <div className="search-panel"><div className="search-fields">
        <Field label="프로젝트"><select value={pj} onChange={(e) => setPj(e.target.value)}><option value="">전체</option>{s.projects.map((p) => <option key={p.no} value={p.no}>{p.no} {p.name}</option>)}</select></Field>
      </div></div>
      <GridBar name="BOM 배포" />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>프로젝트</th><th>Unit</th><th>Unit명</th><th>설계</th><th className="c">상태</th><th className="c">버전</th><th className="r">품목 수</th><th>도면 매칭률</th><th>배포일</th><th>결재</th><th /></tr></thead>
          <tbody>
            {rows.map(({ u, count, rate, ap }) => (
              <tr key={u.projectNo + u.code}>
                <td>{u.projectNo}</td><td>{u.code}</td><td><a className="link" onClick={() => go('bom', unitKey(u.projectNo, u.code))}>{u.name}</a></td><td>{u.designer}</td>
                <td className="c"><Badge v={u.state} /></td><td className="c">V{u.version}</td><td className="r">{count}</td>
                <td><div className="pct"><div className="pct-bar"><i style={{ width: `${rate}%`, background: rate < 80 ? '#e0892a' : undefined }} /></div><span>{rate}%</span></div></td>
                <td>{u.releasedAt ?? '-'}</td>
                <td>{ap ? <a className="link" onClick={() => go('approval', ap.no)}>{ap.no}</a> : '-'}</td>
                <td>{u.state === '작업중' && <button className="btn sm primary" disabled={!count} onClick={() => setTarget(unitKey(u.projectNo, u.code))}>배포 요청</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div></div>
      {target && (() => {
        const [p, c] = target.split('-'); const u = s.units.find((x) => x.projectNo === p && x.code === c)!
        return <ReleaseModal projectNo={p} unitCode={c} onClose={() => setTarget(null)} onSubmit={(line, opinion) => {
          const no = submit({ kind: 'BOM배포', title: `[${p}] ${u.name} BOM 배포 요청`, refs: [target], line, opinion }); setTarget(null); toast(`배포 결재 ${no}를 상신했습니다.`)
        }} />
      })()}
    </div>
  )
}

/** BOM 버전 비교 (V0 ↔ V1): 추가·삭제·변경 색 표시 */
export function BomCompare() {
  const { s, focus } = usePlm()
  const keys = Object.keys(s.history).sort()
  const [key, setKey] = useState(keys.find((k) => s.history[k].length > 1) ?? keys[0])
  useEffect(() => { if (focus.compare) setKey(focus.compare) }, [focus.compare])
  const hist = s.history[key] ?? []
  const options = [...hist.map((h) => ({ id: `V${h.version}`, lines: h.lines, label: `V${h.version} (배포 ${h.releasedAt}${h.eco ? ` · ${h.eco}` : ''})` })), { id: 'cur', lines: s.bom.filter((l) => unitKey(l.projectNo, l.unitCode) === key), label: '현재 작업본' }]
  const [a, setA] = useState(''); const [b, setB] = useState('')
  const A = options.find((o) => o.id === a) ?? options[Math.max(0, options.length - 3)]
  const B = options.find((o) => o.id === b) ?? options[options.length >= 3 ? options.length - 2 : options.length - 1]
  const diff = useMemo(() => {
    const k = (l: BomLine) => `${l.parent}|${l.partNo}`
    const ma = new Map(A.lines.map((l) => [k(l), l])); const mb = new Map(B.lines.map((l) => [k(l), l]))
    const out: { st: '추가' | '삭제' | '변경' | '동일'; a?: BomLine; b?: BomLine; changes: string[] }[] = []
    B.lines.forEach((l) => {
      const o = ma.get(k(l))
      if (!o) return out.push({ st: '추가', b: l, changes: [] })
      const ch: string[] = []
      ;(['qty', 'rev', 'material', 'name', 'spec', 'surface'] as const).forEach((f) => { if (String(o[f]) !== String(l[f])) ch.push(f) })
      out.push({ st: ch.length ? '변경' : '동일', a: o, b: l, changes: ch })
    })
    A.lines.forEach((l) => { if (!mb.has(k(l))) out.push({ st: '삭제', a: l, changes: [] }) })
    return out
  }, [A, B])
  const [onlyDiff, setOnlyDiff] = useState(true)
  const cnt = (st: string) => diff.filter((d) => d.st === st).length
  const LBL: Record<string, string> = { qty: '수량', rev: 'REV', material: '재질', name: '품명', spec: '규격', surface: '표면처리' }
  return (
    <div className="screen">
      <PageHead crumb="설계·개발" title="BOM 비교" desc="같은 Unit의 두 BOM 버전을 나란히 놓고 추가·삭제·변경된 줄을 색으로 보여 줍니다. 배포할 때마다 버전이 보존됩니다." />
      <div className="search-panel"><div className="search-fields">
        <Field label="Unit"><select value={key} onChange={(e) => { setKey(e.target.value); setA(''); setB('') }}>{keys.map((k) => { const [p, c] = k.split('-'); const u = s.units.find((x) => x.projectNo === p && x.code === c); return <option key={k} value={k}>{k} {u?.name} ({s.history[k].length}개 버전)</option> })}</select></Field>
        <Field label="기준 (A)" wide><select value={A.id} onChange={(e) => setA(e.target.value)}>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></Field>
        <Field label="비교 (B)" wide><select value={B.id} onChange={(e) => setB(e.target.value)}>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></Field>
        <label className="chk self-end"><input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />차이만 보기</label>
      </div>
        <div className="stat-row compact">
          <div className="stat add"><span>추가</span><b>{cnt('추가')}</b></div><div className="stat del"><span>삭제</span><b>{cnt('삭제')}</b></div><div className="stat chg"><span>변경</span><b>{cnt('변경')}</b></div><div className="stat"><span>동일</span><b>{cnt('동일')}</b></div>
        </div></div>
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th className="c">구분</th><th className="c">Lv</th><th>품번</th><th>품명</th><th className="r">수량 A → B</th><th className="c">REV A → B</th><th>재질 A → B</th><th>변경 항목</th></tr></thead>
          <tbody>
            {diff.filter((d) => !onlyDiff || d.st !== '동일').map((d, i) => {
              const l = (d.b ?? d.a)!
              const ab = (f: 'qty' | 'rev' | 'material') => (d.a && d.b ? (String(d.a[f]) === String(d.b[f]) ? String(d.b[f]) : <><s>{d.a[f]}</s> → <b>{d.b[f]}</b></>) : String(l[f]))
              return (
                <tr key={i} className={`diff-${d.st}`}>
                  <td className="c"><Badge v={d.st} t={d.st === '추가' ? 'green' : d.st === '삭제' ? 'red' : d.st === '변경' ? 'amber' : 'gray'} /></td>
                  <td className="c">{l.level}</td><td style={{ paddingLeft: l.level === 4 ? 24 : 8 }}>{l.partNo}</td><td>{l.name}</td>
                  <td className="r">{ab('qty')}</td><td className="c">{ab('rev')}</td><td>{ab('material')}</td><td>{d.changes.map((c) => LBL[c]).join(', ')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div></div>
    </div>
  )
}

/** 역전개 (Where-used): 품번이 쓰인 프로젝트·Unit과 발주 상태 */
export function WhereUsed() {
  const { s, focus, openViewer } = usePlm()
  const etaOf = useEta()
  const [q, setQ] = useState('')
  useEffect(() => { if (focus.whereused) setQ(focus.whereused) }, [focus.whereused])
  const hits = q.trim().length >= 2 ? s.bom.filter((l) => l.partNo.toLowerCase().includes(q.trim().toLowerCase()) || l.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 300) : []
  const samples = ['SSEBZ15', '6202ZZ', 'CDQ2B20', s.bom.find((l) => l.proc === '가공')!.partNo]
  return (
    <div className="screen">
      <PageHead crumb="설계·개발" title="BOM 조회·역전개" desc="품번이나 품명으로 이 부품이 어느 프로젝트·Unit·Assy에 쓰였는지, 총 소요량과 발주 상태를 찾습니다. 설계변경 영향 분석의 기초입니다." />
      <div className="search-panel"><div className="search-fields">
        <Field label="품번 / 품명 / 형번" wide><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="2글자 이상 입력" autoFocus /></Field>
        <div className="chips self-end">예시: {samples.map((x) => <button key={x} className="chip" onClick={() => setQ(x)}>{x}</button>)}</div>
      </div></div>
      <GridBar name="BOM 역전개" />
      <div className="content-card">
        <div className="card-head"><b>사용처 {hits.length}건</b>{hits.length > 0 && <span className="muted">프로젝트 {new Set(hits.map((h) => h.projectNo)).size}곳 · Unit {new Set(hits.map((h) => h.projectNo + h.unitCode)).size}개</span>}</div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>프로젝트</th><th>Unit</th><th>상위 Assy</th><th>품번</th><th>도면</th><th>품명</th><th>규격</th><th className="c">조달</th><th className="r">Unit당</th><th className="r">총 소요(×대수)</th><th className="r">발주</th><th className="r">재고</th><th className="c">입고 예정일</th><th className="c">Unit 상태</th></tr></thead>
            <tbody>
              {!hits.length && <tr><td colSpan={14} className="empty"><Icon name="search" /> 품번이나 품명을 입력하세요.</td></tr>}
              {hits.map((l) => {
                const p = s.projects.find((x) => x.no === l.projectNo)!; const u = s.units.find((x) => x.projectNo === l.projectNo && x.code === l.unitCode)!
                const lines = s.bom.filter((x) => x.projectNo === l.projectNo && x.unitCode === l.unitCode)
                const need = unitQty(l, lines) * p.qty
                return (
                  <tr key={l.id}>
                    <td>{p.no} {p.name}</td><td>{u.code} {u.name}</td><td>{l.level === 4 ? l.parent : '-'}</td><td><a className="link" onClick={() => openViewer(l.partNo)}>{l.partNo}</a></td><td><DrawIcons partNo={l.partNo} /></td>
                    <td>{l.name}</td><td>{l.spec}</td><td className="c">{l.proc}</td><td className="r">{unitQty(l, lines)}</td><td className="r">{need}</td>
                    <td className="r">{l.proc === '조립' ? '-' : orderedQty(s.orders, l.projectNo, l.unitCode, l.partNo)}</td><td className="r">{s.stock[l.partNo] ?? '-'}</td><td className="c nowrap">{l.proc === '조립' ? '' : <EtaCell compact i={etaOf(l.projectNo, l.unitCode, l.partNo)} />}</td><td className="c"><Badge v={u.state} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
