import { useState, type ReactNode } from 'react'
import { TODAY, dateAdd, dateDiff } from '../plm/model'

/**
 * 3안 보기 전환: 칸반 · 목록 · 간트 · 차트
 * '건'이 단계를 이동하는 화면(작업지시, 설치·시운전, ECR, 부적합, A/S)에만 씁니다.
 * 목록 보기는 기존 그리드(정렬·필터·열 숨기기·페이지)를 그대로 보여줍니다.
 */
export type CaseItem = {
  id: string
  title: string
  sub?: string
  meta?: string
  status: string
  progress?: number
  start?: string
  end?: string
  owner?: string
  late?: boolean
  onOpen?: () => void
}
type View = '칸반' | '목록' | '간트' | '차트'
const VIEWS: View[] = ['칸반', '목록', '간트', '차트']

const TONE: Record<string, string> = {
  대기: 'gray', 접수: 'gray', 등록: 'gray', 출하대기: 'gray',
  자재불출: 'amber', 검토중: 'amber', 조치중: 'amber', 배정: 'amber', 방문예정: 'amber',
  작업중: 'blue', 설치중: 'blue', 처리중: 'blue', 진행: 'blue',
  완료: 'green', 인수완료: 'green', 종결: 'green', ECO전환: 'green',
  반려: 'red', 지연: 'red',
  요청: 'gray', 검토: 'amber', 승인: 'blue', 적용: 'green', 출하지시: 'gray', 운송: 'amber', 설치: 'blue', 인수: 'green',
}
const tone = (s: string) => TONE[s] ?? 'gray'

export function CaseViews({ name, items, statuses, lateColumn, listOnOpen, children }: { name: string; items: CaseItem[]; statuses: string[]; lateColumn?: boolean; listOnOpen?: boolean; children: ReactNode }) {
  const key = `case-view:${name}`
  const [v, setV] = useState<View>(() => { try { return (localStorage.getItem(key) as View) || '칸반' } catch { return '칸반' } })
  const pick = (x: View) => { setV(x); try { localStorage.setItem(key, x) } catch { /* 무시 */ } }
  const hasDates = items.some((i) => i.start)
  const its = listOnOpen ? items.map((i) => ({ ...i, onOpen: () => { i.onOpen?.(); pick('목록') } })) : items
  return (
    <>
      <div className="view-switch" role="tablist" aria-label="보기 전환">
        {VIEWS.filter((x) => x !== '간트' || hasDates).map((x) => <button key={x} role="tab" aria-selected={v === x} className={v === x ? 'on' : ''} onClick={() => pick(x)}>{x}</button>)}
        <span className="vs-count">{items.length}건</span>
      </div>
      {v === '목록' && children}
      {v === '칸반' && <Kanban items={its} statuses={statuses} lateColumn={lateColumn} />}
      {v === '간트' && <Gantt items={its} />}
      {v === '차트' && <Chart items={items} statuses={statuses} />}
    </>
  )
}

function Kanban({ items, statuses, lateColumn }: { items: CaseItem[]; statuses: string[]; lateColumn?: boolean }) {
  const doneSet = new Set(['완료', '인수완료', '종결', 'ECO전환', '반려', '적용', '인수'])
  const cols = lateColumn ? [...statuses.filter((s) => !doneSet.has(s)), '지연', ...statuses.filter((s) => doneSet.has(s))] : statuses
  const colOf = (i: CaseItem) => (lateColumn && i.late && !doneSet.has(i.status) ? '지연' : i.status)
  return (
    <div className="cv-kanban">
      {cols.map((c) => {
        const list = items.filter((i) => colOf(i) === c)
        return (
          <section key={c} className="cvk-col">
            <div className="cvk-head"><span className={`cvk-dot t-${tone(c)}`} /><h2>{c}</h2><span className="cvk-n">{list.length}</span></div>
            {list.map((i) => (
              <article key={i.id} className={`cvk-card ${i.onOpen ? 'click' : ''}`} onClick={i.onOpen}>
                <div className="cvk-top"><b className="cvk-id">{i.id}</b>{i.meta && <span className="cvk-meta">{i.meta}</span>}</div>
                <div className="cvk-title">{i.title}</div>
                {i.sub && <div className="cvk-sub">{i.sub}</div>}
                {i.progress !== undefined && <div className="cvk-prog"><span className="cvk-bar"><span className={`t-${tone(colOf(i))}`} style={{ width: `${i.progress}%` }} /></span><span>{i.progress}%</span></div>}
                {(i.end || i.owner) && (
                  <div className="cvk-foot">
                    <span className={i.late && !doneSet.has(i.status) ? 'late' : ''}>{i.end ? `~ ${i.end.slice(5)}` : ''}</span>
                    {i.owner && <span className="cvk-owner"><i>{i.owner[0]}</i>{i.owner}</span>}
                  </div>
                )}
              </article>
            ))}
            {!list.length && <div className="cvk-empty">없음</div>}
          </section>
        )
      })}
    </div>
  )
}

function Gantt({ items }: { items: CaseItem[] }) {
  const rows = items.filter((i) => i.start).sort((a, b) => a.start!.localeCompare(b.start!))
  if (!rows.length) return <div className="content-card pad muted">일정이 있는 건이 없습니다.</div>
  const from = dateAdd(rows.reduce((m, i) => (i.start! < m ? i.start! : m), rows[0].start!), -2)
  const to = dateAdd(rows.reduce((m, i) => { const e = i.end ?? i.start!; return e > m ? e : m }, TODAY), 3)
  const span = Math.max(7, dateDiff(from, to))
  const pct = (d: string) => (Math.min(span, Math.max(0, dateDiff(from, d))) / span) * 100
  const ticks: string[] = []
  for (let d = from; d <= to; d = dateAdd(d, 7)) ticks.push(d)
  return (
    <div className="content-card cv-gantt">
      <div className="cvg-row cvg-head"><div className="cvg-label">건</div><div className="cvg-track">{ticks.map((t) => <span key={t} className="cvg-tick" style={{ left: `${pct(t)}%` }}>{t.slice(5)}</span>)}<span className="cvg-today" style={{ left: `${pct(TODAY)}%` }}>오늘</span></div></div>
      {rows.map((i) => {
        const end = i.end ?? TODAY
        return (
          <div key={i.id} className={`cvg-row ${i.onOpen ? 'click' : ''}`} onClick={i.onOpen}>
            <div className="cvg-label"><b>{i.id}</b><span>{i.title}</span></div>
            <div className="cvg-track">
              <span className="cvg-today-line" style={{ left: `${pct(TODAY)}%` }} />
              <span className={`cvg-bar t-${tone(i.late && i.status !== '완료' ? '지연' : i.status)}`} style={{ left: `${pct(i.start!)}%`, width: `${Math.max(1.5, pct(end) - pct(i.start!))}%` }} title={`${i.start} ~ ${i.end ?? '진행 중'} · ${i.status}`}>
                {i.progress !== undefined && <span className="cvg-fill" style={{ width: `${i.progress}%` }} />}
                <em>{i.status}{i.progress !== undefined ? ` ${i.progress}%` : ''}</em>
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Chart({ items, statuses }: { items: CaseItem[]; statuses: string[] }) {
  const byStatus = statuses.map((s) => ({ k: s, n: items.filter((i) => i.status === s).length }))
  const projects = [...new Set(items.map((i) => i.sub?.split(' ')[0] ?? '-'))]
  const byProject = projects.map((p) => ({ k: p, n: items.filter((i) => (i.sub?.split(' ')[0] ?? '-') === p).length })).sort((a, b) => b.n - a.n)
  const max = Math.max(1, ...byStatus.map((x) => x.n), ...byProject.map((x) => x.n))
  const Bars = ({ title, data, colored }: { title: string; data: { k: string; n: number }[]; colored?: boolean }) => (
    <div className="cvc-card">
      <h3>{title}</h3>
      {data.map((d) => (
        <div key={d.k} className="cvc-row"><span className="cvc-k">{d.k}</span><span className="cvc-track"><span className={`cvc-bar ${colored ? `t-${tone(d.k)}` : 't-blue'}`} style={{ width: `${(d.n / max) * 100}%` }} /></span><b>{d.n}</b></div>
      ))}
    </div>
  )
  return (
    <div className="cv-charts">
      <Bars title="상태별 건수" data={byStatus} colored />
      <Bars title="프로젝트별 건수" data={byProject} />
    </div>
  )
}
