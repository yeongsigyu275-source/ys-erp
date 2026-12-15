// =================================================================
// 설비 제조 ERP 핵심 데이터 모델 (프로젝트 → Unit → Assy → 부품)
// 백엔드가 붙기 전까지는 이 파일의 목업 데이터로 동작합니다.
// =================================================================

export type Proc = '가공' | '구매' | '소재' | '조립'
export type Life = '작업중' | '검토중' | '배포' | '개정중'
export type DrawKind = 'DWG' | 'PDF' | 'STEP'

export interface Project { no: string; name: string; customer: string; equipment: string; qty: number; due: string; pm: string; status: string; orderDate: string }
export interface Unit { projectNo: string; code: string; name: string; designer: string; state: Life; version: number; releasedAt?: string }
/** EBOM 필드 + 구매(MBOM) 필드 */
export interface BomLine {
  id: string
  projectNo: string
  unitCode: string
  level: 3 | 4 // 1=프로젝트, 2=Unit, 3=Assy/부품, 4=부품
  parent: string // level 3 → Unit 코드, level 4 → 상위 Assy 품번
  partNo: string
  name: string
  spec: string
  material: string
  surface: string
  qty: number
  uom: string
  proc: Proc
  maker: string
  rev: string
  note: string
  // ---- 구매 BOM (MBOM) ----
  supplier: string
  price: number
  supplyType: '자급' | '사급'
  eco?: string // 설계변경으로 바뀐 줄
}
export interface BomVersion { version: number; releasedAt: string; eco?: string; lines: BomLine[] }
export interface DrawingFile { fileName: string; partNo: string; rev: string; kind: DrawKind; size: number; uploadedAt: string; url?: string; real?: boolean }
export type PoStatus = '작성중' | '결재중' | '발주확정' | '반려' | '취소'
export interface PoLine { partNo: string; name: string; spec: string; material: string; proc: Proc; unitCode: string; qty: number; price: number; rev: string; bomVer: number; eco?: string; eta?: string /* 납기예정일(구매팀) */; etaLog?: EtaChange[] }
export interface EtaChange { at: string; by: string; from: string; to: string; reason: string }
export const ETA_REASONS = ['공급사 생산 지연', '공급사 회신 (납기 확정)', '자재 수급 지연', '조기 납품 가능', '운송 일정 변경', '사양·도면 확인 대기', '기타']
/** 납기예정일(자동) = 발주일 + 품목 L/T, L/T가 없으면 발주서 희망 납기 */
export const etaAuto = (po: { date: string; dueDate: string }, leadDays?: number) => (leadDays ? dateAdd(po.date, leadDays) : po.dueDate)
/** 품목 한 줄의 납기예정일: 자동값과 구매팀 값(없으면 자동값) */
export const lineEta = (po: { date: string; dueDate: string }, l: PoLine, prices: { partNo: string; leadDays: number }[]) => { const auto = etaAuto(po, prices.find((p) => p.partNo === l.partNo)?.leadDays); return { auto, buyer: l.eta ?? auto, changed: !!l.eta && l.eta !== auto } }
export interface PurchaseOrder { no: string; date: string; supplier: string; projectNo: string; unitCode?: string; basis: '프로젝트' | 'Unit'; dueDate: string; buyer: string; status: PoStatus; approvalNo?: string; lines: PoLine[]; ecoFlag?: string }
export type StepState = '기안' | '대기' | '승인' | '반려'
export interface ApprovalStep { role: string; name: string; state: StepState; at?: string; comment?: string }
export type ApprovalKind = '발주품의' | 'BOM배포' | 'ECO'
export interface Approval { no: string; kind: ApprovalKind; title: string; drafter: string; date: string; refs: string[]; amount?: number; steps: ApprovalStep[]; status: '진행중' | '승인' | '반려'; opinion?: string }
export interface Ecr { no: string; date: string; requester: string; dept: string; projectNo: string; unitCode: string; partNo: string; reason: string; content: string; status: '접수' | '검토중' | 'ECO전환' | '반려' }
export type EcoPolicy = '구매BOM 자동 반영' | '발주 변경 요청' | '발주 취소 요청' | '재작업' | '타 프로젝트 전용' | '폐기' | '해당 없음'
export interface EcoItem { partNo: string; name: string; change: '수정' | '추가' | '삭제'; before: string; after: string; newRev: string; policy: EcoPolicy }
export interface Eco { no: string; date: string; ecrNos: string[]; title: string; projectNo: string; unitCode: string; author: string; reason: string; applyPoint: '즉시' | '다음 호기부터' | '재고 소진 후'; items: EcoItem[]; status: '작성중' | '결재중' | '승인' | '반려'; approvalNo?: string; fromDraft?: boolean }
export interface EcnRecipient { target: string; kind: '부서' | '협력사'; state: '미확인' | '확인'; at?: string }
export interface Ecn { no: string; ecoNo: string; date: string; title: string; recipients: EcnRecipient[] }
export interface Supplier { name: string; kind: string; manager: string; tel: string; email: string; terms: string }
export type InspType = '전수' | '샘플' | '무검사'
/** 품목 승인 상태: 승인 = 제한 없이 발주, 한도승인 = 한도 수량까지만, 미승인 = 발주 불가 */
export type PartApproval = '승인' | '한도승인' | '미승인'
export const PART_APPROVALS: PartApproval[] = ['승인', '한도승인', '미승인']
/** 품목 (= 품목·단가 마스터 한 줄). 따로 등록하지 않아도 엑셀 BOM 업로드로 자동 생성됨 */
export interface PriceInfo { partNo: string; name?: string; proc?: Proc; supplier: string; price: number; leadDays: number; insp: InspType; sampleRate: number; sampleMin: number; qc: string; approval: PartApproval; limitQty: number; source: string }
/** 프로젝트 코드로 시작하는 품번(1248-0102020) = 그 프로젝트 전용 가공품, 메이커 품번 = 여러 프로젝트 공용 구매품 */
export const partScope = (partNo: string) => (/^\d{4}-\d{7}$/.test(partNo) ? '전용' : '공용')
/** 새 품목 승인 기본값: 전용 가공품은 도면 확정 전이라 미승인, 공용 구매품은 승인 */
export const defaultApproval = (l: { partNo: string; proc: string }): PartApproval => (partScope(l.partNo) === '전용' && l.proc !== '구매' ? '미승인' : '승인')
/** 품질담당자 (수입검사) */
export const QC_STAFF = ['임지아', '강하은', '박도윤']
export const QC_LEAD = '박도윤'
/**
 * 품목 유형별 검사 기본값. 품목 마스터가 없어도(엑셀 BOM 업로드로 처음 생긴 품번이어도) 이 규칙으로 정해지고,
 * 품목·단가 마스터에서 품목마다 바꾼 값이 있으면 그 값이 우선합니다.
 */
export const defaultInsp = (l: { proc: string; name: string }): Pick<PriceInfo, 'insp' | 'sampleRate' | 'sampleMin' | 'qc'> => {
  if (l.proc === '가공') return { insp: '전수', sampleRate: 0, sampleMin: 0, qc: '임지아' }
  if (l.proc === '구매' && /(볼트|스크류|너트|와셔|핀|키|스페이서|커플링|베어링)/.test(l.name)) return { insp: '무검사', sampleRate: 0, sampleMin: 0, qc: '-' }
  return l.proc === '소재' ? { insp: '샘플', sampleRate: 5, sampleMin: 1, qc: '강하은' } : { insp: '샘플', sampleRate: 10, sampleMin: 2, qc: '강하은' }
}
/** 입고 수량에 대한 검사 수량 */
export const inspQty = (p: Pick<PriceInfo, 'insp' | 'sampleRate' | 'sampleMin'> | undefined, qty: number) =>
  !p || p.insp === '전수' ? qty : p.insp === '무검사' ? 0 : Math.min(qty, Math.max(p.sampleMin, Math.ceil(qty * p.sampleRate / 100)))
export const inspLabel = (p: Pick<PriceInfo, 'insp' | 'sampleRate' | 'sampleMin'>) => (p.insp === '샘플' ? `샘플 ${p.sampleRate}% (최소 ${p.sampleMin})` : p.insp)

export const ME = '류영식'
export const TODAY = '2026-12-12'
export const unitKey = (projectNo: string, unitCode: string) => `${projectNo}-${unitCode}`

// ---------- 결정적 난수 ----------
let seed = 1248
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)]
const int = (a: number, b: number) => Math.floor(rnd() * (b - a + 1)) + a
const pad = (n: number, l: number) => String(n).padStart(l, '0')
export const dateDiff = (a: string, b: string) => Math.round((new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()) / 86400000)
export const dateAdd = (d: string, days: number) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + days); return x.toISOString().slice(0, 10) }

// ---------- 기준정보 ----------
export const SUPPLIERS: Supplier[] = [
  { name: '우진정공', kind: '가공', manager: '정우진', tel: '031-555-1201', email: 'order@woojin.example', terms: '월말 마감 익월 30일' },
  { name: '성원금속', kind: '가공', manager: '이성원', tel: '032-811-4410', email: 'sales@sungwon.example', terms: '월말 마감 익월 30일' },
  { name: '대성가공', kind: '가공', manager: '박대성', tel: '031-444-9001', email: 'po@daesung.example', terms: '월말 마감 익월 45일' },
  { name: '미스미코리아', kind: '구매품', manager: '김하늘', tel: '1588-0000', email: 'kr-order@misumi.example', terms: '카드 결제' },
  { name: '한국베어링', kind: '구매품', manager: '최민석', tel: '02-2211-5530', email: 'order@kbearing.example', terms: '월말 마감 익월 30일' },
  { name: '대한공압', kind: '구매품', manager: '한지수', tel: '031-777-2020', email: 'sales@dhpneu.example', terms: '월말 마감 익월 30일' },
  { name: '삼우전장', kind: '전장', manager: '윤삼우', tel: '031-232-7788', email: 'po@samwoo.example', terms: '월말 마감 익월 30일' },
  { name: '경인소재', kind: '소재', manager: '오경인', tel: '032-555-0909', email: 'steel@kyungin.example', terms: '현금 선결제' },
]
export const DESIGNERS = ['김민준', '이서연', '박지훈', '최유진', '정도윤']
const MATERIALS = ['SS400', 'AL6061', 'SUS304', 'S45C', 'SM45C', 'MC나일론']
const SURFACES = ['흑색 산화', '무전해 니켈', '아노다이징(흑)', '도장(아이보리)', '-', '경질 크롬']
const MACHINED = ['BASE PLATE', 'SIDE FRAME', 'BRACKET', 'COVER', 'SHAFT', 'BLOCK', 'GUIDE PLATE', 'STOPPER', 'HOLDER', 'SPACER', 'CLAMP JAW', 'MOUNT PLATE', 'PUSHER', 'ROLLER', 'PIN']
const BUY = [
  { name: 'LM 가이드', spec: 'SSEBZ15-300', maker: 'MISUMI', supplier: '미스미코리아', price: 48200 },
  { name: '볼스크류', spec: 'BSS1505-350', maker: 'MISUMI', supplier: '미스미코리아', price: 126000 },
  { name: '커플링', spec: 'MCOC20-8-10', maker: 'MISUMI', supplier: '미스미코리아', price: 21500 },
  { name: '베어링', spec: '6202ZZ', maker: 'NSK', supplier: '한국베어링', price: 3800 },
  { name: '베어링', spec: '6004ZZ', maker: 'NSK', supplier: '한국베어링', price: 5200 },
  { name: '실린더', spec: 'CDQ2B20-30DZ', maker: 'SMC', supplier: '대한공압', price: 68400 },
  { name: '솔레노이드 밸브', spec: 'SY5120-5LZD', maker: 'SMC', supplier: '대한공압', price: 41300 },
  { name: '스피드 컨트롤러', spec: 'AS2201F-01-06S', maker: 'SMC', supplier: '대한공압', price: 7900 },
  { name: '서보모터', spec: 'HG-KR43', maker: 'MITSUBISHI', supplier: '삼우전장', price: 412000 },
  { name: '근접센서', spec: 'E2E-X5ME1', maker: 'OMRON', supplier: '삼우전장', price: 28600 },
  { name: '광전센서', spec: 'EE-SX672', maker: 'OMRON', supplier: '삼우전장', price: 12400 },
  { name: '감속기', spec: 'VRSF-9C-400', maker: 'NIDEC', supplier: '', price: 0 },
  { name: '케이블 베어', spec: 'E2-10-15', maker: 'IGUS', supplier: '', price: 0 },
]
const RAWMAT = [
  { name: 'AL 판재', spec: 't10x300x500', material: 'AL6061', price: 54000 },
  { name: 'SS 각파이프', spec: '50x50x2.3t L=6000', material: 'SS400', price: 38000 },
  { name: 'SUS 환봉', spec: 'Ø30 L=1000', material: 'SUS304', price: 27000 },
]
const MACH_SUP = ['우진정공', '성원금속', '대성가공']

export const PROJECTS: Project[] = [
  { no: '1248', name: '2차전지 노칭 설비', customer: '대성모빌리티', equipment: 'NT-1248 노칭기', qty: 2, due: '2027-03-20', pm: '김민준', status: '설계중', orderDate: '2026-10-02' },
  { no: '1251', name: 'OLED 셀 검사 장비', customer: '유니온디스플레이', equipment: 'IV-1251 비전검사기', qty: 1, due: '2027-02-10', pm: '이서연', status: '제작중', orderDate: '2026-09-14' },
  { no: '1260', name: '로봇 용접 셀', customer: '서해중공업', equipment: 'RW-1260 용접셀', qty: 3, due: '2027-05-30', pm: '박지훈', status: '설계중', orderDate: '2026-11-20' },
  { no: '1235', name: '이차전지 탭 용접기', customer: '그린에너지솔루션', equipment: 'TW-1235 탭 용접기', qty: 2, due: '2026-12-26', pm: '최유진', status: '설치중', orderDate: '2026-06-15' },
  { no: '1229', name: '디스플레이 라미네이터', customer: '유니온디스플레이', equipment: 'LM-1229 라미네이터', qty: 1, due: '2026-10-31', pm: '정도윤', status: '완료', orderDate: '2026-04-02' },
]
const UNIT_NAMES: Record<string, string[]> = {
  '1248': ['프레임 Unit', '공급 Unit', '노칭 Unit', '이송 Unit', '배출 Unit'],
  '1251': ['프레임 Unit', '로딩 Unit', '비전 Unit', '언로딩 Unit'],
  '1260': ['베이스 Unit', '지그 Unit', '로봇 Unit'],
  '1235': [], '1229': [], // ERP 도입 전 설계 완료 (BOM 이관 전)
}
const UNIT_STATE: Record<string, Life[]> = {
  '1248': ['배포', '배포', '배포', '검토중', '작업중'],
  '1251': ['배포', '배포', '배포', '배포'],
  '1260': ['작업중', '작업중', '작업중'],
  '1235': [], '1229': [],
}

export const makePartNo = (projectNo: string, unitCode: string, assy: number, seq: number) => `${projectNo}-${unitCode}${pad(assy, 2)}${pad(seq, 3)}`
export const PART_RULE = /^(\d{4})-(\d{2})(\d{2})(\d{3})$/

let lid = 0
const newId = () => `L${++lid}`
export const lineId = newId

const buildUnitBom = (p: Project, unitCode: string, unitName: string): BomLine[] => {
  const lines: BomLine[] = []
  const nAssy = int(2, 3)
  for (let a = 1; a <= nAssy; a++) {
    const assyNo = makePartNo(p.no, unitCode, a, 0)
    const assyName = `${unitName.replace(' Unit', '').toUpperCase()} ASSY-${a}`
    lines.push({ id: newId(), projectNo: p.no, unitCode, level: 3, parent: unitCode, partNo: assyNo, name: assyName, spec: '', material: '-', surface: '-', qty: 1, uom: 'SET', proc: '조립', maker: '자체', rev: 'A', note: '', supplier: '', price: 0, supplyType: '자급' })
    const nMach = int(3, 6)
    for (let s = 1; s <= nMach; s++) {
      const supplier = rnd() < 0.9 ? pick(MACH_SUP) : ''
      lines.push({ id: newId(), projectNo: p.no, unitCode, level: 4, parent: assyNo, partNo: makePartNo(p.no, unitCode, a, s * 10), name: pick(MACHINED), spec: '', material: pick(MATERIALS), surface: pick(SURFACES), qty: pick([1, 1, 2, 2, 4]), uom: 'EA', proc: '가공', maker: '자체설계', rev: rnd() < 0.2 ? 'B' : 'A', note: '', supplier, price: supplier ? int(8, 160) * 1000 : 0, supplyType: rnd() < 0.15 ? '사급' : '자급' })
    }
    const nBuy = int(2, 4)
    for (let k = 0; k < nBuy; k++) {
      const b = pick(BUY)
      lines.push({ id: newId(), projectNo: p.no, unitCode, level: 4, parent: assyNo, partNo: `${b.maker.slice(0, 3)}-${b.spec}`, name: b.name, spec: b.spec, material: '-', surface: '-', qty: pick([1, 2, 2, 4]), uom: 'EA', proc: '구매', maker: b.maker, rev: '-', note: '', supplier: b.supplier, price: b.price, supplyType: '자급' })
    }
  }
  if (rnd() < 0.7) {
    const m = pick(RAWMAT)
    lines.push({ id: newId(), projectNo: p.no, unitCode, level: 3, parent: unitCode, partNo: `RM-${m.material}-${m.spec.split(' ')[0]}`, name: m.name, spec: m.spec, material: m.material, surface: '-', qty: int(1, 4), uom: 'EA', proc: '소재', maker: '-', rev: '-', note: '사급 소재', supplier: '경인소재', price: m.price, supplyType: '사급' })
  }
  // 같은 Assy 안에서 구매품 중복 제거
  const seen = new Set<string>()
  return lines.filter((l) => { const k = l.parent + '|' + l.partNo; if (seen.has(k)) return false; seen.add(k); return true })
}

export const UNITS: Unit[] = []
export const BOM: BomLine[] = []
PROJECTS.forEach((p) => UNIT_NAMES[p.no].forEach((name, i) => {
  const code = pad(i + 1, 2)
  const state = UNIT_STATE[p.no][i]
  UNITS.push({ projectNo: p.no, code, name, designer: pick(DESIGNERS), state, version: state === '배포' ? (p.no === '1248' && code === '01' ? 1 : 0) : 0, releasedAt: state === '배포' ? dateAdd(p.orderDate, int(20, 50)) : undefined })
  BOM.push(...buildUnitBom(p, code, name))
}))

// 1248-01은 V0 → V1 개정 이력 (BOM 비교 데모)
export const HISTORY: Record<string, BomVersion[]> = {}
UNITS.filter((u) => u.state === '배포').forEach((u) => {
  const cur = BOM.filter((l) => l.projectNo === u.projectNo && l.unitCode === u.code).map((l) => ({ ...l }))
  if (u.version === 1) {
    const v0 = cur.map((l) => ({ ...l }))
    const mach = v0.filter((l) => l.proc === '가공')
    mach[0].qty += 1; mach[0].rev = 'A'
    if (mach[1]) mach[1].material = 'SS400'
    const removed = { ...mach[2], id: newId(), partNo: mach[2].partNo.slice(0, -1) + '5', name: 'SUPPORT BAR' }
    v0.push(removed)
    const added = cur.find((l) => l.proc === '구매')
    HISTORY[unitKey(u.projectNo, u.code)] = [
      { version: 0, releasedAt: dateAdd(u.releasedAt!, -18), lines: v0.filter((l) => l !== v0.find((x) => x.partNo === added?.partNo)) },
      { version: 1, releasedAt: u.releasedAt!, eco: 'ECO-26-003', lines: cur },
    ]
    BOM.filter((l) => l.projectNo === u.projectNo && l.unitCode === u.code && (l.partNo === mach[0].partNo || l.partNo === added?.partNo)).forEach((l) => { l.eco = 'ECO-26-003' })
  } else {
    HISTORY[unitKey(u.projectNo, u.code)] = [{ version: 0, releasedAt: u.releasedAt!, lines: cur }]
  }
})

// ---------- 도면 ----------
export const DRAWINGS: DrawingFile[] = []
BOM.filter((l) => l.proc === '가공' || l.proc === '조립').forEach((l) => {
  if (l.projectNo === '1260' && rnd() < 0.7) return
  if (rnd() < 0.12) return
  const base = { partNo: l.partNo, uploadedAt: dateAdd(TODAY, -int(3, 60)) }
  if (l.rev === 'B') DRAWINGS.push({ ...base, fileName: `${l.partNo}_A.dwg`, rev: 'A', kind: 'DWG', size: int(120, 900) * 1024 })
  DRAWINGS.push({ ...base, fileName: `${l.partNo}_${l.rev}.dwg`, rev: l.rev, kind: 'DWG', size: int(120, 900) * 1024 })
  if (rnd() < 0.85) DRAWINGS.push({ ...base, fileName: `${l.partNo}_${l.rev}.pdf`, rev: l.rev, kind: 'PDF', size: int(80, 400) * 1024 })
  if (l.proc === '조립' && rnd() < 0.5) DRAWINGS.push({ ...base, fileName: `${l.partNo}_${l.rev}.step`, rev: l.rev, kind: 'STEP', size: int(900, 6000) * 1024 })
})

// ---------- 재고 (구매품·소재) ----------
export const STOCK: Record<string, number> = {}
BOM.filter((l) => l.proc === '구매' || l.proc === '소재').forEach((l) => { if (STOCK[l.partNo] === undefined) STOCK[l.partNo] = rnd() < 0.35 ? int(1, 6) : 0 })

// ---------- 단가 마스터 ----------
export const PRICES: PriceInfo[] = []
{
  const seen = new Set<string>()
  BOM.filter((l) => l.proc !== '조립').forEach((l) => {
    if (seen.has(l.partNo)) return
    seen.add(l.partNo)
    PRICES.push({ partNo: l.partNo, name: l.name, proc: l.proc, supplier: l.supplier, price: l.price, leadDays: l.proc === '가공' ? int(10, 21) : int(3, 10), ...defaultInsp(l), approval: '승인', limitQty: 0, source: '기존 품목' })
  })
}
// 데모: 1248 노칭 설비 일부 품목은 아직 승인 전 / 한도승인
{
  const set = (pn: string | undefined, approval: PartApproval, limitQty = 0, note = '') => { const p = PRICES.find((x) => x.partNo === pn); if (p) Object.assign(p, { approval, limitQty, source: note || p.source }) }
  const mach = BOM.filter((l) => l.projectNo === '1248' && l.unitCode === '02' && l.proc === '가공')
  set(mach[0]?.partNo, '미승인', 0, '1248-02 BOM 업로드')
  set(mach[1]?.partNo, '한도승인', 2, '1248-02 BOM 업로드')
  set(BOM.find((l) => l.projectNo === '1248' && l.unitCode === '02' && l.proc === '구매')?.partNo, '한도승인', 4)
}

// ---------- 기존 발주서 · 결재 ----------
export const lineCost = (l: { qty: number; price: number }) => l.qty * l.price
export const poAmount = (po: PurchaseOrder) => po.lines.reduce((a, l) => a + lineCost(l), 0)

export const toPoLine = (l: BomLine, qty: number, bomVer: number): PoLine => ({ partNo: l.partNo, name: l.name, spec: l.spec, material: l.material, proc: l.proc, unitCode: l.unitCode, qty, price: l.price, rev: l.rev, bomVer, eco: l.eco })

export const ORDERS: PurchaseOrder[] = []
export const APPROVALS: Approval[] = []
{
  const steps = (s1: StepState, s2: StepState, at?: string): ApprovalStep[] => [
    { role: '기안', name: ME, state: '기안', at },
    { role: '검토', name: '김민준 팀장', state: s1, at: s1 === '승인' ? at : undefined },
    { role: '승인', name: '박지훈 이사', state: s2, at: s2 === '승인' ? at : undefined },
  ]
  let n = 0
  const mk = (projectNo: string, unitCode: string, supplier: string, status: PoStatus, date: string) => {
    const p = PROJECTS.find((x) => x.no === projectNo)!
    const lines = BOM.filter((l) => l.projectNo === projectNo && l.unitCode === unitCode && l.supplier === supplier && l.proc !== '조립').map((l) => toPoLine(l, l.qty * p.qty, 0))
    if (!lines.length) return
    const po: PurchaseOrder = { no: `PO-2612-${pad(++n, 4)}`, date, supplier, projectNo, unitCode, basis: 'Unit', dueDate: dateAdd(date, 14), buyer: ME, status, lines }
    ORDERS.push(po)
    return po
  }
  const done = ['우진정공', '미스미코리아', '성원금속', '한국베어링', '대한공압', '삼우전장', '대성가공', '경인소재'].map((s) => mk('1251', '01', s, '발주확정', '2026-11-18')).filter(Boolean) as PurchaseOrder[]
  ;['02', '03'].forEach((u) => MACH_SUP.forEach((s) => { const po = mk('1251', u, s, '발주확정', '2026-11-25'); if (po) done.push(po) }))
  APPROVALS.push({ no: 'AP-2611-0041', kind: '발주품의', title: '[1251 OLED 셀 검사 장비] 01·02·03 Unit 자재 발주 품의', drafter: ME, date: '2026-11-18', refs: done.map((p) => p.no), amount: done.reduce((a, p) => a + poAmount(p), 0), steps: steps('승인', '승인', '2026-11-19'), status: '승인' })
  done.forEach((p) => { p.approvalNo = 'AP-2611-0041' })
  const pending = ['우진정공', '대성가공'].map((s) => mk('1248', '01', s, '결재중', '2026-12-10')).filter(Boolean) as PurchaseOrder[]
  APPROVALS.push({ no: 'AP-2612-0007', kind: '발주품의', title: '[1248 2차전지 노칭 설비] 프레임 Unit 가공품 발주 품의', drafter: ME, date: '2026-12-10', refs: pending.map((p) => p.no), amount: pending.reduce((a, p) => a + poAmount(p), 0), steps: steps('승인', '대기', '2026-12-11'), status: '진행중' })
  pending.forEach((p) => { p.approvalNo = 'AP-2612-0007' })
  APPROVALS.push({ no: 'AP-2612-0005', kind: 'BOM배포', title: '[1248] 이송 Unit BOM V0 배포 요청', drafter: '정도윤', date: '2026-12-09', refs: ['1248-04'], steps: [{ role: '기안', name: '정도윤', state: '기안', at: '2026-12-09' }, { role: '검토', name: `${ME} 과장`, state: '대기' }, { role: '승인', name: '김민준 팀장', state: '대기' }], status: '진행중' })
}
// 데모: 1251-03 발주 일부 품목은 구매팀이 공급업체 회신을 받아 납기를 늦춰 둠
{
  ORDERS.filter((o) => o.projectNo === '1251' && o.unitCode === '03').slice(0, 2).forEach((o, k) => { const l = o.lines[0]; const lt = PRICES.find((p) => p.partNo === l.partNo)?.leadDays; const auto = etaAuto(o, lt); l.eta = dateAdd(auto, k ? 3 : 7); l.etaLog = [{ at: dateAdd(o.date, 2), by: '오예린', from: auto, to: l.eta, reason: k ? '공급사 회신 (납기 확정)' : '공급사 생산 지연' }] })
}

// ---------- 설계변경 ----------
const pjBom = (pj: string, u: string) => BOM.filter((l) => l.projectNo === pj && l.unitCode === u && l.proc === '가공')
export const ECRS: Ecr[] = [
  { no: 'ECR-26-011', date: '2026-12-08', requester: '한승우', dept: '생산팀', projectNo: '1251', unitCode: '02', partNo: pjBom('1251', '02')[0].partNo, reason: '제작 불가', content: '탭 위치가 벤딩 라인과 간섭되어 가공 불가. 탭 위치 5mm 이동 요청', status: 'ECO전환' },
  { no: 'ECR-26-012', date: '2026-12-09', requester: '오예린', dept: '구매팀', projectNo: '1248', unitCode: '02', partNo: BOM.find((l) => l.projectNo === '1248' && l.unitCode === '02' && l.proc === '구매')!.partNo, reason: '원가 절감', content: '동등 사양 국산품으로 대체 검토 요청 (단가 30% 절감)', status: '검토중' },
  { no: 'ECR-26-013', date: '2026-12-11', requester: '대성모빌리티', dept: '고객', projectNo: '1248', unitCode: '03', partNo: pjBom('1248', '03')[1].partNo, reason: '고객 요청', content: '노칭 금형 교체 편의를 위해 클램프 방식 변경 요청', status: '접수' },
]
export const ECOS: Eco[] = [
  { no: 'ECO-26-003', date: '2026-11-28', ecrNos: [], title: '프레임 Unit 베이스 보강 및 LM 가이드 추가', projectNo: '1248', unitCode: '01', author: '김민준', reason: '설계 오류', applyPoint: '즉시', items: [], status: '승인' },
  { no: 'ECO-26-004', date: '2026-12-10', ecrNos: ['ECR-26-011'], title: '로딩 Unit 브라켓 탭 위치 변경', projectNo: '1251', unitCode: '02', author: '이서연', reason: '제작 불가', applyPoint: '즉시', items: [{ partNo: pjBom('1251', '02')[0].partNo, name: pjBom('1251', '02')[0].name, change: '수정', before: '탭 M6 위치 X=25', after: '탭 M6 위치 X=30', newRev: 'B', policy: '발주 변경 요청' }], status: '작성중' },
]
export const ECNS: Ecn[] = [
  { no: 'ECN-26-003', ecoNo: 'ECO-26-003', date: '2026-11-30', title: '프레임 Unit 베이스 보강 및 LM 가이드 추가', recipients: [{ target: '구매팀', kind: '부서', state: '확인', at: '2026-11-30' }, { target: '생산팀', kind: '부서', state: '확인', at: '2026-12-01' }, { target: '품질팀', kind: '부서', state: '미확인' }, { target: '우진정공', kind: '협력사', state: '확인', at: '2026-12-01' }] },
]

// ---------- 계산 헬퍼 ----------
/** level 4 줄은 상위 Assy 수량을 곱한 Unit당 소요량 */
export const unitQty = (l: BomLine, lines: BomLine[]) => {
  if (l.level === 3) return l.qty
  const parent = lines.find((x) => x.partNo === l.parent && x.unitCode === l.unitCode && x.projectNo === l.projectNo)
  return l.qty * (parent?.qty ?? 1)
}
export const fmt = (n: number) => n.toLocaleString('ko-KR')
