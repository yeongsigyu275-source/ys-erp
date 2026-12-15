import { CaseViews } from './views'
import { useEffect, useState } from 'react'
import { Icon } from '../Icon'
import { TODAY, dateAdd } from '../plm/model'
import { usePlm } from '../plm/store'
import { Badge, DrawIcons, Field, Modal, PageHead } from '../plm/ui'
import { INSPECTORS, type Fat, type FatResult, type Ncr } from './model'
import { useOps } from './store'
import { AttachCell, AttachCount, AttachPanel } from '../attach/ui'
import { useAttach } from '../attach/store'
import { Empty, GridBar, InspBadge, Jump, Kpi, ProjectSelect, num, useChecks, SplitToggle } from './ui'

/** 수입검사: 입고분 합격/불합격 판정 → 합격분만 재고 반영, 불량은 부적합(NCR) 자동 등록 */
export function IqcScreen() {
  const { s, focus, go, toast } = usePlm()
  const { o, inspect } = useOps()
  const [tab, setTab] = useState<'wait' | 'all'>('wait')
  const [cur, setCur] = useState<string | undefined>(focus.iqc)
  const [def, setDef] = useState<Record<string, number>>({})
  const [note, setNote] = useState('')
  useEffect(() => { if (focus.iqc) { setCur(focus.iqc); setTab('all') } }, [focus.iqc])
  const list = o.receipts.filter((r) => tab === 'all' || r.status === '검사대기')
  const r = o.receipts.find((x) => x.no === cur) ?? list[0]
  const pending = r?.status === '검사대기'
  const judge = (allPass: boolean) => {
    if (!r) return
    const d = allPass ? {} : def
    inspect(r.no, d, note)
    const bad = Object.values(d).reduce((a, v) => a + v, 0)
    toast(bad ? `${r.no} 판정 완료: 불량 ${bad}개는 부적합(NCR)으로 등록, 나머지는 재고에 입고했습니다.` : `${r.no} 전량 합격. 재고에 입고했습니다.`)
    setDef({}); setNote('')
  }
  return (
    <div className="screen">
      <PageHead crumb="품질" title="수입검사" desc="입고된 자재를 도면 기준으로 검사합니다. 합격 수량만 재고로 들어가고, 불량 수량은 부적합 보고서(NCR)가 자동으로 만들어집니다. 가공품은 도면 아이콘으로 바로 도면을 열 수 있습니다." />
      <div className="split">
        <SplitToggle name="iqc" label="검사 대상" />
        <div className="list-panel">
          <div className="seg full"><button className={tab === 'wait' ? 'on' : ''} onClick={() => setTab('wait')}>검사 대기 <em>{o.receipts.filter((x) => x.status === '검사대기').length}</em></button><button className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>전체</button></div>
          {list.map((x) => (
            <div key={x.no} className={`list-item ${x.no === r?.no ? 'on' : ''}`} onClick={() => { setCur(x.no); setDef({}) }}>
              <div className="li-top"><b>{x.no}<AttachCount entity="iqc" refId={x.no} /></b><Badge v={x.status} /></div>
              <div className="li-title">{x.supplier}</div>
              <div className="muted small">{x.poNo} · {x.projectNo}{x.unitCode ? `-${x.unitCode}` : ''} · {x.date}</div>
              {x.status === '검사대기' && <div className="muted small">담당 <b>{x.assignee ?? '-'}</b> · 기한 {x.dueAt}{x.dueAt && x.dueAt < TODAY && <> <Badge v="기한 초과" /></>}</div>}
            </div>
          ))}
          {!list.length && <Empty>검사 대기 건이 없습니다. <span className="link" onClick={() => go('receive')}>입고 처리</span>에서 입고를 등록하세요.</Empty>}
        </div>
        {r ? (
          <div className="content-card scroll"><div className="pad">
            <div className="row-end"><h2 className="doc-title">{r.no} · {r.supplier} <Badge v={r.status} /></h2>
              {pending && <div className="actions"><button className="btn" onClick={() => judge(false)}>판정 저장 (불량 반영)</button><button className="btn primary" onClick={() => judge(true)}><Icon name="check" />전량 합격</button></div>}</div>
            <div className="muted">발주 <Jump to="polist" param={r.poNo}>{r.poNo}</Jump> · 입고일 {r.date}{r.assignee ? ` · 품질담당 ${r.assignee}` : ''}{pending && r.dueAt ? ` · 검사 기한 ${r.dueAt}` : ''}{r.inspectedAt && r.status !== '무검사입고' ? ` · 검사 ${r.inspector} ${r.inspectedAt}` : ''} {pending && r.dueAt && r.dueAt < TODAY && <Badge v="기한 초과" />}</div>
            {r.status === '무검사입고' && <div className="banner info mt">품목 마스터에서 무검사로 지정된 품목이라 검사 없이 {r.date}에 재고로 입고했습니다.</div>}
            <table className="tbl mt">
              <thead><tr><th>품번</th><th>도면</th><th>품명</th><th className="c">조달</th><th className="c">검사구분</th><th className="r">입고</th><th className="r">검사 수량</th><th className="r">불량</th><th className="r">합격</th></tr></thead>
              <tbody>{r.lines.map((l) => {
                const free = l.insp === '무검사'
                const d = pending && !free ? def[l.partNo] ?? 0 : l.defect
                const pi = s.prices.find((x) => x.partNo === l.partNo)
                return (
                  <tr key={l.partNo} className={free ? 'done' : ''}><td>{l.partNo}</td><td>{l.proc === '가공' && <DrawIcons partNo={l.partNo} />}</td><td>{l.name}</td><td className="c"><span className={`proc p-${l.proc}`}>{l.proc}</span></td>
                    <td className="c"><InspBadge p={l.insp ? { insp: l.insp, sampleRate: pi?.sampleRate ?? 10, sampleMin: pi?.sampleMin ?? 2 } : pi} /></td><td className="r">{l.qty}</td><td className="r">{free ? '-' : l.checkQty ?? l.qty}</td>
                    <td className={`r ${d ? 'bad' : ''}`}>{free ? '-' : pending ? <input className="cell-in r" style={{ width: 50 }} value={d} onChange={(e) => setDef({ ...def, [l.partNo]: Math.min(l.qty, num(e.target.value)) })} /> : d}</td><td className="r">{l.qty - d}</td></tr>)
              })}</tbody>
            </table>
            {pending ? <div className="form-grid mt"><Field label="검사 소견 (불량 시 NCR 내용)" wide><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="예: 탭 위치 치수 불량 +0.4mm" /></Field></div> : r.note && <div className="opinion mt"><b>소견</b> {r.note}</div>}
            {!pending && o.ncrs.some((n) => n.ref === r.no) && <div className="banner warn mt">부적합 {o.ncrs.filter((n) => n.ref === r.no).map((n) => n.no).join(', ')} 등록됨 <span className="link" onClick={() => go('ncr')}>부적합 관리로</span></div>}
            <AttachPanel entity="iqc" refId={r.no} title="검사 첨부 (성적서·측정 사진·CoC)" hint="검사성적서와 측정 사진을 첨부하세요. 불량이 있으면 사진이 부적합(NCR) 처리에 근거가 됩니다." />
          </div></div>
        ) : <div className="content-card"><Empty>입고 건을 선택하세요.</Empty></div>}
      </div>
    </div>
  )
}

const RESULTS: FatResult[] = ['미검사', '합격', '조건부', '불합격']

/** FAT (출하 전 검사, 고객 입회) */
export function FatScreen() {
  const { s, focus, go, toast } = usePlm()
  const { o, saveFat, createFat, addNcr } = useOps()
  const [cur, setCur] = useState(o.fats[0]?.no)
  const [items, setItems] = useState<Fat['items'] | null>(null)
  const [show, setShow] = useState(false)
  useEffect(() => { if (focus.fat) { const f = o.fats.find((x) => x.projectNo === focus.fat); if (f) setCur(f.no) } }, [focus.fat, o.fats])
  const f = o.fats.find((x) => x.no === cur)
  useEffect(() => { setItems(f ? f.items.map((i) => ({ ...i })) : null) }, [f])
  const p = s.projects.find((x) => x.no === f?.projectNo)
  const save = () => {
    if (!f || !items) return
    const st = saveFat(f.no, items)
    toast(st === '합격' ? `${f.no} 합격. 출하 지시를 낼 수 있습니다.` : st === '불합격' ? `${f.no} 불합격 항목이 있습니다. 부적합 등록 후 재검사하세요.` : '검사 결과를 저장했습니다.')
  }
  const fails = items?.filter((i) => i.result === '불합격') ?? []
  return (
    <div className="screen">
      <PageHead crumb="품질" title="FAT 출하 전 검사" desc="호기별로 고객 입회 FAT를 진행합니다. 모든 항목이 합격(조건부 포함)이면 FAT 합격이 되어 출하 관리에서 출하 지시를 낼 수 있습니다. 불합격 항목은 부적합(NCR)으로 넘깁니다.">
        <button className="btn primary" onClick={() => setShow(true)}><Icon name="plus" />FAT 등록</button>
      </PageHead>
      <div className="split">
        <SplitToggle name="fat" label="FAT 목록" />
        <div className="list-panel">
          {o.fats.map((x) => (
            <div key={x.no} className={`list-item ${x.no === cur ? 'on' : ''}`} onClick={() => setCur(x.no)}>
              <div className="li-top"><b>{x.no}<AttachCount entity="fat" refId={x.no} /></b><Badge v={x.status} /></div>
              <div className="li-title">{s.projects.find((y) => y.no === x.projectNo)?.name} {x.machine}호기</div>
              <div className="muted small">{x.date} · 입회 {x.witness.split(' (')[0]}</div>
            </div>
          ))}
        </div>
        {f && items && p ? (
          <div className="content-card scroll"><div className="pad">
            <div className="row-end"><h2 className="doc-title">{f.no} · {p.name} {f.machine}호기 <Badge v={f.status} /></h2>
              <div className="actions">
                {fails.length > 0 && <button className="btn" onClick={() => { fails.forEach((i) => addNcr({ date: TODAY, source: 'FAT', projectNo: f.projectNo, partNo: '-', name: i.name, qty: 1, desc: `FAT ${f.machine}호기: ${i.name} 불합격 ${i.note}`, disposition: '재작업', cause: '', action: '', owner: f.inspector, ref: f.no })); toast(`부적합 ${fails.length}건을 등록했습니다.`); go('ncr') }}>불합격 항목 NCR 등록</button>}
                {f.status === '합격' && <button className="btn" onClick={() => go('ship', f.projectNo)}>출하 관리로</button>}
                <button className="btn primary" onClick={save}><Icon name="save" />결과 저장</button>
              </div></div>
            <div className="muted">고객 {p.customer} · 입회 {f.witness} · 검사자 {f.inspector} · 검사일 {f.date}</div>
            <table className="tbl nono mt">
              <thead><tr><th>#</th><th>검사 항목</th><th className="c">판정</th><th>비고</th></tr></thead>
              <tbody>{items.map((it, i) => (
                <tr key={it.name}><td>{i + 1}</td><td>{it.name}</td>
                  <td className="c"><div className="seg">{RESULTS.map((r) => <button key={r} className={it.result === r ? 'on' : ''} onClick={() => setItems(items.map((x, k) => (k === i ? { ...x, result: r } : x)))}>{r}</button>)}</div></td>
                  <td><input className="cell-in" style={{ width: '100%' }} value={it.note} onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, note: e.target.value } : x)))} /></td></tr>))}</tbody>
            </table>
            <div className="stat-row mt">{RESULTS.map((r) => <Kpi key={r} label={r} value={items.filter((i) => i.result === r).length} tone={r === '불합격' && fails.length ? 'bad' : r === '합격' ? 'good' : undefined} />)}</div>
            <AttachPanel entity="fat" refId={f.no} title="FAT 첨부 (체크시트·보고서·사진·입회 서명본)" hint="FAT 체크시트·보고서, 시험 사진·영상, 고객 입회 서명본을 첨부하세요." />
          </div></div>
        ) : <div className="content-card"><Empty>FAT를 선택하세요.</Empty></div>}
      </div>
      {show && <FatCreate onClose={() => setShow(false)} onDone={(no) => { setShow(false); setCur(no); toast(`${no} FAT를 등록했습니다. 항목별 판정을 입력하세요.`) }} create={createFat} />}
    </div>
  )
}

function FatCreate({ onClose, onDone, create }: { onClose: () => void; onDone: (no: string) => void; create: ReturnType<typeof useOps>['createFat'] }) {
  const { s } = usePlm()
  const { o } = useOps()
  const [pj, setPj] = useState('1251')
  const p = s.projects.find((x) => x.no === pj)!
  const [f, setF] = useState({ machine: 1, date: dateAdd(TODAY, 3), inspector: INSPECTORS[0] })
  const c = o.customers.find((x) => x.name === p.customer)
  const wos = o.wos.filter((w) => w.projectNo === pj)
  const units = s.units.filter((u) => u.projectNo === pj)
  const notDone = units.length ? units.length - wos.filter((w) => w.status === '완료').length : 0
  const exists = o.fats.some((x) => x.no === `FAT-${pj}-${f.machine}` && x.status === '합격')
  return (
    <Modal title="FAT 등록" onClose={onClose} foot={<><button className="btn" onClick={onClose}>취소</button><button className="btn primary" disabled={exists} onClick={() => onDone(create(pj, f.machine, f.date, `${c?.manager ?? '고객 담당'} (${p.customer})`, f.inspector))}>등록</button></>}>
      <div className="form-grid">
        <Field label="프로젝트" wide><ProjectSelect value={pj} onChange={setPj} filter={(st) => st !== '완료'} /></Field>
        <Field label="호기"><select value={f.machine} onChange={(e) => setF({ ...f, machine: Number(e.target.value) })}>{Array.from({ length: p.qty }, (_, i) => <option key={i} value={i + 1}>{i + 1}호기</option>)}</select></Field>
        <Field label="검사일"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="검사자"><select value={f.inspector} onChange={(e) => setF({ ...f, inspector: e.target.value })}>{INSPECTORS.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="고객 입회"><input readOnly value={`${c?.manager ?? '-'} (${p.customer})`} /></Field>
      </div>
      {notDone > 0 && <div className="banner warn mt">조립이 끝나지 않은 Unit이 {notDone}개 있습니다. 데모에서는 등록할 수 있지만, 실제 운영에서는 작업 완료 후 FAT를 권장합니다.</div>}
      {exists && <div className="err-text">이 호기는 이미 FAT 합격했습니다.</div>}
    </Modal>
  )
}

/** 부적합(NCR) 관리 */
export function NcrScreen() {
  const { s, go, toast } = usePlm()
  const { o, updateNcr, ncrToEcr, addNcr } = useOps()
  const { rebind, discard } = useAttach()
  const [st, setSt] = useState<Ncr['status'] | ''>('')
  const [edit, setEdit] = useState<Ncr | null>(null)
  const [show, setShow] = useState(false)
  const [nf, setNf] = useState({ projectNo: '1251', source: '공정' as Ncr['source'], partNo: '', qty: 1, desc: '' })
  const rows = o.ncrs.filter((n) => !st || n.status === st)
  const chk = useChecks(rows.map((n) => n.no))
  return (
    <div className="screen">
      <PageHead crumb="품질" title="부적합(NCR) 관리" desc="수입검사·공정·FAT·고객 클레임에서 나온 부적합을 등록하고 처리 방안(재작업·반품·특채·폐기), 원인, 대책을 기록해 종결합니다. 설계 원인이면 설계변경 요청(ECR)으로 바로 넘깁니다.">
        <button className="btn primary" onClick={() => setShow(true)}><Icon name="plus" />부적합 등록</button>
      </PageHead>
      <div className="search-panel"><div className="search-fields"><Field label="상태"><select value={st} onChange={(e) => setSt(e.target.value as Ncr['status'] | '')}><option value="">전체</option><option>등록</option><option>조치중</option><option>종결</option></select></Field></div>
        <div className="stat-row compact">{(['등록', '조치중', '종결'] as const).map((x) => <Kpi key={x} label={x} value={o.ncrs.filter((n) => n.status === x).length} tone={x === '등록' ? 'warn' : undefined} />)}</div></div>
      <CaseViews name="ncr" statuses={['등록', '조치중', '종결']} items={rows.map((n) => ({ id: n.no, title: n.name, sub: `${n.projectNo} · ${n.source}`, meta: n.disposition, status: n.status, start: n.date, owner: n.owner, onOpen: () => setEdit({ ...n }) }))}>
      <GridBar name="부적합목록" total={rows.length} picked={chk.picked.length} />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr>{chk.head}<th>NCR</th><th>발생일</th><th className="c">출처</th><th>프로젝트</th><th>품번/항목</th><th className="r">수량</th><th>내용</th><th className="c">처리</th><th>담당</th><th>ECR</th><th className="c">첨부</th><th className="c">상태</th><th /></tr></thead>
          <tbody>{rows.map((n) => (
            <tr key={n.no} className={`click ${chk.has(n.no) ? 'checked' : ''}`} onClick={() => setEdit({ ...n })}>
              {chk.cell(n.no)}<td><span className="link">{n.no}</span></td><td>{n.date}</td><td className="c">{n.source}</td><td>{n.projectNo}</td><td>{n.partNo !== '-' ? `${n.partNo} ` : ''}{n.name}</td><td className="r">{n.qty}</td><td className="wrap">{n.desc}</td><td className="c"><Badge v={n.disposition} t={n.disposition === '미정' ? 'red' : 'gray'} /></td><td>{n.owner}</td>
              <td>{n.ecrNo && <Jump to="ecr">{n.ecrNo}</Jump>}</td><AttachCell entity="ncr" refId={n.no} /><td className="c"><Badge v={n.status} /></td><td><button className="btn sm">처리</button></td>
            </tr>))}</tbody>
          <tfoot><tr><td /><td colSpan={5} className="c">합계</td><td className="r">{rows.reduce((a, n) => a + n.qty, 0)}</td><td colSpan={7} className="r">{rows.length}건 (미종결 {rows.filter((n) => n.status !== '종결').length})</td></tr></tfoot>
        </table>
      </div></div>
      </CaseViews>
      {edit && (
        <Modal wide title={`${edit.no} 처리`} onClose={() => setEdit(null)} foot={<>
          {!edit.ecrNo && edit.partNo !== '-' && <button className="btn" onClick={() => { ncrToEcr(edit.no); setEdit(null); toast('설계변경 요청(ECR)을 등록했습니다. 설계팀 검토로 넘어갑니다.'); go('ecr') }}>ECR 생성 (설계 원인)</button>}
          <button className="btn" onClick={() => setEdit(null)}>닫기</button>
          <button className="btn" onClick={() => { updateNcr(edit.no, { ...edit, status: edit.status === '등록' ? '조치중' : edit.status }); setEdit(null); toast('저장했습니다.') }}>저장</button>
          <button className="btn primary" disabled={edit.disposition === '미정' || !edit.action} onClick={() => { updateNcr(edit.no, { ...edit, status: '종결' }); setEdit(null); toast(`${edit.no}을 종결했습니다.`) }}><Icon name="check" />종결</button></>}>
          <div className="muted">{edit.source} · {edit.projectNo} {s.projects.find((p) => p.no === edit.projectNo)?.name} · {edit.partNo !== '-' ? edit.partNo : ''} {edit.name} · {edit.qty}개{edit.ref ? ` · 참조 ${edit.ref}` : ''}</div>
          <div className="opinion mt"><b>내용</b> {edit.desc}</div>
          <div className="form-grid mt">
            <Field label="처리 방안"><select value={edit.disposition} onChange={(e) => setEdit({ ...edit, disposition: e.target.value as Ncr['disposition'] })}>{['미정', '재작업', '반품', '특채', '폐기'].map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="담당"><input value={edit.owner} onChange={(e) => setEdit({ ...edit, owner: e.target.value })} /></Field>
            <Field label="원인" wide><input value={edit.cause} onChange={(e) => setEdit({ ...edit, cause: e.target.value })} placeholder="예: 협력사 가공 원점 설정 오류" /></Field>
            <Field label="조치·재발 방지 대책" wide><input value={edit.action} onChange={(e) => setEdit({ ...edit, action: e.target.value })} placeholder="예: 재가공 후 재입고, 검사 기준서 개정" /></Field>
          </div>
          {edit.disposition === '미정' && <div className="hint mt">종결하려면 처리 방안과 조치 내용을 입력하세요.</div>}
          <AttachPanel entity="ncr" refId={edit.no} title="불량 사진·8D 보고서·재작업 확인" />
        </Modal>
      )}
      {show && (
        <Modal title="부적합 등록" onClose={() => { discard('ncr', 'new'); setShow(false) }} foot={<><button className="btn" onClick={() => { discard('ncr', 'new'); setShow(false) }}>취소</button><button className="btn primary" disabled={!nf.desc} onClick={() => { const line = s.bom.find((l) => l.partNo === nf.partNo); const no = addNcr({ date: TODAY, source: nf.source, projectNo: nf.projectNo, partNo: nf.partNo || '-', name: line?.name ?? nf.desc.slice(0, 16), qty: nf.qty, desc: nf.desc, disposition: '미정', cause: '', action: '', owner: '임지아' }); rebind('ncr', 'new', no); setShow(false); toast(`${no} 부적합을 등록했습니다.`) }}>등록</button></>}>
          <div className="form-grid">
            <Field label="출처"><select value={nf.source} onChange={(e) => setNf({ ...nf, source: e.target.value as Ncr['source'] })}>{['공정', '수입검사', 'FAT', '고객'].map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="프로젝트" wide><ProjectSelect value={nf.projectNo} onChange={(v) => setNf({ ...nf, projectNo: v, partNo: '' })} /></Field>
            <Field label="품번 (선택)" wide><select value={nf.partNo} onChange={(e) => setNf({ ...nf, partNo: e.target.value })}><option value="">해당 없음</option>{s.bom.filter((l) => l.projectNo === nf.projectNo && l.proc !== '조립').map((l) => <option key={l.id} value={l.partNo}>{l.partNo} {l.name}</option>)}</select></Field>
            <Field label="수량"><input type="number" min={1} value={nf.qty} onChange={(e) => setNf({ ...nf, qty: Number(e.target.value) })} /></Field>
            <Field label="부적합 내용" wide><input value={nf.desc} onChange={(e) => setNf({ ...nf, desc: e.target.value })} /></Field>
          </div>
          <AttachPanel entity="ncr" refId="new" title="불량 사진 첨부" hint="불량 부위 사진을 끌어다 놓으면 등록과 함께 저장됩니다." />
        </Modal>
      )}
    </div>
  )
}
