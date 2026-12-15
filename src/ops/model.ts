// =================================================================
// 설비 제조 ERP 운영 데이터 모델
// 영업(견적·수주·매출) → 자재(입고·불출) → 생산(작업지시·실적) → 품질(수입검사·FAT·부적합)
// → 출하·설치·A/S → 원가. 설계·구매 데이터(plm/model)와 프로젝트 번호로 연결됩니다.
// =================================================================
import * as M from '../plm/model'

export const STAFF_SALES = ['김민준', '이서연', '박지훈', '최유진', '정도윤', M.ME]
export const LABOR_RATE = 45000 // 시간당 노무비 (원)
export const TEAMS = ['조립1팀', '조립2팀', '전장팀']
export const WORKERS = ['한승우', '오예린', '윤서준', '임지아', '강하은', '장태호', '서민재']
/** 작업자 소속 (백엔드 연결 후에는 인사 마스터에서 가져옴) */
export const WORKER_TEAM: Record<string, string> = { 한승우: '조립1팀', 오예린: '조립1팀', 강하은: '조립2팀', 장태호: '조립2팀', 윤서준: '전장팀', 임지아: '전장팀', 서민재: '전장팀' }
/** 작업구분과 할증률: 잔업(연장)·특근(휴일 8시간 이내)은 통상임금의 1.5배 */
export const WORK_KINDS = ['정규', '잔업', '특근'] as const
export type WorkKind = (typeof WORK_KINDS)[number]
export const KIND_RATE: Record<WorkKind, number> = { 정규: 1, 잔업: 1.5, 특근: 1.5 }
export const ENGINEERS = ['장태호', '서민재', '윤서준']
export const INSPECTORS = ['임지아', '강하은']
export const WO_STEPS = ['기구 조립', '배선', '공압 배관', '단동 시운전'] as const
export const FAT_ITEMS = ['외관·도장 상태', '주요 치수', '안전 커버·인터록', '전기 절연·접지', '단동 동작', '연동 자동운전', '사이클 타임', '고객 사양 충족']
export const INSTALL_STEPS = ['반입·설치', '전원·유틸리티 연결', '레벨링·정렬', '단동 시운전', '연동 시운전', 'SAT 고객 입회', '운전 교육']
export const PAY_TERMS = [{ name: '계약금', rate: 30 }, { name: '중도금', rate: 40 }, { name: '잔금', rate: 30 }]

export interface Customer { name: string; bizNo: string; ceo: string; manager: string; tel: string; email: string; site: string; grade: 'A' | 'B' | 'C' }
export interface QuoteLine { name: string; qty: number; price: number; cost: number }
export type QuoteStatus = '작성중' | '제출' | '수주확정' | '실주'
export interface Quote { no: string; date: string; customer: string; title: string; equipment: string; qty: number; validUntil: string; owner: string; status: QuoteStatus; lines: QuoteLine[]; orderNo?: string; note: string; lostReason?: string }
export interface SalesOrder { no: string; date: string; quoteNo?: string; customer: string; projectNo: string; title: string; equipment: string; qty: number; amount: number; due: string; pm: string; status: '진행중' | '완료' }
export interface Budget { projectNo: string; material: number; labor: number; expense: number }
export type InvoiceStatus = '청구예정' | '발행' | '수금완료'
export interface Invoice { no: string; projectNo: string; customer: string; milestone: string; rate: number; amount: number; plannedDate: string; issueDate?: string; status: InvoiceStatus; collectedAt?: string }
export interface RcvLine { partNo: string; name: string; proc: M.Proc; qty: number; defect: number; insp?: M.InspType; checkQty?: number }
export type RcvStatus = '검사대기' | '합격' | '부분합격' | '불합격' | '무검사입고'
export interface Receipt { no: string; date: string; poNo: string; supplier: string; projectNo: string; unitCode?: string; lines: RcvLine[]; status: RcvStatus; assignee?: string; dueAt?: string; inspector?: string; inspectedAt?: string; note?: string }
/** 화면 내 알림 (운영: 메일·알림톡·그룹웨어로도 발송) */
export interface Notice { id: number; at: string; to: string; kind: '검사요청' | '검사지연' | '결재'; title: string; body: string; screen: string; param?: string; read: boolean }
export type MoveType = '입고' | '불출' | '반품' | '조정'
export interface Move { date: string; type: MoveType; partNo: string; name: string; qty: number; ref: string; projectNo?: string }
export type WoStatus = '대기' | '자재불출' | '작업중' | '완료'
export interface WorkOrder { no: string; date: string; projectNo: string; unitCode: string; unitName: string; team: string; start: string; due: string; status: WoStatus; steps: Record<string, number>; issued: Record<string, number>; doneAt?: string }
export interface WorkLog { id: number; date: string; woNo: string; worker: string; step: string; hours: number; note: string; kind?: WorkKind }
/** 실적 한 건의 노무비 = 시간 × 단가 × 작업구분 할증 */
export const logCost = (l: Pick<WorkLog, 'hours' | 'kind'>) => Math.round(l.hours * LABOR_RATE * KIND_RATE[l.kind ?? '정규'])
export type FatResult = '미검사' | '합격' | '불합격' | '조건부'
export interface Fat { no: string; projectNo: string; machine: number; date: string; witness: string; inspector: string; items: { name: string; result: FatResult; note: string }[]; status: '예정' | '진행중' | '합격' | '불합격' }
export type NcrStatus = '등록' | '조치중' | '종결'
export interface Ncr { no: string; date: string; source: '수입검사' | '공정' | 'FAT' | '고객'; projectNo: string; partNo: string; name: string; qty: number; desc: string; disposition: '재작업' | '반품' | '특채' | '폐기' | '미정'; cause: string; action: string; owner: string; status: NcrStatus; ref?: string; ecrNo?: string }
export interface Shipment { no: string; projectNo: string; machine: number; planDate: string; shipDate?: string; site: string; carrier: string; vehicle: string; status: '출하대기' | '출하완료' }
export interface Install { no: string; projectNo: string; machine: number; site: string; engineer: string; start: string; end?: string; steps: Record<string, boolean>; status: '설치중' | '인수완료'; acceptedBy?: string }
export type AsStatus = '접수' | '배정' | '처리중' | '완료'
export interface AsTicket { no: string; date: string; projectNo: string; customer: string; machine: number; symptom: string; paid: boolean; engineer?: string; visitDate?: string; action?: string; cost: number; status: AsStatus }
export interface Expense { id: number; date: string; projectNo: string; category: '재료비' | '외주비' | '운송비' | '출장비' | '기타경비'; desc: string; amount: number }
export interface Milestone { name: string; start: string; end: string }

const add = M.dateAdd
const T = M.TODAY

// ---------- 고객사 ----------
export const CUSTOMERS: Customer[] = [
  { name: '대성모빌리티', bizNo: '124-81-23456', ceo: '정대성', manager: '김태윤 책임', tel: '031-8040-1100', email: 'tykim@daesungmob.example', site: '충북 오창 2공장', grade: 'A' },
  { name: '유니온디스플레이', bizNo: '135-86-77881', ceo: '이현우', manager: '박소영 수석', tel: '041-530-2200', email: 'sypark@uniondisp.example', site: '충남 아산 탕정 A동', grade: 'A' },
  { name: '서해중공업', bizNo: '312-81-45120', ceo: '최서해', manager: '한정민 과장', tel: '055-280-3300', email: 'jmhan@seohae.example', site: '경남 창원 성산공장', grade: 'B' },
  { name: '그린에너지솔루션', bizNo: '220-87-33019', ceo: '오그린', manager: '문지호 책임', tel: '043-210-4400', email: 'jhmoon@greenes.example', site: '충북 청주 오송 셀동', grade: 'A' },
  { name: '한빛전자', bizNo: '107-81-11223', ceo: '한빛나', manager: '신동현 차장', tel: '031-610-5500', email: 'dhshin@hanbit.example', site: '경기 평택 고덕', grade: 'B' },
  { name: '코리아로보틱스', bizNo: '214-88-90112', ceo: '김로봇', manager: '유하람 매니저', tel: '032-850-6600', email: 'hryu@korearobo.example', site: '인천 송도 R&D센터', grade: 'C' },
  { name: '미래정밀', bizNo: '418-81-60070', ceo: '임미래', manager: '조은비 대리', tel: '063-470-7700', email: 'ebjo@miraepre.example', site: '전북 군산 산단', grade: 'C' },
]

// ---------- 견적 ----------
const ql = (name: string, qty: number, price: number, rate = 0.74): QuoteLine => ({ name, qty, price, cost: Math.round(price * rate / 1000) * 1000 })
export const QUOTES: Quote[] = [
  { no: 'QT-2604-003', date: '2026-03-12', customer: '유니온디스플레이', title: '디스플레이 라미네이터 1식', equipment: 'LM-1229 라미네이터', qty: 1, validUntil: '2026-04-11', owner: '정도윤', status: '수주확정', orderNo: 'SO-2604-001', note: '', lines: [ql('라미네이팅 Unit', 1, 210000000), ql('필름 공급 Unit', 1, 96000000), ql('제어반·SW', 1, 74000000), ql('설치·시운전', 1, 18000000, 0.6)] },
  { no: 'QT-2606-011', date: '2026-05-28', customer: '그린에너지솔루션', title: '이차전지 탭 용접기 2대', equipment: 'TW-1235 탭 용접기', qty: 2, validUntil: '2026-06-27', owner: '최유진', status: '수주확정', orderNo: 'SO-2606-002', note: '', lines: [ql('용접 Unit (초음파)', 2, 145000000), ql('셀 이송 Unit', 2, 62000000), ql('제어반·HMI', 2, 38000000), ql('설치·시운전', 2, 9000000, 0.6)] },
  { no: 'QT-2609-007', date: '2026-08-30', customer: '유니온디스플레이', title: 'OLED 셀 비전 검사기', equipment: 'IV-1251 비전검사기', qty: 1, validUntil: '2026-09-29', owner: '이서연', status: '수주확정', orderNo: 'SO-2609-004', note: '', lines: [ql('프레임·로딩 Unit', 1, 88000000), ql('비전 Unit (카메라 6EA)', 1, 176000000), ql('언로딩 Unit', 1, 54000000), ql('검사 SW', 1, 60000000, 0.55), ql('설치·시운전', 1, 12000000, 0.6)] },
  { no: 'QT-2609-012', date: '2026-09-18', customer: '대성모빌리티', title: '2차전지 노칭 설비 2대', equipment: 'NT-1248 노칭기', qty: 2, validUntil: '2026-10-18', owner: '김민준', status: '수주확정', orderNo: 'SO-2610-005', note: '', lines: [ql('공급·노칭 Unit', 2, 168000000), ql('이송·배출 Unit', 2, 74000000), ql('프레임·제어반', 2, 51000000), ql('설치·시운전', 2, 11000000, 0.6)] },
  { no: 'QT-2611-002', date: '2026-11-03', customer: '서해중공업', title: '로봇 용접 셀 3기', equipment: 'RW-1260 용접셀', qty: 3, validUntil: '2026-12-03', owner: '박지훈', status: '수주확정', orderNo: 'SO-2611-006', note: '', lines: [ql('베이스·지그 Unit', 3, 72000000), ql('로봇 Unit (6축 로봇 포함)', 3, 128000000, 0.8), ql('안전펜스·제어반', 3, 34000000), ql('설치·시운전', 3, 8000000, 0.6)] },
  { no: 'QT-2611-009', date: '2026-11-22', customer: '한빛전자', title: '반도체 웨이퍼 이송 로봇 셀', equipment: 'WT-신규 웨이퍼 이송셀', qty: 1, validUntil: '2026-12-22', owner: '김민준', status: '제출', note: '경쟁 PT 12/18 예정', lines: [ql('EFEM 프레임', 1, 92000000), ql('웨이퍼 이송 로봇', 1, 135000000, 0.82), ql('얼라이너·로드포트', 1, 64000000), ql('설치·시운전', 1, 10000000, 0.6)] },
  { no: 'QT-2612-001', date: '2026-12-04', customer: '미래정밀', title: '자동차 부품 리크 테스터 2대', equipment: 'LT-신규 리크테스터', qty: 2, validUntil: '2027-01-03', owner: '이서연', status: '작성중', note: '사양 협의 중', lines: [ql('리크 테스트 Unit', 2, 48000000), ql('로딩 지그', 2, 16000000), ql('제어반', 2, 12000000)] },
  { no: 'QT-2610-004', date: '2026-10-06', customer: '코리아로보틱스', title: '협동로봇 조립 지그 라인', equipment: 'CJ-지그라인', qty: 1, validUntil: '2026-11-05', owner: '박지훈', status: '실주', lostReason: '가격 (경쟁사 대비 12% 높음)', note: '', lines: [ql('조립 지그 6스테이션', 1, 84000000), ql('컨베이어', 1, 22000000)] },
]
export const quoteAmount = (q: { lines: QuoteLine[] }) => q.lines.reduce((a, l) => a + l.qty * l.price, 0)
export const quoteCost = (q: { lines: QuoteLine[] }) => q.lines.reduce((a, l) => a + l.qty * l.cost, 0)

// ---------- 수주 ----------
const so = (no: string, quoteNo: string, projectNo: string, status: SalesOrder['status'] = '진행중'): SalesOrder => {
  const q = QUOTES.find((x) => x.no === quoteNo)!
  const p = M.PROJECTS.find((x) => x.no === projectNo)!
  return { no, date: p.orderDate, quoteNo, customer: q.customer, projectNo, title: p.name, equipment: q.equipment, qty: q.qty, amount: quoteAmount(q), due: p.due, pm: p.pm, status }
}
export const ORDERS: SalesOrder[] = [
  so('SO-2611-006', 'QT-2611-002', '1260'), so('SO-2610-005', 'QT-2609-012', '1248'), so('SO-2609-004', 'QT-2609-007', '1251'),
  so('SO-2606-002', 'QT-2606-011', '1235'), so('SO-2604-001', 'QT-2604-003', '1229', '완료'),
]

// ---------- 실행예산 (견적 원가 기준) ----------
export const BUDGETS: Budget[] = ORDERS.map((o) => {
  const c = quoteCost(QUOTES.find((q) => q.no === o.quoteNo)!)
  return { projectNo: o.projectNo, material: Math.round(c * 0.62 / 1e5) * 1e5, labor: Math.round(c * 0.2 / 1e5) * 1e5, expense: Math.round(c * 0.08 / 1e5) * 1e5 }
})

// ---------- 매출 청구 (계약금/중도금/잔금) ----------
export const INVOICES: Invoice[] = []
{
  let n = 0
  const st: Record<string, InvoiceStatus[]> = { '1229': ['수금완료', '수금완료', '수금완료'], '1235': ['수금완료', '수금완료', '청구예정'], '1251': ['수금완료', '발행', '청구예정'], '1248': ['발행', '청구예정', '청구예정'], '1260': ['청구예정', '청구예정', '청구예정'] }
  ORDERS.slice().reverse().forEach((o) => {
    const p = M.PROJECTS.find((x) => x.no === o.projectNo)!
    const plan = [add(o.date, 14), add(o.date, Math.round((M.dateDiff(o.date, p.due)) * 0.6)), add(p.due, 20)]
    PAY_TERMS.forEach((t, i) => {
      const status = st[o.projectNo][i]
      n++
      INVOICES.push({ no: `INV-${o.projectNo}-${i + 1}`, projectNo: o.projectNo, customer: o.customer, milestone: t.name, rate: t.rate, amount: Math.round(o.amount * t.rate / 100), plannedDate: plan[i], status, issueDate: status !== '청구예정' ? plan[i] : undefined, collectedAt: status === '수금완료' ? add(plan[i], 30) : undefined })
    })
  })
  void n
}

// ---------- 입고·수입검사 (1251 발주분) ----------
export const RECEIPTS: Receipt[] = []
export const NOTICES: Notice[] = []
export const MOVES: Move[] = []
/** 시드 입고로 생긴 재고 (plm 재고에 더해짐) */
export const SEED_STOCK: Record<string, number> = {}
{
  let n = 0
  const pos1251 = M.ORDERS.filter((o) => o.projectNo === '1251' && o.status === '발주확정')
  pos1251.forEach((po) => {
    if (po.unitCode === '03') return // 아직 미입고
    const pending = po.unitCode === '02' && po.supplier === '대성가공'
    const failed = po.unitCode === '02' && po.supplier === '성원금속'
    const date = po.unitCode === '01' ? add(po.date, 10) : add(po.date, 12)
    const lines: RcvLine[] = po.lines.map((l, i) => { const pr = M.PRICES.find((x) => x.partNo === l.partNo); return { partNo: l.partNo, name: l.name, proc: l.proc, qty: l.qty, defect: failed && i === 0 ? Math.min(l.qty, 2) : 0, insp: pr?.insp ?? '전수', checkQty: M.inspQty(pr, l.qty) } })
    const qcs = po.lines.map((l) => M.PRICES.find((x) => x.partNo === l.partNo)?.qc).filter((x): x is string => !!x && x !== '-')
    const assignee = qcs[0] ?? '임지아'
    const status: RcvStatus = pending ? '검사대기' : failed ? '부분합격' : '합격'
    const no = `GR-${date.slice(2, 4)}${date.slice(5, 7)}-${String(++n).padStart(4, '0')}`
    RECEIPTS.push({ no, date, poNo: po.no, supplier: po.supplier, projectNo: po.projectNo, unitCode: po.unitCode, lines, status, assignee, dueAt: add(date, 2), inspector: pending ? undefined : assignee, inspectedAt: pending ? undefined : add(date, 1), note: failed ? '탭 위치 치수 불량 (도면 대비 +0.4mm)' : '' })
    if (pending) {
      NOTICES.push({ id: NOTICES.length + 1, at: date, to: assignee, kind: '검사요청', title: `${no} 수입검사 요청`, body: `${po.supplier} · ${po.projectNo}-${po.unitCode} · ${lines.length}품목 (검사 기한 ${add(date, 2)})`, screen: 'iqc', param: no, read: false })
      if (add(date, 2) < T) NOTICES.push({ id: NOTICES.length + 1, at: add(date, 3), to: M.QC_LEAD, kind: '검사지연', title: `${no} 검사 기한 초과`, body: `담당 ${assignee} · 기한 ${add(date, 2)} 경과, 아직 판정 전입니다.`, screen: 'iqc', param: no, read: false })
    }
    if (!pending) lines.forEach((l) => {
      const ok = l.qty - l.defect
      if (ok <= 0) return
      SEED_STOCK[l.partNo] = (SEED_STOCK[l.partNo] ?? 0) + ok
      MOVES.push({ date: add(date, 1), type: '입고', partNo: l.partNo, name: l.name, qty: ok, ref: no, projectNo: po.projectNo })
    })
  })
}

// ---------- 작업지시 ----------
const unitNeed = (projectNo: string, unitCode: string) => {
  const p = M.PROJECTS.find((x) => x.no === projectNo)!
  const lines = M.BOM.filter((l) => l.projectNo === projectNo && l.unitCode === unitCode)
  return lines.filter((l) => l.proc !== '조립').map((l) => ({ partNo: l.partNo, name: l.name, proc: l.proc, need: M.unitQty(l, lines) * p.qty }))
}
const steps = (...v: number[]) => Object.fromEntries(WO_STEPS.map((s, i) => [s, v[i] ?? 0]))
export const WORK_ORDERS: WorkOrder[] = []
export const WORK_LOGS: WorkLog[] = []
{
  const mk = (unitCode: string, status: WoStatus, st: Record<string, number>, start: string, due: string, team: string) => {
    const u = M.UNITS.find((x) => x.projectNo === '1251' && x.code === unitCode)!
    const no = `WO-1251-${unitCode}`
    const issued: Record<string, number> = {}
    if (status !== '대기') unitNeed('1251', unitCode).forEach((x) => {
      const have = SEED_STOCK[x.partNo] ?? 0
      const q = Math.min(have, x.need)
      if (q > 0) { issued[x.partNo] = q; SEED_STOCK[x.partNo] = have - q; MOVES.push({ date: start, type: '불출', partNo: x.partNo, name: x.name, qty: -q, ref: no, projectNo: '1251' }) }
    })
    WORK_ORDERS.push({ no, date: add(start, -2), projectNo: '1251', unitCode, unitName: u.name, team, start, due, status, steps: st, issued, doneAt: status === '완료' ? add(T, -3) : undefined })
  }
  mk('01', '완료', steps(100, 100, 100, 100), '2026-12-01', '2026-12-10', '조립1팀')
  mk('02', '작업중', steps(60, 20, 0, 0), '2026-12-08', '2026-12-19', '조립2팀')
  mk('03', '대기', steps(), '2026-12-16', '2026-12-26', '조립1팀')
  let id = 0
  const log = (date: string, woNo: string, worker: string, step: string, hours: number, note = '', kind: WorkKind = '정규') => WORK_LOGS.push({ id: ++id, date, woNo, worker, step, hours, note, kind })
  ;['2026-12-01', '2026-12-02', '2026-12-03'].forEach((d) => { log(d, 'WO-1251-01', '한승우', '기구 조립', 8); log(d, 'WO-1251-01', '오예린', '기구 조립', 8) })
  ;['2026-12-04', '2026-12-05'].forEach((d) => log(d, 'WO-1251-01', '윤서준', '배선', 8))
  log('2026-12-08', 'WO-1251-01', '임지아', '공압 배관', 6); log('2026-12-09', 'WO-1251-01', '윤서준', '단동 시운전', 7, '서보 원점 복귀 확인')
  ;['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'].forEach((d) => log(d, 'WO-1251-02', '강하은', '기구 조립', 8))
  log('2026-12-11', 'WO-1251-02', '윤서준', '배선', 4, '덕트 배치')
  log('2026-12-03', 'WO-1251-01', '오예린', '기구 조립', 2, '프레임 레벨링 마무리', '잔업')
  log('2026-12-10', 'WO-1251-02', '강하은', '기구 조립', 3, '', '잔업')
  log('2026-12-12', 'WO-1251-02', '강하은', '기구 조립', 6, '토요 특근 · 납기 대응', '특근')
  log('2026-12-12', 'WO-1251-02', '서민재', '배선', 6, '토요 특근', '특근')
}

// ---------- FAT · 부적합 ----------
const fatItems = (r: FatResult) => FAT_ITEMS.map((name) => ({ name, result: r, note: '' }))
export const FATS: Fat[] = [
  { no: 'FAT-1229-1', projectNo: '1229', machine: 1, date: '2026-09-10', witness: '박소영 수석 (유니온디스플레이)', inspector: '임지아', items: fatItems('합격'), status: '합격' },
  { no: 'FAT-1235-1', projectNo: '1235', machine: 1, date: '2026-11-20', witness: '문지호 책임 (그린에너지솔루션)', inspector: '임지아', items: fatItems('합격'), status: '합격' },
  { no: 'FAT-1235-2', projectNo: '1235', machine: 2, date: '2026-12-11', witness: '문지호 책임 (그린에너지솔루션)', inspector: '강하은', items: FAT_ITEMS.map((name, i) => ({ name, result: i === 6 ? '조건부' : '합격', note: i === 6 ? '목표 4.0s → 측정 4.3s, 출하 전 튜닝 조건' : '' })), status: '합격' },
]
const failRcv = RECEIPTS.find((r) => r.status === '부분합격')
export const NCRS: Ncr[] = [
  ...(failRcv ? [{ no: 'NCR-26-021', date: failRcv.inspectedAt!, source: '수입검사' as const, projectNo: '1251', partNo: failRcv.lines[0].partNo, name: failRcv.lines[0].name, qty: failRcv.lines[0].defect, desc: '탭 위치 치수 불량 (도면 대비 +0.4mm)', disposition: '반품' as const, cause: '협력사 가공 원점 설정 오류', action: '성원금속 재가공 후 재입고 요청 (12/16)', owner: '임지아', status: '조치중' as const, ref: failRcv.no }] : []),
  { no: 'NCR-26-019', date: '2026-11-21', source: 'FAT', projectNo: '1235', partNo: '-', name: '용접 Unit 혼 마모', qty: 1, desc: 'FAT 중 용접 강도 편차 발생 (인장 시험 12% 편차)', disposition: '재작업', cause: '혼 표면 거칠기 관리 미흡', action: '혼 교체 및 연마 기준서 개정', owner: '강하은', status: '종결' },
  { no: 'NCR-26-022', date: '2026-12-10', source: '공정', projectNo: '1251', partNo: M.BOM.find((l) => l.projectNo === '1251' && l.unitCode === '02' && l.proc === '가공')!.partNo, name: M.BOM.find((l) => l.projectNo === '1251' && l.unitCode === '02' && l.proc === '가공')!.name, qty: 1, desc: '조립 시 볼트 체결 간섭', disposition: '미정', cause: '', action: '', owner: '한승우', status: '등록' },
]

// ---------- 출하 · 설치 · A/S ----------
export const SHIPMENTS: Shipment[] = [
  { no: 'SH-2609-001', projectNo: '1229', machine: 1, planDate: '2026-09-20', shipDate: '2026-09-20', site: '충남 아산 탕정 A동', carrier: '한진정밀물류', vehicle: '5톤 윙바디 + 무진동', status: '출하완료' },
  { no: 'SH-2612-001', projectNo: '1235', machine: 1, planDate: '2026-12-02', shipDate: '2026-12-02', site: '충북 청주 오송 셀동', carrier: '한진정밀물류', vehicle: '11톤 무진동', status: '출하완료' },
  { no: 'SH-2612-002', projectNo: '1235', machine: 2, planDate: '2026-12-16', site: '충북 청주 오송 셀동', carrier: '한진정밀물류', vehicle: '11톤 무진동', status: '출하대기' },
]
const allSteps = (n: number) => Object.fromEntries(INSTALL_STEPS.map((s, i) => [s, i < n]))
export const INSTALLS: Install[] = [
  { no: 'IN-1229-1', projectNo: '1229', machine: 1, site: '충남 아산 탕정 A동', engineer: '장태호', start: '2026-09-22', end: '2026-10-08', steps: allSteps(7), status: '인수완료', acceptedBy: '박소영 수석' },
  { no: 'IN-1235-1', projectNo: '1235', machine: 1, site: '충북 청주 오송 셀동', engineer: '서민재', start: '2026-12-03', steps: allSteps(4), status: '설치중' },
]
export const AS_TICKETS: AsTicket[] = [
  { no: 'AS-2611-004', date: '2026-11-12', projectNo: '1229', customer: '유니온디스플레이', machine: 1, symptom: '필름 텐션 알람 간헐 발생', paid: false, engineer: '장태호', visitDate: '2026-11-13', action: '텐션 센서 케이블 교체, 파라미터 재설정', cost: 0, status: '완료' },
  { no: 'AS-2612-002', date: '2026-12-09', projectNo: '1229', customer: '유니온디스플레이', machine: 1, symptom: '라미네이팅 롤러 기포 발생 (외곽 3mm)', paid: false, engineer: '서민재', visitDate: '2026-12-15', cost: 0, status: '배정' },
  { no: 'AS-2612-003', date: '2026-12-11', projectNo: '1229', customer: '유니온디스플레이', machine: 1, symptom: '예비품 요청: 커팅 나이프 5EA', paid: true, cost: 850000, status: '접수' },
]

// ---------- 경비 ----------
export const EXPENSES: Expense[] = [
  { id: 1, date: '2026-07-30', projectNo: '1229', category: '재료비', desc: 'ERP 도입 전 자재 발주 이관분', amount: 150000000 },
  { id: 2, date: '2026-08-20', projectNo: '1229', category: '외주비', desc: '제어반 제작 외주 (삼우전장)', amount: 18500000 },
  { id: 3, date: '2026-09-20', projectNo: '1229', category: '운송비', desc: '무진동 차량 운송', amount: 2200000 },
  { id: 4, date: '2026-10-08', projectNo: '1229', category: '출장비', desc: '설치·시운전 출장 (3명 x 14일)', amount: 6300000 },
  { id: 5, date: '2026-09-30', projectNo: '1235', category: '재료비', desc: 'ERP 도입 전 자재 발주 이관분', amount: 205000000 },
  { id: 6, date: '2026-10-25', projectNo: '1235', category: '외주비', desc: '초음파 용접기 도장 외주', amount: 7400000 },
  { id: 7, date: '2026-12-02', projectNo: '1235', category: '운송비', desc: '1호기 무진동 운송', amount: 2600000 },
  { id: 8, date: '2026-12-10', projectNo: '1235', category: '출장비', desc: '1호기 설치 출장 (2명)', amount: 2100000 },
  { id: 9, date: '2026-12-05', projectNo: '1251', category: '외주비', desc: '프레임 도장 외주', amount: 3800000 },
  { id: 10, date: '2026-10-28', projectNo: '1248', category: '기타경비', desc: '고객사 사양 협의 출장', amount: 420000 },
]
/** ERP 도입 전 프로젝트의 노무비 (공수 이관) */
export const PRIOR_LABOR: Record<string, number> = { '1229': 1180 * LABOR_RATE, '1235': 1840 * LABOR_RATE }

// ---------- 일정 (계획) ----------
export const MS_NAMES = ['설계', '구매', '제작', 'FAT', '출하', '설치·시운전'] as const
const plan = (o: string, d: string): Milestone[] => {
  const span = M.dateDiff(o, d)
  const at = (r: number) => add(o, Math.round(span * r))
  return [
    { name: '설계', start: at(0.02), end: at(0.32) }, { name: '구매', start: at(0.22), end: at(0.55) }, { name: '제작', start: at(0.45), end: at(0.78) },
    { name: 'FAT', start: at(0.78), end: at(0.84) }, { name: '출하', start: at(0.85), end: at(0.88) }, { name: '설치·시운전', start: at(0.88), end: d },
  ]
}
export const SCHEDULES: Record<string, Milestone[]> = Object.fromEntries(M.PROJECTS.map((p) => [p.no, plan(p.orderDate, p.due)]))

export const STAGES = ['수주', '설계중', '제작중', 'FAT', '출하', '설치중', '완료']
export const won = (n: number) => `${M.fmt(Math.round(n))}`
export const eok = (n: number) => `${(n / 1e8).toFixed(n >= 1e10 ? 0 : 2)}억`
