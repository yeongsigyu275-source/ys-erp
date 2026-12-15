import { SplitToggle } from '../ops/ui'
import { useEffect, useState } from 'react'
import { Icon } from '../Icon'
import { ME, fmt, poAmount } from './model'
import { usePlm } from './store'
import { Badge, PageHead } from './ui'

/** 결재함: 결재 대기 / 상신함 / 완료. 발주품의·BOM배포·ECO 공통 */
export default function ApprovalBox() {
  const { s, focus, decide, go, toast, openViewer } = usePlm()
  const [tab, setTab] = useState<'todo' | 'mine' | 'done'>('todo')
  const [cur, setCur] = useState<string | undefined>(focus.approval)
  const [comment, setComment] = useState('')
  useEffect(() => { if (focus.approval) { setCur(focus.approval); setTab('mine') } }, [focus.approval])
  const lists = {
    todo: s.approvals.filter((a) => a.status === '진행중'),
    mine: s.approvals.filter((a) => a.drafter === ME),
    done: s.approvals.filter((a) => a.status !== '진행중'),
  }
  const [kind, setKind] = useState<'' | '발주품의' | 'BOM배포' | 'ECO'>('')
  const list = lists[tab].filter((a) => !kind || a.kind === kind)
  const ap = s.approvals.find((a) => a.no === cur) ?? list[0]
  const step = ap?.steps.find((x) => x.state === '대기')
  const act = (ok: boolean) => {
    if (!ap) return
    decide(ap.no, ok, comment); setComment('')
    const last = ap.steps.filter((x) => x.state === '대기').length === 1
    toast(!ok ? `${ap.no} 반려했습니다. 기안자에게 돌아갑니다.` : last ? `${ap.no} 최종 승인되었습니다. ${ap.kind === '발주품의' ? '발주서가 발주확정으로 바뀌었습니다.' : ap.kind === 'BOM배포' ? 'BOM이 배포되어 구매로 넘어갑니다.' : 'BOM 개정·ECN 발송을 처리했습니다.'}` : `${step?.name} 승인 완료. 다음 결재자에게 넘어갑니다.`)
  }
  return (
    <div className="screen">
      <PageHead crumb="결재" title="결재함" desc="발주 품의, BOM 배포, 설계변경(ECO) 결재를 한곳에서 처리합니다. 그룹웨어(예: 아마란스) 연동 전까지 자체 결재로 동작합니다. 목업에서는 현재 결재자 대신 승인·반려할 수 있습니다." />
      <div className="split md2 dw mailbox">
        <SplitToggle name="approval" label="결재 문서" />
        <div className="mb-wrap">
          <nav className="mb-folders" aria-label="결재 폴더">
            {([['todo', '결재 대기', 'stamp'], ['mine', '상신함', 'send'], ['done', '완료', 'check']] as const).map(([k, l, ic]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Icon name={ic} size={15} /><span>{l}</span><em>{lists[k].length}</em></button>)}
            <div className="mb-sep">문서 종류</div>
            {(['', '발주품의', 'BOM배포', 'ECO'] as const).map((k) => <button key={k || 'all'} className={kind === k ? 'on sub' : 'sub'} onClick={() => setKind(k)}><span>{k || '전체'}</span><em>{lists[tab].filter((a) => !k || a.kind === k).length}</em></button>)}
          </nav>
          <div className="mb-list">
            {list.map((a) => (
              <div key={a.no} className={`mb-row ${a.no === ap?.no ? 'on' : ''} ${a.status === '진행중' ? 'unread' : ''}`} onClick={() => setCur(a.no)}>
                <div className="mb-top"><span className="mb-from">{a.drafter}</span><span className={`kind k-${a.kind}`}>{a.kind}</span><span className="mb-date">{a.date.slice(5)}</span></div>
                <div className="mb-title">{a.title}</div>
                <div className="mb-sub">{a.no}{a.amount ? ` · ${fmt(a.amount)}원` : ''} · {a.status === '진행중' ? `현재 ${a.steps.find((x) => x.state === '대기')?.name ?? '-'}` : a.status}</div>
              </div>
            ))}
            {!list.length && <div className="muted pad">문서가 없습니다.</div>}
          </div>
        </div>
        {ap ? (
          <div className="content-card scroll">
            <div className="pad">
              <div className="doc-head">
                <div><span className={`kind k-${ap.kind}`}>{ap.kind}</span><h2>{ap.title}</h2><div className="muted">{ap.no} · 기안 {ap.drafter} · {ap.date}</div></div>
                <div className="sign-boxes">
                  {ap.steps.map((x, i) => (
                    <div key={i} className={`sign ${x.state}`}>
                      <div className="sign-role">{x.role}</div>
                      <div className="sign-mark">{x.state === '승인' || x.state === '기안' ? '✓' : x.state === '반려' ? '✕' : ''}</div>
                      <div className="sign-name">{x.name}</div>
                      <div className="sign-at">{x.at ?? (x.state === '대기' ? '대기' : '')}</div>
                    </div>
                  ))}
                </div>
              </div>
              {ap.opinion && <div className="opinion"><b>상신 의견</b> {ap.opinion}</div>}
              {ap.steps.filter((x) => x.comment).map((x, i) => <div key={i} className="opinion"><b>{x.name}</b> {x.comment}</div>)}

              {ap.kind === '발주품의' && (() => {
                const pos = s.orders.filter((o) => ap.refs.includes(o.no))
                return (<>
                  <div className="section-title">발주서 {pos.length}건 · 합계 {fmt(pos.reduce((a, o) => a + poAmount(o), 0))}원 (부가세 별도)</div>
                  <table className="tbl">
                    <thead><tr><th>발주번호</th><th>공급업체</th><th>프로젝트</th><th>기준</th><th className="r">품목</th><th className="r">금액</th><th>납기</th><th className="c">상태</th></tr></thead>
                    <tbody>{pos.map((o) => <tr key={o.no} className="click" onClick={() => go('polist', o.no)}><td><a className="link">{o.no}</a></td><td>{o.supplier}</td><td>{o.projectNo}</td><td>{o.basis}{o.unitCode ? ` ${o.unitCode}` : ''}</td><td className="r">{o.lines.length}</td><td className="r">{fmt(poAmount(o))}</td><td>{o.dueDate}</td><td className="c"><Badge v={o.status} /></td></tr>)}</tbody>
                  </table>
                  <details className="mt"><summary>품목 상세 보기</summary>
                    <table className="tbl"><thead><tr><th>공급업체</th><th>품번</th><th>품명</th><th>규격/재질</th><th className="r">수량</th><th className="r">단가</th><th className="r">금액</th></tr></thead>
                      <tbody>{pos.flatMap((o) => o.lines.map((l, i) => <tr key={o.no + i}><td>{o.supplier}</td><td><a className="link" onClick={() => openViewer(l.partNo)}>{l.partNo}</a></td><td>{l.name}</td><td>{l.spec || l.material}</td><td className="r">{l.qty}</td><td className="r">{fmt(l.price)}</td><td className="r">{fmt(l.qty * l.price)}</td></tr>))}</tbody></table>
                  </details>
                </>)
              })()}
              {ap.kind === 'BOM배포' && ap.refs.map((k) => {
                const [p, c] = k.split('-'); const u = s.units.find((x) => x.projectNo === p && x.code === c)
                const lines = s.bom.filter((l) => l.projectNo === p && l.unitCode === c)
                return <div key={k} className="ref-card"><b>{k} {u?.name}</b> <Badge v={u?.state ?? ''} /> <span className="muted">품목 {lines.length}건 · 가공 {lines.filter((l) => l.proc === '가공').length} · 구매 {lines.filter((l) => l.proc === '구매').length}</span> <a className="link" onClick={() => go('bom', k)}>BOM 보기</a></div>
              })}
              {ap.kind === 'ECO' && (() => {
                const e = s.ecos.find((x) => x.no === ap.refs[0])
                return e ? <div className="ref-card"><b>{e.no}</b> {e.title} <Badge v={e.status} /> <span className="muted">대상 {e.items.length}건 · 적용 {e.applyPoint}</span> <a className="link" onClick={() => go('eco', e.no)}>ECO 보기</a>
                  <table className="tbl mt"><thead><tr><th>품번</th><th>품명</th><th>구분</th><th>변경 전</th><th>변경 후</th><th>새 REV</th><th>처리 방침</th></tr></thead>
                    <tbody>{e.items.map((it) => <tr key={it.partNo}><td>{it.partNo}</td><td>{it.name}</td><td>{it.change}</td><td>{it.before}</td><td>{it.after}</td><td>{it.newRev}</td><td>{it.policy}</td></tr>)}</tbody></table></div> : null
              })()}

              {ap.status === '진행중' && step && (
                <div className="decide">
                  <div className="muted small">현재 결재자: <b>{step.name}</b> ({step.role})</div>
                  <textarea className="ta" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="결재 의견 (선택)" />
                  <div className="row-end"><button className="btn" onClick={() => act(false)}><Icon name="x" />반려</button><button className="btn primary" onClick={() => act(true)}><Icon name="check" />승인</button></div>
                </div>
              )}
            </div>
          </div>
        ) : <div className="content-card"><div className="empty">문서를 고르세요.</div></div>}
      </div>
    </div>
  )
}
