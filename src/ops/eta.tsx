import { TODAY, dateDiff, lineEta } from '../plm/model'
import { usePlm } from '../plm/store'
import { Badge } from '../plm/ui'
import { useOps } from './store'

export interface EtaInfo { eta?: string; changed: boolean; woNo?: string; woStart?: string; late: number; overdue: boolean; done: boolean; ordered: number }

/**
 * 품목(프로젝트·Unit·품번)의 입고 예정 정보
 * - eta: 미입고분이 든 발주서 줄의 납기예정일(구매팀 값 우선) 중 가장 늦은 날
 * - late: 작업지시 착수일보다 며칠 늦게 들어오는지 (0이면 문제 없음)
 */
export function useEta() {
  const { s } = usePlm()
  const { o } = useOps()
  return (projectNo: string, unitCode: string, partNo: string): EtaInfo => {
    const lines = s.orders.filter((x) => x.projectNo === projectNo && x.status !== '취소' && x.status !== '반려')
      .flatMap((po) => po.lines.filter((l) => l.unitCode === unitCode && l.partNo === partNo).map((l) => ({ po, l, e: lineEta(po, l, s.prices) })))
    const ordered = lines.reduce((a, x) => a + x.l.qty, 0)
    const got = o.receipts.filter((r) => r.projectNo === projectNo && (!r.unitCode || r.unitCode === unitCode)).reduce((a, r) => a + r.lines.filter((x) => x.partNo === partNo).reduce((b, x) => b + x.qty - x.defect, 0), 0)
    const done = ordered > 0 && got >= ordered
    const eta = lines.map((x) => x.e.buyer).sort().pop()
    const wo = o.wos.find((w) => w.projectNo === projectNo && w.unitCode === unitCode && w.status !== '완료')
    const late = eta && wo && !done ? Math.max(0, dateDiff(wo.start, eta)) : 0
    return { eta, changed: lines.some((x) => x.e.changed), woNo: wo?.no, woStart: wo?.start, late, overdue: !!eta && !done && eta < TODAY, done, ordered }
  }
}

/** 입고 예정일 칸: 날짜 + 지연 경고 */
export function EtaCell({ i, compact }: { i: EtaInfo; compact?: boolean }) {
  if (i.done) return <span className="muted">입고 완료</span>
  if (!i.eta) return <span className="muted">{i.ordered ? '-' : '발주 전'}</span>
  return (
    <span className={`eta ${i.late ? 'late' : ''}`} title={i.late ? `${i.woNo} 착수일 ${i.woStart}보다 ${i.late}일 늦게 입고 예정` : i.changed ? '구매팀이 공급사 확인 후 변경한 날짜' : '발주일 + L/T 자동 계산'}>
      {i.eta}{i.changed && !compact && <i className="eta-mark">변경</i>}
      {i.late > 0 && <> <Badge v={`착수 +${i.late}일`} t="red" /></>}
      {!i.late && i.overdue && <> <Badge v="납기 경과" t="amber" /></>}
    </span>
  )
}
