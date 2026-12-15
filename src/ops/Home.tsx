import { useState } from 'react'
import { Icon } from '../Icon'
import { TODAY, dateDiff } from '../plm/model'
import { usePlm } from '../plm/store'
import { Badge, Field, Modal, PageHead } from '../plm/ui'
import { STAGES, won, type Customer } from './model'
import { phaseProgress, useOps } from './store'
import { GridBar, Progress, useChecks } from './ui'

const SCENARIO: { title: string; desc: string; to: string; param?: string }[] = [
  { title: '견적 → 수주확정', desc: 'QT-2611-009(한빛전자)를 열어 [수주확정]. 프로젝트·Unit·예산·청구 일정이 자동 생성됩니다.', to: 'quote', param: 'QT-2611-009' },
  { title: '설계 BOM 등록·배포', desc: '새 프로젝트의 Unit에 BOM을 엑셀로 올리거나 직접 작성하고 배포 요청합니다.', to: 'bom' },
  { title: '결재 (BOM 배포·발주 품의)', desc: '결재함에서 대기 문서를 승인하면 BOM 배포/발주확정으로 바뀝니다.', to: 'approval' },
  { title: '발주 생성', desc: '배포된 Unit 기준으로 업체별 발주서를 일괄 생성하고 품의를 올립니다.', to: 'pocreate' },
  { title: '입고 → 수입검사', desc: '1251-03 Unit 발주분을 입고 등록하고, 수입검사에서 합격 처리하면 재고가 늘어납니다.', to: 'receive', param: '1251' },
  { title: '작업지시 → 자재 불출', desc: '1251-03 작업지시(대기)를 골라 재고만큼 불출합니다. 부족분은 표시됩니다.', to: 'issue', param: 'WO-1251-03' },
  { title: '작업 실적 등록', desc: 'WO-1251-02에 공정별 시간·진척을 넣습니다. 4개 공정 100%면 작업 완료.', to: 'worklog', param: 'WO-1251-02' },
  { title: 'FAT 판정', desc: 'FAT를 등록하고 항목별 판정을 저장합니다. 합격해야 출하 지시가 됩니다.', to: 'fat' },
  { title: '출하 완료', desc: '1235 2호기(FAT 합격, 출하대기)를 출하 완료 → 설치 건 자동 생성.', to: 'ship', param: '1235' },
  { title: '설치·고객 인수', desc: 'IN-1235-1 남은 단계를 체크하고 고객 인수 확인 → 잔금 청구가 열립니다.', to: 'install' },
  { title: '매출·수금', desc: '청구예정 건에 계산서를 발행하고 수금을 등록합니다.', to: 'billing' },
  { title: '원가 확인', desc: '발주·작업 실적·경비가 반영된 프로젝트별 예산 대비 실적을 봅니다.', to: 'cost' },
]

/** 대시보드 */
export function HomeScreen() {
  const { s, go } = usePlm()
  const { o } = useOps()
  const active = s.projects.filter((p) => p.status !== '완료')
  const backlog = o.orders.filter((x) => x.status === '진행중').reduce((a, x) => a + x.amount, 0)
  const ar = o.invoices.filter((i) => i.status === '발행').reduce((a, i) => a + i.amount, 0)
  const todo = [
    { n: s.approvals.filter((a) => a.status === '진행중').length, l: '결재 대기', to: 'approval' },
    { n: o.quotes.filter((q) => q.status === '제출').length, l: '결과 대기 견적', to: 'quote' },
    { n: s.units.filter((u) => u.state === '작업중' || u.state === '검토중').length, l: '배포 전 BOM Unit', to: 'release' },
    { n: o.receipts.filter((r) => r.status === '검사대기').length, l: '수입검사 대기', to: 'iqc' },
    { n: o.wos.filter((w) => w.status !== '완료' && w.due < TODAY).length, l: '납기 지난 작업지시', to: 'prodboard' },
    { n: o.ncrs.filter((n) => n.status !== '종결').length, l: '미종결 부적합', to: 'ncr' },
    { n: o.shipments.filter((x) => x.status === '출하대기').length, l: '출하 대기', to: 'ship' },
    { n: o.invoices.filter((i) => i.status === '청구예정' && i.plannedDate <= TODAY).length, l: '청구일 지난 미발행', to: 'billing' },
    { n: o.as.filter((t) => t.status !== '완료').length, l: '진행 중 A/S', to: 'as' },
  ]
  return (
    <div className="screen">
      <PageHead crumb="홈" title="대시보드" desc={`${TODAY} 기준 · 수주 → 설계 → 구매 → 제작 → 검사 → 출하·설치 → 정산까지 한 화면에서 봅니다. 모든 숫자와 카드는 눌러서 해당 메뉴로 이동합니다.`} />
      <div className="ws-hello"><h2>류영식님, 오늘 처리할 일이 {todo.reduce((a, t) => a + t.n, 0)}건 있습니다</h2><span>{TODAY} 기준 · 카드를 누르면 해당 목록이 그 조건으로 열립니다</span></div>
      <div className="ws-cards">
        {([
          { l: '진행 프로젝트', v: active.length, sub: `납기 30일 이내 ${active.filter((p) => dateDiff(TODAY, p.due) <= 30).length}건`, ico: 'folder', to: 'schedule' },
          { l: '수주 잔고', v: `${(backlog / 1e8).toFixed(1)}억`, sub: `진행 수주 ${o.orders.filter((x) => x.status === '진행중').length}건`, ico: 'briefcase', to: 'salesorder' },
          { l: '미수금', v: `${(ar / 1e8).toFixed(2)}억`, sub: `발행 후 미입금 ${o.invoices.filter((i) => i.status === '발행').length}건`, ico: 'coins', to: 'billing', tone: ar ? 'warn' : '' },
          { l: '결재 대기', v: todo[0].n, sub: '내가 결재할 문서', ico: 'stamp', to: 'approval', tone: todo[0].n ? 'warn' : '' },
          { l: '진행 작업지시', v: o.wos.filter((w) => w.status !== '완료').length, sub: `납기 지남 ${o.wos.filter((w) => w.status !== '완료' && w.due < TODAY).length}건`, ico: 'factory', to: 'wo', tone: o.wos.filter((w) => w.status !== '완료' && w.due < TODAY).length ? 'bad' : '' },
          { l: '미종결 부적합', v: todo[5].n, sub: `조치중 ${o.ncrs.filter((n) => n.status === '조치중').length}건`, ico: 'shield', to: 'ncr', tone: todo[5].n ? 'bad' : 'good' },
        ] as const).map((c) => (
          <button key={c.l} className={`ws-card ${'tone' in c ? c.tone : ''}`} onClick={() => go(c.to)}>
            <span className="wc-top">{c.l}<span className="wc-ico"><Icon name={c.ico} size={15} /></span></span>
            <b>{c.v}</b><small>{c.sub}</small><span className="wc-go">목록 보기 →</span>
          </button>
        ))}
      </div>
      <div className="home-grid">
        <div className="content-card" style={{ minHeight: 0 }}>
          <div className="card-head"><b>프로젝트 진행 현황</b><span className="link small" onClick={() => go('schedule')}>일정·진척 보기</span></div>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>프로젝트</th><th>고객사</th><th>진행 단계</th><th>전체 진척</th><th>납기</th></tr></thead>
            <tbody>{s.projects.map((p) => {
              const pr = phaseProgress(p.no, o, s)
              const ov = Math.round(Object.values(pr).reduce((a, v) => a + v, 0) / 6)
              const d = dateDiff(TODAY, p.due)
              const idx = STAGES.indexOf(p.status)
              return (
                <tr key={p.no} className="click" onClick={() => go('schedule', p.no)}>
                  <td><b>{p.no}</b> {p.name}</td><td>{p.customer}</td>
                  <td><div className="mini-pipe">{STAGES.map((st, i) => <i key={st} title={st} className={i < idx ? 'done' : i === idx ? 'on' : ''} />)}</div><span className="small">{p.status}</span></td>
                  <td><Progress v={ov} w={130} /></td>
                  <td>{p.due} {p.status !== '완료' && <span className={`small ${d < 14 ? 'err-text' : 'muted'}`}>{d >= 0 ? `D-${d}` : `D+${-d}`}</span>}</td>
                </tr>)
            })}</tbody>
          </table></div>
        </div>
        <div className="content-card" style={{ minHeight: 0 }}>
          <div className="card-head"><b>오늘 할 일</b></div>
          <div className="todo">{todo.map((t) => <div key={t.l} className={`td ${t.n ? '' : 'zero'}`} onClick={() => go(t.to)}><span>{t.l}</span><b>{t.n}</b><Icon name="chev" size={14} /></div>)}</div>
        </div>
      </div>
      <div className="content-card" style={{ minHeight: 0, flex: 'none' }}>
        <div className="card-head"><b>데모 시나리오 — 순서대로 눌러 보세요</b><span className="muted small">데이터는 브라우저 메모리에만 저장되며, 새로고침하면 처음 상태로 돌아갑니다.</span></div>
        <div className="scenario">{SCENARIO.map((x, i) => (
          <div key={x.title} className="sc" onClick={() => go(x.to, x.param)}>
            <span className="n">{i + 1}</span><div><b>{x.title}</b><p>{x.desc}</p></div>
          </div>))}</div>
      </div>
    </div>
  )
}

/** 고객사 관리 */
export function CustomerScreen() {
  const { s, toast } = usePlm()
  const { o, saveCustomer } = useOps()
  const [edit, setEdit] = useState<{ c: Customer; orig?: string } | null>(null)
  const blank: Customer = { name: '', bizNo: '', ceo: '', manager: '', tel: '', email: '', site: '', grade: 'B' }
  const chk = useChecks(o.customers.map((c) => c.name))
  return (
    <div className="screen">
      <PageHead crumb="기준정보" title="고객사 관리" desc="고객사 기본 정보와 설치 현장 주소입니다. 견적·수주·출하(설치 현장)·A/S에서 이 정보를 씁니다.">
        <button className="btn primary" onClick={() => setEdit({ c: blank })}><Icon name="plus" />고객사 등록</button>
      </PageHead>
      <GridBar name="고객사" total={o.customers.length} picked={chk.picked.length} />
      <div className="content-card"><div className="tbl-wrap">
        <table className="tbl">
          <thead><tr>{chk.head}<th>고객사</th><th className="c">등급</th><th>사업자번호</th><th>대표</th><th>담당자</th><th>연락처</th><th>이메일</th><th>설치 현장</th><th className="r">수주</th><th className="r">수주 금액</th><th /></tr></thead>
          <tbody>{o.customers.map((c) => {
            const os = o.orders.filter((x) => x.customer === c.name)
            return (
              <tr key={c.name} className={chk.has(c.name) ? 'checked' : ''}>{chk.cell(c.name)}<td><b>{c.name}</b></td><td className="c"><Badge v={c.grade} t={c.grade === 'A' ? 'green' : c.grade === 'B' ? 'blue' : 'gray'} /></td><td>{c.bizNo}</td><td>{c.ceo}</td><td>{c.manager}</td><td>{c.tel}</td><td>{c.email}</td><td>{c.site}</td><td className="r">{os.length}</td><td className="r">{won(os.reduce((a, x) => a + x.amount, 0))}</td>
                <td><button className="btn sm" onClick={() => setEdit({ c: { ...c }, orig: c.name })}>수정</button></td></tr>)
          })}</tbody>
          <tfoot><tr><td /><td colSpan={8} className="c">합계</td><td className="r">{o.orders.length}</td><td className="r">{won(o.orders.reduce((a, x) => a + x.amount, 0))}</td><td /></tr></tfoot>
        </table>
      </div></div>
      {edit && (
        <Modal title={edit.orig ? `${edit.orig} 수정` : '고객사 등록'} onClose={() => setEdit(null)} foot={<><button className="btn" onClick={() => setEdit(null)}>취소</button><button className="btn primary" disabled={!edit.c.name || (!edit.orig && o.customers.some((x) => x.name === edit.c.name))} onClick={() => { saveCustomer(edit.c, edit.orig); setEdit(null); toast('고객사를 저장했습니다.') }}>저장</button></>}>
          <div className="form-grid">
            {([['name', '고객사명'], ['bizNo', '사업자번호'], ['ceo', '대표자'], ['manager', '담당자'], ['tel', '연락처'], ['email', '이메일']] as const).map(([k, l]) => <Field key={k} label={l}><input readOnly={k === 'name' && !!edit.orig && s.projects.some((p) => p.customer === edit.orig)} value={edit.c[k]} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, [k]: e.target.value } })} /></Field>)}
            <Field label="등급"><select value={edit.c.grade} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, grade: e.target.value as Customer['grade'] } })}><option>A</option><option>B</option><option>C</option></select></Field>
            <Field label="설치 현장 주소" wide><input value={edit.c.site} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, site: e.target.value } })} /></Field>
          </div>
        </Modal>
      )}
    </div>
  )
}
