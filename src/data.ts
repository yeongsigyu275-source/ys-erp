import type { ColDef, Module, Row, Screen, SearchField } from './types'

// ---------- 결정적 난수 ----------
let seed = 20261128
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}
const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)]
const int = (min: number, max: number) => Math.floor(rnd() * (max - min + 1)) + min
const round = (n: number, unit: number) => Math.round(n / unit) * unit
const pad = (n: number, len = 4) => String(n).padStart(len, '0')

const BASE = new Date('2026-11-28T00:00:00')
const dateAgo = (days: number) => {
  const d = new Date(BASE)
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}
const addDays = (date: string, days: number) => {
  const d = new Date(date + 'T00:00:00')
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

// ---------- 기준 정보 ----------
const CUSTOMERS = ['한빛전자', '대성모빌리티', '세진테크', '미래정밀', '동아오토', '코리아로보틱스', '서해중공업', '유니온디스플레이', '그린에너지솔루션', '태영산업']
const SUPPLIERS = ['성원금속', '대한케미칼', '삼우전장', '한국베어링', '동일플라스틱', '경인소재', '우진정공', '신화PCB']
const STAFF = ['김민준', '이서연', '박지훈', '최유진', '정도윤', '강하은', '윤서준', '임지아', '한승우', '오예린']
const DEPTS = ['영업1팀', '영업2팀', '해외영업팀']
const PRODUCTS = [
  { code: 'FG-1001', name: '스마트 컨트롤러 SC-100', price: 185000 },
  { code: 'FG-1002', name: '산업용 센서모듈 SM-20', price: 64000 },
  { code: 'FG-1003', name: '모터 드라이브 MD-7', price: 312000 },
  { code: 'FG-1004', name: '배터리 관리장치 BMS-4', price: 427000 },
  { code: 'FG-1005', name: '전력변환기 PC-15', price: 256000 },
  { code: 'FG-1006', name: 'IoT 게이트웨이 GW-3', price: 143000 },
]
const SEMI = [
  { code: 'SF-2001', name: '메인보드 ASSY', price: 52000 },
  { code: 'SF-2002', name: '전원부 ASSY', price: 31000 },
  { code: 'SF-2003', name: '센서 하우징 ASSY', price: 12500 },
  { code: 'SF-2004', name: '모터 코일 ASSY', price: 47000 },
  { code: 'SF-2005', name: '케이블 하네스', price: 8400 },
]
const RAW = [
  { code: 'RM-3001', name: 'PCB 기판 4층', price: 6800, unit: 'EA' },
  { code: 'RM-3002', name: 'MCU 칩 32bit', price: 4200, unit: 'EA' },
  { code: 'RM-3003', name: '알루미늄 케이스', price: 3900, unit: 'EA' },
  { code: 'RM-3004', name: '동선 0.5mm', price: 12000, unit: 'KG' },
  { code: 'RM-3005', name: '커넥터 8핀', price: 350, unit: 'EA' },
  { code: 'RM-3006', name: '적층 세라믹 콘덴서', price: 25, unit: 'EA' },
  { code: 'RM-3007', name: 'ABS 수지', price: 2800, unit: 'KG' },
  { code: 'RM-3008', name: '볼베어링 6202', price: 1900, unit: 'EA' },
  { code: 'RM-3009', name: '방열 패드', price: 780, unit: 'EA' },
  { code: 'RM-3010', name: '나사 M3x8', price: 12, unit: 'EA' },
]
const ALL_ITEMS = [...PRODUCTS, ...SEMI, ...RAW]
const WAREHOUSES = ['본사 1창고', '본사 2창고', '평택 물류센터', '생산라인 대기']
const LINES = ['SMT 1라인', 'SMT 2라인', '조립 A라인', '조립 B라인', '검사라인']
const PROCESSES = ['SMT', '조립', '납땜', '도장', '최종검사']
const DEFECTS = ['치수불량', '외관불량', '납땜불량', '기능불량', '이물혼입', '포장불량']
const PROJECTS = ['차세대 컨트롤러 개발', 'BMS 원가절감', '센서모듈 소형화', 'GW 5G 대응', '모터 드라이브 효율개선', '전력변환기 인증대응', '스마트팩토리 연동']
const STAGES = ['기획', '설계', '시작품', '검증', '양산이관']

const gen = (n: number, fn: (i: number) => Row) => Array.from({ length: n }, (_, i) => fn(i))

// ---------- 공통 검색 필드 ----------
const sDate = (field: string, label = '기간'): SearchField => ({ field, label, type: 'daterange' })
const sText = (field: string, label: string): SearchField => ({ field, label, type: 'text' })
const sSel = (field: string, label: string, options: string[]): SearchField => ({ field, label, type: 'select', options })

const c = (field: string, header: string, type: ColDef['type'] = 'text', extra: Partial<ColDef> = {}): ColDef => ({ field, header, type, ...extra })

const screen = (s: Omit<Screen, 'rows'>, rows: Row[]): Screen => ({ ...s, rows })

// =================================================================
// 영업
// =================================================================
const QUOTE_ST = ['작성중', '제출', '수주확정', '실주']
const quotes = gen(64, (i) => {
  const p = pick(PRODUCTS); const qty = int(10, 400); const d = dateAgo(int(0, 88))
  return { no: `QT-2611-${pad(i + 1)}`, date: d, customer: pick(CUSTOMERS), item: p.name, qty, price: p.price, amount: qty * p.price, validUntil: addDays(d, 30), manager: pick(STAFF), dept: pick(DEPTS), status: pick(QUOTE_ST) }
})
const ORDER_ST = ['접수', '생산중', '출하대기', '출하완료']
const orders = gen(72, (i) => {
  const p = pick(PRODUCTS); const qty = int(20, 600); const d = dateAgo(int(0, 88))
  const shipped = int(0, qty)
  return { no: `SO-2611-${pad(i + 1)}`, date: d, customer: pick(CUSTOMERS), item: p.name, qty, shipped, remain: qty - shipped, amount: qty * p.price, dueDate: addDays(d, int(14, 45)), manager: pick(STAFF), status: shipped === qty ? '출하완료' : pick(ORDER_ST.slice(0, 3)) }
})
const shipments = gen(60, (i) => {
  const p = pick(PRODUCTS); const qty = int(10, 300)
  return { no: `SH-2611-${pad(i + 1)}`, date: dateAgo(int(0, 88)), orderNo: `SO-2611-${pad(int(1, 72))}`, customer: pick(CUSTOMERS), item: p.name, qty, warehouse: pick(WAREHOUSES.slice(0, 3)), carrier: pick(['한진택배', 'CJ대한통운', '자차배송', '로젠택배']), status: pick(['출하지시', '피킹중', '출하완료', '배송완료']) }
})
const sales = gen(80, (i) => {
  const p = pick(PRODUCTS); const qty = int(10, 300); const supply = qty * p.price
  return { no: `SL-2611-${pad(i + 1)}`, date: dateAgo(int(0, 88)), customer: pick(CUSTOMERS), item: p.name, qty, supply, vat: Math.round(supply * 0.1), total: Math.round(supply * 1.1), dept: pick(DEPTS), invoice: pick(['발행완료', '발행완료', '미발행']), collect: pick(['수금완료', '부분수금', '미수금']) }
})

const sales_m: Module = {
  id: 'sales', title: '영업', icon: 'briefcase',
  screens: [
    screen({
      id: 'quote', title: '견적 관리', desc: '거래처별 견적서를 작성하고 진행 상태를 관리합니다.', keyField: 'no', keyPrefix: 'QT-2611-',
      cols: [c('no', '견적번호', 'text', { pinned: true, width: 130 }), c('date', '견적일자', 'date'), c('customer', '거래처'), c('item', '품목', 'text', { width: 200, options: PRODUCTS.map((p) => p.name) }), c('qty', '수량', 'number', { sum: true }), c('price', '단가', 'money'), c('amount', '견적금액', 'money', { sum: true }), c('validUntil', '유효기간', 'date'), c('manager', '담당자', 'text', { options: STAFF }), c('dept', '부서', 'text', { options: DEPTS }), c('status', '상태', 'status', { options: QUOTE_ST })],
      search: [sDate('date', '견적일자'), sSel('customer', '거래처', CUSTOMERS), sSel('status', '상태', QUOTE_ST), sText('item', '품목명')],
      chart: { groupBy: [{ field: 'customer', label: '거래처' }, { field: 'status', label: '상태' }, { field: 'item', label: '품목' }, { field: 'manager', label: '담당자' }], metrics: [{ field: 'amount', label: '견적금액' }, { field: 'qty', label: '수량' }, { field: '', label: '건수' }] },
    }, quotes),
    screen({
      id: 'order', title: '수주 관리', desc: '확정된 주문을 등록하고 납기와 출하 잔량을 추적합니다.', keyField: 'no', keyPrefix: 'SO-2611-',
      cols: [c('no', '수주번호', 'text', { pinned: true, width: 130 }), c('date', '수주일자', 'date'), c('customer', '거래처', 'text', { options: CUSTOMERS }), c('item', '품목', 'text', { width: 200, options: PRODUCTS.map((p) => p.name) }), c('qty', '수주수량', 'number', { sum: true }), c('shipped', '출하수량', 'number', { sum: true }), c('remain', '잔량', 'number', { sum: true }), c('amount', '수주금액', 'money', { sum: true }), c('dueDate', '납기일', 'date'), c('manager', '담당자', 'text', { options: STAFF }), c('status', '진행상태', 'status', { options: ORDER_ST })],
      search: [sDate('date', '수주일자'), sSel('customer', '거래처', CUSTOMERS), sSel('status', '진행상태', ORDER_ST), sText('no', '수주번호')],
      chart: { groupBy: [{ field: 'customer', label: '거래처' }, { field: 'status', label: '진행상태' }, { field: 'item', label: '품목' }], metrics: [{ field: 'amount', label: '수주금액' }, { field: 'remain', label: '잔량' }, { field: '', label: '건수' }] },
    }, orders),
    screen({
      id: 'ship', title: '출하 관리', desc: '수주 건에 대한 출하 지시와 배송 현황을 관리합니다.', keyField: 'no', keyPrefix: 'SH-2611-',
      cols: [c('no', '출하번호', 'text', { pinned: true, width: 130 }), c('date', '출하일자', 'date'), c('orderNo', '수주번호'), c('customer', '거래처', 'text', { options: CUSTOMERS }), c('item', '품목', 'text', { width: 200, options: PRODUCTS.map((p) => p.name) }), c('qty', '출하수량', 'number', { sum: true }), c('warehouse', '출고창고', 'text', { options: WAREHOUSES }), c('carrier', '운송사'), c('status', '상태', 'status', { options: ['출하지시', '피킹중', '출하완료', '배송완료'] })],
      search: [sDate('date', '출하일자'), sSel('customer', '거래처', CUSTOMERS), sSel('warehouse', '출고창고', WAREHOUSES), sSel('status', '상태', ['출하지시', '피킹중', '출하완료', '배송완료'])],
      chart: { groupBy: [{ field: 'customer', label: '거래처' }, { field: 'status', label: '상태' }, { field: 'carrier', label: '운송사' }, { field: 'warehouse', label: '출고창고' }], metrics: [{ field: 'qty', label: '출하수량' }, { field: '', label: '건수' }] },
    }, shipments),
    screen({
      id: 'sales', title: '매출 관리', desc: '매출 전표와 세금계산서 발행, 수금 현황을 조회합니다.', keyField: 'no', keyPrefix: 'SL-2611-',
      cols: [c('no', '전표번호', 'text', { pinned: true, width: 130 }), c('date', '매출일자', 'date'), c('customer', '거래처', 'text', { options: CUSTOMERS }), c('item', '품목', 'text', { width: 200, options: PRODUCTS.map((p) => p.name) }), c('qty', '수량', 'number', { sum: true }), c('supply', '공급가액', 'money', { sum: true }), c('vat', '부가세', 'money', { sum: true }), c('total', '합계금액', 'money', { sum: true }), c('dept', '부서', 'text', { options: DEPTS }), c('invoice', '계산서', 'status', { options: ['발행완료', '미발행'] }), c('collect', '수금상태', 'status', { options: ['수금완료', '부분수금', '미수금'] })],
      search: [sDate('date', '매출일자'), sSel('customer', '거래처', CUSTOMERS), sSel('dept', '부서', DEPTS), sSel('collect', '수금상태', ['수금완료', '부분수금', '미수금'])],
      chart: { groupBy: [{ field: 'customer', label: '거래처' }, { field: 'item', label: '품목' }, { field: 'dept', label: '부서' }, { field: 'collect', label: '수금상태' }], metrics: [{ field: 'total', label: '합계금액' }, { field: 'supply', label: '공급가액' }, { field: '', label: '건수' }] },
    }, sales),
  ],
}

// =================================================================
// 프로젝트 관리 (PLM)
// =================================================================
const PJ_ST = ['계획', '진행중', '지연', '완료', '보류']
const projects = gen(28, (i) => {
  const start = dateAgo(int(20, 300)); const prog = int(0, 100)
  return { no: `PJ-26-${pad(i + 1, 3)}`, name: `${pick(PROJECTS)} ${i % 3 === 0 ? 'Phase2' : ''}`.trim(), type: pick(['신규개발', '개선개발', '원가절감', '고객요청']), customer: pick([...CUSTOMERS, '사내']), pm: pick(STAFF), start, end: addDays(start, int(90, 360)), stage: STAGES[Math.min(4, Math.floor(prog / 21))], progress: prog, budget: round(int(30, 900) * 1_000_000, 1_000_000), status: prog === 100 ? '완료' : pick(PJ_ST.slice(0, 3).concat(['보류'])) }
})
const DELIVERABLES: Record<string, string[]> = {
  기획: ['개발계획서', '시장조사 보고서', '요구사항 정의서'],
  설계: ['회로도', '기구 도면', '설계 검토서(DR)'],
  시작품: ['시작품 제작 보고서', 'BOM 초안', '부품 승인원'],
  검증: ['신뢰성 시험 보고서', 'EMC 시험 성적서', 'DVT 결과서'],
  양산이관: ['양산 이관 체크리스트', 'PPAP 문서', '작업표준서'],
}
const deliverables = gen(90, (i) => {
  const st = pick(STAGES); const pj = pick(projects)
  return { no: `DL-${pad(i + 1, 5)}`, project: pj.no as string, projectName: pj.name as string, stage: st, doc: pick(DELIVERABLES[st]), rev: `Rev.${int(0, 4)}`, owner: pick(STAFF), due: dateAgo(int(-40, 60)), submitted: dateAgo(int(0, 60)), approval: pick(['미제출', '검토중', '승인', '반려']) }
})

const project_m: Module = {
  id: 'project', title: '프로젝트 관리', icon: 'folder',
  screens: [
    screen({
      id: 'pj', title: '과제 등록', desc: 'PLM 개발 과제를 등록하고 일정과 예산, 진행률을 관리합니다.', keyField: 'no', keyPrefix: 'PJ-26-',
      cols: [c('no', '과제번호', 'text', { pinned: true, width: 120 }), c('name', '과제명', 'text', { width: 220 }), c('type', '과제유형', 'text', { options: ['신규개발', '개선개발', '원가절감', '고객요청'] }), c('customer', '고객사'), c('pm', 'PM', 'text', { options: STAFF }), c('start', '시작일', 'date'), c('end', '종료예정일', 'date'), c('stage', '현재단계', 'text', { options: STAGES }), c('progress', '진행률', 'percent'), c('budget', '예산', 'money', { sum: true }), c('status', '상태', 'status', { options: PJ_ST })],
      search: [sDate('start', '시작일'), sSel('type', '과제유형', ['신규개발', '개선개발', '원가절감', '고객요청']), sSel('stage', '현재단계', STAGES), sSel('status', '상태', PJ_ST), sText('name', '과제명')],
      chart: { groupBy: [{ field: 'stage', label: '현재단계' }, { field: 'status', label: '상태' }, { field: 'type', label: '과제유형' }, { field: 'pm', label: 'PM' }], metrics: [{ field: '', label: '과제수' }, { field: 'budget', label: '예산' }] },
    }, projects),
    screen({
      id: 'deliv', title: '단계별 산출물 관리', desc: '과제 진행 단계(기획→양산이관)별 산출물의 제출과 승인을 관리합니다.', keyField: 'no', keyPrefix: 'DL-',
      cols: [c('no', '문서번호', 'text', { pinned: true, width: 110 }), c('project', '과제번호', 'text', { width: 110 }), c('projectName', '과제명', 'text', { width: 200 }), c('stage', '단계', 'text', { options: STAGES }), c('doc', '산출물', 'text', { width: 180 }), c('rev', '리비전'), c('owner', '작성자', 'text', { options: STAFF }), c('due', '제출기한', 'date'), c('submitted', '제출일', 'date'), c('approval', '승인상태', 'status', { options: ['미제출', '검토중', '승인', '반려'] })],
      search: [sSel('stage', '단계', STAGES), sSel('approval', '승인상태', ['미제출', '검토중', '승인', '반려']), sText('project', '과제번호'), sText('doc', '산출물명')],
      chart: { groupBy: [{ field: 'stage', label: '단계' }, { field: 'approval', label: '승인상태' }, { field: 'owner', label: '작성자' }], metrics: [{ field: '', label: '문서수' }] },
    }, deliverables),
  ],
}

// =================================================================
// 개발
// =================================================================
const PART_TYPES = ['완제품', '반제품', '원자재']
const parts = ALL_ITEMS.map((it, i) => ({
  code: it.code, name: it.name, type: it.code.startsWith('FG') ? '완제품' : it.code.startsWith('SF') ? '반제품' : '원자재', spec: pick(['Std', 'Type-A', 'Type-B', 'RoHS', 'Automotive']), unit: (it as { unit?: string }).unit ?? 'EA', price: it.price, maker: it.code.startsWith('RM') ? pick(SUPPLIERS) : '자체생산', rev: `R${int(0, 5)}`, regDate: dateAgo(int(30, 500)), owner: pick(STAFF), status: i % 9 === 0 ? '단종' : pick(['사용', '사용', '사용', '개발중']),
}))
const ebom: Row[] = []
PRODUCTS.forEach((p) => {
  let seq = 1
  const subs = [...SEMI].sort(() => rnd() - 0.5).slice(0, 3)
  subs.forEach((s) => {
    ebom.push({ parent: p.code, parentName: p.name, level: 1, seq: seq++ * 10, child: s.code, childName: s.name, type: '반제품', qty: int(1, 2), unit: 'EA', rev: `R${int(0, 3)}`, status: pick(['확정', '확정', '검토중']) })
    const raws = [...RAW].sort(() => rnd() - 0.5).slice(0, 3)
    raws.forEach((r) => ebom.push({ parent: p.code, parentName: p.name, level: 2, seq: seq++ * 10, child: r.code, childName: r.name, type: '원자재', qty: int(1, 12), unit: r.unit, rev: `R${int(0, 3)}`, status: pick(['확정', '확정', '검토중']) }))
  })
})
const ECO_ST = ['요청', '검토중', '승인', '반영완료', '반려']
const ecos = gen(36, (i) => {
  const it = pick(ALL_ITEMS)
  return { no: `ECO-26-${pad(i + 1, 3)}`, date: dateAgo(int(0, 120)), part: it.code, partName: it.name, reason: pick(['원가절감', '품질개선', '고객요청', '부품단종 대체', '생산성 향상']), content: pick(['재질 변경', '치수 공차 조정', '대체 부품 적용', '회로 수정', '체결 방식 변경']), grade: pick(['A(긴급)', 'B(일반)', 'C(경미)']), requester: pick(STAFF), applyDate: dateAgo(int(-30, 60)), status: pick(ECO_ST) }
})

const dev_m: Module = {
  id: 'dev', title: '개발', icon: 'cpu',
  screens: [
    screen({
      id: 'part', title: '부품 등록', desc: '품목 마스터(완제품·반제품·원자재)를 등록하고 리비전을 관리합니다.', keyField: 'code', keyPrefix: 'RM-',
      cols: [c('code', '품목코드', 'text', { pinned: true, width: 110 }), c('name', '품목명', 'text', { width: 200 }), c('type', '품목구분', 'text', { options: PART_TYPES }), c('spec', '규격'), c('unit', '단위', 'text', { options: ['EA', 'KG', 'M', 'SET'] }), c('price', '표준단가', 'money'), c('maker', '제조사'), c('rev', '리비전'), c('regDate', '등록일', 'date'), c('owner', '담당자', 'text', { options: STAFF }), c('status', '상태', 'status', { options: ['사용', '개발중', '단종'] })],
      search: [sSel('type', '품목구분', PART_TYPES), sSel('status', '상태', ['사용', '개발중', '단종']), sText('code', '품목코드'), sText('name', '품목명')],
      chart: { groupBy: [{ field: 'type', label: '품목구분' }, { field: 'status', label: '상태' }, { field: 'maker', label: '제조사' }], metrics: [{ field: '', label: '품목수' }, { field: 'price', label: '표준단가 합' }] },
    }, parts),
    screen({
      id: 'ebom', title: 'e-BOM 구성', desc: '설계 기준의 제품 구성(Engineering BOM)을 레벨별로 관리합니다.', keyField: 'child', keyPrefix: '',
      cols: [c('parent', '모품목코드', 'text', { pinned: true, width: 110 }), c('parentName', '모품목명', 'text', { width: 190 }), c('level', '레벨', 'number', { width: 80 }), c('seq', '순번', 'number', { width: 80 }), c('child', '자품목코드', 'text', { width: 110 }), c('childName', '자품목명', 'text', { width: 180 }), c('type', '구분', 'text', { options: ['반제품', '원자재'] }), c('qty', '소요량', 'number'), c('unit', '단위'), c('rev', '리비전'), c('status', '상태', 'status', { options: ['확정', '검토중'] })],
      search: [sSel('parentName', '모품목', PRODUCTS.map((p) => p.name)), sSel('type', '구분', ['반제품', '원자재']), sText('childName', '자품목명')],
      chart: { groupBy: [{ field: 'parentName', label: '모품목' }, { field: 'type', label: '구분' }, { field: 'status', label: '상태' }], metrics: [{ field: '', label: '구성 부품수' }, { field: 'qty', label: '소요량 합' }] },
    }, ebom),
    screen({
      id: 'eco', title: '설계변경', desc: '설계변경(ECO) 요청부터 승인, 생산 반영까지의 이력을 관리합니다.', keyField: 'no', keyPrefix: 'ECO-26-',
      cols: [c('no', 'ECO번호', 'text', { pinned: true, width: 120 }), c('date', '요청일', 'date'), c('part', '품목코드', 'text', { width: 110 }), c('partName', '품목명', 'text', { width: 180 }), c('reason', '변경사유', 'text', { options: ['원가절감', '품질개선', '고객요청', '부품단종 대체', '생산성 향상'] }), c('content', '변경내용', 'text', { width: 150 }), c('grade', '등급', 'text', { options: ['A(긴급)', 'B(일반)', 'C(경미)'] }), c('requester', '요청자', 'text', { options: STAFF }), c('applyDate', '적용예정일', 'date'), c('status', '상태', 'status', { options: ECO_ST })],
      search: [sDate('date', '요청일'), sSel('reason', '변경사유', ['원가절감', '품질개선', '고객요청', '부품단종 대체', '생산성 향상']), sSel('status', '상태', ECO_ST), sText('partName', '품목명')],
      chart: { groupBy: [{ field: 'status', label: '상태' }, { field: 'reason', label: '변경사유' }, { field: 'grade', label: '등급' }], metrics: [{ field: '', label: '건수' }] },
    }, ecos),
  ],
}

// =================================================================
// 구매
// =================================================================
const mbom: Row[] = []
PRODUCTS.forEach((p) => {
  ;[...RAW].sort(() => rnd() - 0.5).slice(0, 5).forEach((r, k) => {
    mbom.push({ product: p.code, productName: p.name, process: PROCESSES[k % 4], child: r.code, childName: r.name, qty: int(1, 12), unit: r.unit, loss: int(0, 5), supplier: pick(SUPPLIERS), price: r.price, cost: 0, supplyType: pick(['사급', '자재창고', '자재창고']) })
  })
})
mbom.forEach((m) => { m.cost = Math.round((m.qty as number) * (m.price as number) * (1 + (m.loss as number) / 100)) })
const PO_ST = ['작성', '발주확정', '부분입고', '입고완료', '취소']
const pos = gen(70, (i) => {
  const r = pick(RAW); const qty = round(int(100, 5000), 50); const d = dateAgo(int(0, 88))
  return { no: `PO-2611-${pad(i + 1)}`, date: d, supplier: pick(SUPPLIERS), item: r.name, qty, price: r.price, amount: qty * r.price, dueDate: addDays(d, int(5, 21)), buyer: pick(STAFF), status: pick(PO_ST) }
})
const receipts = gen(66, (i) => {
  const r = pick(RAW); const qty = round(int(100, 5000), 50)
  return { no: `GR-2611-${pad(i + 1)}`, date: dateAgo(int(0, 88)), poNo: `PO-2611-${pad(int(1, 70))}`, supplier: pick(SUPPLIERS), item: r.name, qty, amount: qty * r.price, warehouse: pick(WAREHOUSES.slice(0, 2)), inspect: pick(['검사대기', '합격', '합격', '불합격']), status: pick(['입고대기', '입고완료']) }
})

const purchase_m: Module = {
  id: 'purchase', title: '구매', icon: 'cart',
  screens: [
    screen({
      id: 'mbom', title: 'M-BOM 구성', desc: '생산 공정 기준의 자재 구성(Manufacturing BOM)과 구매 원가를 관리합니다.', keyField: 'child', keyPrefix: '',
      cols: [c('product', '제품코드', 'text', { pinned: true, width: 110 }), c('productName', '제품명', 'text', { width: 190 }), c('process', '투입공정', 'text', { options: PROCESSES }), c('child', '자재코드', 'text', { width: 110 }), c('childName', '자재명', 'text', { width: 170 }), c('qty', '소요량', 'number'), c('unit', '단위'), c('loss', 'LOSS율(%)', 'number'), c('supplier', '주 공급사', 'text', { options: SUPPLIERS }), c('price', '구매단가', 'money'), c('cost', '재료비', 'money', { sum: true }), c('supplyType', '공급구분', 'text', { options: ['사급', '자재창고'] })],
      search: [sSel('productName', '제품', PRODUCTS.map((p) => p.name)), sSel('process', '투입공정', PROCESSES), sSel('supplier', '공급사', SUPPLIERS)],
      chart: { groupBy: [{ field: 'productName', label: '제품' }, { field: 'supplier', label: '공급사' }, { field: 'process', label: '투입공정' }], metrics: [{ field: 'cost', label: '재료비' }, { field: '', label: '자재수' }] },
    }, mbom),
    screen({
      id: 'po', title: '발주', desc: '공급사별 발주서를 작성하고 납기와 입고 진행을 관리합니다.', keyField: 'no', keyPrefix: 'PO-2611-',
      cols: [c('no', '발주번호', 'text', { pinned: true, width: 130 }), c('date', '발주일자', 'date'), c('supplier', '공급사', 'text', { options: SUPPLIERS }), c('item', '품목', 'text', { width: 170, options: RAW.map((r) => r.name) }), c('qty', '발주수량', 'number', { sum: true }), c('price', '단가', 'money'), c('amount', '발주금액', 'money', { sum: true }), c('dueDate', '납기일', 'date'), c('buyer', '구매담당', 'text', { options: STAFF }), c('status', '상태', 'status', { options: PO_ST })],
      search: [sDate('date', '발주일자'), sSel('supplier', '공급사', SUPPLIERS), sSel('status', '상태', PO_ST), sText('item', '품목명')],
      chart: { groupBy: [{ field: 'supplier', label: '공급사' }, { field: 'status', label: '상태' }, { field: 'item', label: '품목' }], metrics: [{ field: 'amount', label: '발주금액' }, { field: '', label: '건수' }] },
    }, pos),
    screen({
      id: 'gr', title: '입고', desc: '발주 건에 대한 자재 입고와 수입검사 결과를 등록합니다.', keyField: 'no', keyPrefix: 'GR-2611-',
      cols: [c('no', '입고번호', 'text', { pinned: true, width: 130 }), c('date', '입고일자', 'date'), c('poNo', '발주번호'), c('supplier', '공급사', 'text', { options: SUPPLIERS }), c('item', '품목', 'text', { width: 170, options: RAW.map((r) => r.name) }), c('qty', '입고수량', 'number', { sum: true }), c('amount', '입고금액', 'money', { sum: true }), c('warehouse', '입고창고', 'text', { options: WAREHOUSES }), c('inspect', '수입검사', 'status', { options: ['검사대기', '합격', '불합격'] }), c('status', '상태', 'status', { options: ['입고대기', '입고완료'] })],
      search: [sDate('date', '입고일자'), sSel('supplier', '공급사', SUPPLIERS), sSel('inspect', '수입검사', ['검사대기', '합격', '불합격']), sSel('status', '상태', ['입고대기', '입고완료'])],
      chart: { groupBy: [{ field: 'supplier', label: '공급사' }, { field: 'inspect', label: '수입검사' }, { field: 'warehouse', label: '입고창고' }], metrics: [{ field: 'amount', label: '입고금액' }, { field: 'qty', label: '입고수량' }, { field: '', label: '건수' }] },
    }, receipts),
  ],
}

// =================================================================
// 재고 관리
// =================================================================
const stockRows = (items: { code: string; name: string; price: number; unit?: string }[]) => {
  const out: Row[] = []
  items.forEach((it) => {
    WAREHOUSES.slice(0, 3).forEach((wh) => {
      if (rnd() < 0.25) return
      const base = it.price > 100000 ? int(0, 300) : it.price > 10000 ? int(0, 1500) : int(0, 20000)
      const safety = Math.round(base * (0.3 + rnd() * 0.6))
      const inQ = int(0, Math.max(1, Math.round(base * 0.6))); const outQ = int(0, Math.max(1, Math.round(base * 0.6)))
      out.push({ code: it.code, name: it.name, warehouse: wh, unit: it.unit ?? 'EA', begin: base - inQ + outQ, inQty: inQ, outQty: outQ, stock: base, safety, amount: base * it.price, lastMove: dateAgo(int(0, 30)), state: base === 0 ? '재고없음' : base < safety ? '안전재고 미달' : '정상' })
    })
  })
  return out
}
const STOCK_ST = ['정상', '안전재고 미달', '재고없음']
const stockCols = (): ColDef[] => [c('code', '품목코드', 'text', { pinned: true, width: 110 }), c('name', '품목명', 'text', { width: 190 }), c('warehouse', '창고', 'text', { options: WAREHOUSES }), c('unit', '단위'), c('begin', '기초재고', 'number', { sum: true }), c('inQty', '입고', 'number', { sum: true }), c('outQty', '출고', 'number', { sum: true }), c('stock', '현재고', 'number', { sum: true }), c('safety', '안전재고', 'number'), c('amount', '재고금액', 'money', { sum: true }), c('lastMove', '최종수불일', 'date'), c('state', '재고상태', 'status', { options: STOCK_ST })]
const stockSearch = (items: { name: string }[]): SearchField[] => [sSel('warehouse', '창고', WAREHOUSES.slice(0, 3)), sSel('name', '품목', items.map((i) => i.name)), sSel('state', '재고상태', STOCK_ST)]
const stockChart = { groupBy: [{ field: 'name', label: '품목' }, { field: 'warehouse', label: '창고' }, { field: 'state', label: '재고상태' }], metrics: [{ field: 'amount', label: '재고금액' }, { field: 'stock', label: '현재고' }] }

const stock_m: Module = {
  id: 'stock', title: '재고 관리', icon: 'boxes',
  screens: [
    screen({ id: 'raw', title: '원자재 재고', desc: '창고별 원자재 재고와 수불 현황, 안전재고 미달 품목을 조회합니다.', keyField: 'code', keyPrefix: 'RM-', cols: stockCols(), search: stockSearch(RAW), chart: stockChart }, stockRows(RAW)),
    screen({ id: 'semi', title: '반제품 재고', desc: '공정 간 반제품(ASSY) 재고를 창고별로 조회합니다.', keyField: 'code', keyPrefix: 'SF-', cols: stockCols(), search: stockSearch(SEMI), chart: stockChart }, stockRows(SEMI)),
    screen({ id: 'fg', title: '완제품 재고', desc: '출하 가능한 완제품 재고를 창고별로 조회합니다.', keyField: 'code', keyPrefix: 'FG-', cols: stockCols(), search: stockSearch(PRODUCTS), chart: stockChart }, stockRows(PRODUCTS)),
  ],
}

// =================================================================
// 생산 관리
// =================================================================
const plans = gen(48, (i) => {
  const p = pick([...PRODUCTS, ...SEMI]); const qty = round(int(50, 2000), 10); const start = dateAgo(int(-30, 60))
  return { no: `PP-2611-${pad(i + 1)}`, item: p.name, qty, line: pick(LINES), start, end: addDays(start, int(2, 14)), orderNo: rnd() < 0.7 ? `SO-2611-${pad(int(1, 72))}` : '재고보충', planner: pick(STAFF), status: pick(['계획', '확정', '지시완료', '완료']) }
})
const WO_ST = ['대기', '진행중', '완료', '중단']
const wos = gen(80, (i) => {
  const p = pick([...PRODUCTS, ...SEMI]); const qty = round(int(50, 1500), 10); const done = int(0, qty); const d = dateAgo(int(0, 60))
  return { no: `WO-2611-${pad(i + 1)}`, date: d, planNo: `PP-2611-${pad(int(1, 48))}`, item: p.name, line: pick(LINES), process: pick(PROCESSES), qty, done, rate: Math.round((done / qty) * 100), worker: pick(STAFF), due: addDays(d, int(1, 7)), status: done === qty ? '완료' : done === 0 ? '대기' : pick(['진행중', '진행중', '중단']) }
})
const results = gen(110, (i) => {
  const p = pick([...PRODUCTS, ...SEMI]); const qty = round(int(20, 600), 5); const bad = rnd() < 0.6 ? int(0, Math.round(qty * 0.04)) : 0
  return { no: `PR-2611-${pad(i + 1)}`, date: dateAgo(int(0, 60)), woNo: `WO-2611-${pad(int(1, 80))}`, item: p.name, line: pick(LINES), process: pick(PROCESSES), shift: pick(['주간', '야간']), good: qty - bad, bad, yield: Math.round(((qty - bad) / qty) * 1000) / 10, hours: int(4, 12), worker: pick(STAFF) }
})
const NCR_ST = ['등록', '원인분석', '조치중', '완료']
const ncrs = gen(42, (i) => {
  const p = pick([...PRODUCTS, ...SEMI, ...RAW]); const qty = int(1, 120)
  return { no: `NCR-26-${pad(i + 1, 3)}`, date: dateAgo(int(0, 90)), source: pick(['수입검사', '공정검사', '출하검사', '고객클레임']), item: p.name, defect: pick(DEFECTS), qty, loss: qty * p.price, disposition: pick(['재작업', '폐기', '특채', '반품']), owner: pick(STAFF), status: pick(NCR_ST) }
})

const prod_m: Module = {
  id: 'prod', title: '생산 관리', icon: 'factory',
  screens: [
    screen({
      id: 'plan', title: '생산계획 수립', desc: '수주와 재고를 기준으로 라인별 생산계획을 수립합니다.', keyField: 'no', keyPrefix: 'PP-2611-',
      cols: [c('no', '계획번호', 'text', { pinned: true, width: 130 }), c('item', '품목', 'text', { width: 190, options: [...PRODUCTS, ...SEMI].map((p) => p.name) }), c('qty', '계획수량', 'number', { sum: true }), c('line', '생산라인', 'text', { options: LINES }), c('start', '시작일', 'date'), c('end', '완료예정일', 'date'), c('orderNo', '근거(수주)'), c('planner', '계획담당', 'text', { options: STAFF }), c('status', '상태', 'status', { options: ['계획', '확정', '지시완료', '완료'] })],
      search: [sDate('start', '시작일'), sSel('line', '생산라인', LINES), sSel('status', '상태', ['계획', '확정', '지시완료', '완료']), sText('item', '품목명')],
      chart: { groupBy: [{ field: 'line', label: '생산라인' }, { field: 'item', label: '품목' }, { field: 'status', label: '상태' }], metrics: [{ field: 'qty', label: '계획수량' }, { field: '', label: '건수' }] },
    }, plans),
    screen({
      id: 'wo', title: '작업지시 생성/조회', desc: '생산계획을 작업지시로 전개하고 공정별 진행률을 조회합니다.', keyField: 'no', keyPrefix: 'WO-2611-',
      cols: [c('no', '작업지시번호', 'text', { pinned: true, width: 130 }), c('date', '지시일자', 'date'), c('planNo', '계획번호'), c('item', '품목', 'text', { width: 180, options: [...PRODUCTS, ...SEMI].map((p) => p.name) }), c('line', '라인', 'text', { options: LINES }), c('process', '공정', 'text', { options: PROCESSES }), c('qty', '지시수량', 'number', { sum: true }), c('done', '실적수량', 'number', { sum: true }), c('rate', '진척률', 'percent'), c('worker', '작업자', 'text', { options: STAFF }), c('due', '완료기한', 'date'), c('status', '상태', 'status', { options: WO_ST })],
      search: [sDate('date', '지시일자'), sSel('line', '라인', LINES), sSel('process', '공정', PROCESSES), sSel('status', '상태', WO_ST)],
      chart: { groupBy: [{ field: 'status', label: '상태' }, { field: 'line', label: '라인' }, { field: 'process', label: '공정' }], metrics: [{ field: 'qty', label: '지시수량' }, { field: 'done', label: '실적수량' }, { field: '', label: '건수' }] },
    }, wos),
    screen({
      id: 'result', title: '작업실적 등록/조회', desc: '작업지시별 양품·불량 실적과 수율을 등록하고 조회합니다.', keyField: 'no', keyPrefix: 'PR-2611-',
      cols: [c('no', '실적번호', 'text', { pinned: true, width: 130 }), c('date', '실적일자', 'date'), c('woNo', '작업지시번호', 'text', { width: 130 }), c('item', '품목', 'text', { width: 180, options: [...PRODUCTS, ...SEMI].map((p) => p.name) }), c('line', '라인', 'text', { options: LINES }), c('process', '공정', 'text', { options: PROCESSES }), c('shift', '근무조', 'text', { options: ['주간', '야간'] }), c('good', '양품수량', 'number', { sum: true }), c('bad', '불량수량', 'number', { sum: true }), c('yield', '수율(%)', 'number'), c('hours', '작업시간(h)', 'number', { sum: true }), c('worker', '작업자', 'text', { options: STAFF })],
      search: [sDate('date', '실적일자'), sSel('line', '라인', LINES), sSel('process', '공정', PROCESSES), sSel('shift', '근무조', ['주간', '야간'])],
      chart: { groupBy: [{ field: 'line', label: '라인' }, { field: 'process', label: '공정' }, { field: 'item', label: '품목' }, { field: 'shift', label: '근무조' }], metrics: [{ field: 'good', label: '양품수량' }, { field: 'bad', label: '불량수량' }, { field: 'hours', label: '작업시간' }] },
    }, results),
    screen({
      id: 'ncr', title: '불량처리(부적합)', desc: '부적합 발생 건을 등록하고 원인분석과 처리(재작업·폐기·특채)를 관리합니다.', keyField: 'no', keyPrefix: 'NCR-26-',
      cols: [c('no', '부적합번호', 'text', { pinned: true, width: 120 }), c('date', '발생일', 'date'), c('source', '발생구분', 'text', { options: ['수입검사', '공정검사', '출하검사', '고객클레임'] }), c('item', '품목', 'text', { width: 180 }), c('defect', '불량유형', 'text', { options: DEFECTS }), c('qty', '불량수량', 'number', { sum: true }), c('loss', '손실금액', 'money', { sum: true }), c('disposition', '처리방법', 'text', { options: ['재작업', '폐기', '특채', '반품'] }), c('owner', '담당자', 'text', { options: STAFF }), c('status', '상태', 'status', { options: NCR_ST })],
      search: [sDate('date', '발생일'), sSel('source', '발생구분', ['수입검사', '공정검사', '출하검사', '고객클레임']), sSel('defect', '불량유형', DEFECTS), sSel('status', '상태', NCR_ST)],
      chart: { groupBy: [{ field: 'defect', label: '불량유형' }, { field: 'source', label: '발생구분' }, { field: 'disposition', label: '처리방법' }, { field: 'status', label: '상태' }], metrics: [{ field: 'qty', label: '불량수량' }, { field: 'loss', label: '손실금액' }, { field: '', label: '건수' }] },
    }, ncrs),
  ],
}

// =================================================================
// 품질 관리
// =================================================================
const RESULT = ['합격', '합격', '합격', '조건부합격', '불합격']
const iqc = gen(70, (i) => {
  const r = pick(RAW); const lot = round(int(200, 5000), 50); const sample = Math.min(lot, int(13, 125)); const res = pick(RESULT)
  return { no: `IQC-2611-${pad(i + 1)}`, date: dateAgo(int(0, 88)), grNo: `GR-2611-${pad(int(1, 66))}`, supplier: pick(SUPPLIERS), item: r.name, lot, sample, bad: res === '합격' ? 0 : int(1, 6), inspector: pick(STAFF), result: res }
})
const pqc = gen(84, (i) => {
  const p = pick([...PRODUCTS, ...SEMI]); const sample = int(5, 50); const res = pick(RESULT)
  return { no: `PQC-2611-${pad(i + 1)}`, date: dateAgo(int(0, 60)), woNo: `WO-2611-${pad(int(1, 80))}`, item: p.name, line: pick(LINES), process: pick(PROCESSES), type: pick(['초물', '중물', '종물', '순회']), sample, bad: res === '합격' ? 0 : int(1, 4), inspector: pick(STAFF), result: res }
})
const oqc = gen(58, (i) => {
  const p = pick(PRODUCTS); const lot = int(20, 600); const sample = Math.min(lot, int(8, 50)); const res = pick(RESULT)
  return { no: `OQC-2611-${pad(i + 1)}`, date: dateAgo(int(0, 88)), shipNo: `SH-2611-${pad(int(1, 60))}`, customer: pick(CUSTOMERS), item: p.name, lot, sample, bad: res === '합격' ? 0 : int(1, 3), inspector: pick(STAFF), result: res }
})
const RES_OPT = ['합격', '조건부합격', '불합격']

const qc_m: Module = {
  id: 'qc', title: '품질 관리', icon: 'shield',
  screens: [
    screen({
      id: 'iqc', title: '수입검사', desc: '입고 자재에 대한 수입검사(IQC) 결과를 등록하고 공급사별 품질을 조회합니다.', keyField: 'no', keyPrefix: 'IQC-2611-',
      cols: [c('no', '검사번호', 'text', { pinned: true, width: 130 }), c('date', '검사일자', 'date'), c('grNo', '입고번호'), c('supplier', '공급사', 'text', { options: SUPPLIERS }), c('item', '품목', 'text', { width: 170, options: RAW.map((r) => r.name) }), c('lot', 'LOT수량', 'number', { sum: true }), c('sample', '시료수', 'number', { sum: true }), c('bad', '불량수', 'number', { sum: true }), c('inspector', '검사자', 'text', { options: STAFF }), c('result', '판정', 'status', { options: RES_OPT })],
      search: [sDate('date', '검사일자'), sSel('supplier', '공급사', SUPPLIERS), sSel('result', '판정', RES_OPT), sText('item', '품목명')],
      chart: { groupBy: [{ field: 'result', label: '판정' }, { field: 'supplier', label: '공급사' }, { field: 'item', label: '품목' }], metrics: [{ field: '', label: '검사건수' }, { field: 'bad', label: '불량수' }] },
    }, iqc),
    screen({
      id: 'pqc', title: '공정검사', desc: '공정별 초·중·종물 및 순회 검사(PQC) 결과를 관리합니다.', keyField: 'no', keyPrefix: 'PQC-2611-',
      cols: [c('no', '검사번호', 'text', { pinned: true, width: 130 }), c('date', '검사일자', 'date'), c('woNo', '작업지시번호', 'text', { width: 130 }), c('item', '품목', 'text', { width: 180, options: [...PRODUCTS, ...SEMI].map((p) => p.name) }), c('line', '라인', 'text', { options: LINES }), c('process', '공정', 'text', { options: PROCESSES }), c('type', '검사구분', 'text', { options: ['초물', '중물', '종물', '순회'] }), c('sample', '시료수', 'number', { sum: true }), c('bad', '불량수', 'number', { sum: true }), c('inspector', '검사자', 'text', { options: STAFF }), c('result', '판정', 'status', { options: RES_OPT })],
      search: [sDate('date', '검사일자'), sSel('line', '라인', LINES), sSel('process', '공정', PROCESSES), sSel('result', '판정', RES_OPT)],
      chart: { groupBy: [{ field: 'result', label: '판정' }, { field: 'process', label: '공정' }, { field: 'line', label: '라인' }, { field: 'type', label: '검사구분' }], metrics: [{ field: '', label: '검사건수' }, { field: 'bad', label: '불량수' }] },
    }, pqc),
    screen({
      id: 'oqc', title: '출하검사', desc: '출하 전 완제품 검사(OQC) 결과와 고객사별 판정 현황을 관리합니다.', keyField: 'no', keyPrefix: 'OQC-2611-',
      cols: [c('no', '검사번호', 'text', { pinned: true, width: 130 }), c('date', '검사일자', 'date'), c('shipNo', '출하번호'), c('customer', '거래처', 'text', { options: CUSTOMERS }), c('item', '품목', 'text', { width: 190, options: PRODUCTS.map((p) => p.name) }), c('lot', 'LOT수량', 'number', { sum: true }), c('sample', '시료수', 'number', { sum: true }), c('bad', '불량수', 'number', { sum: true }), c('inspector', '검사자', 'text', { options: STAFF }), c('result', '판정', 'status', { options: RES_OPT })],
      search: [sDate('date', '검사일자'), sSel('customer', '거래처', CUSTOMERS), sSel('result', '판정', RES_OPT), sText('item', '품목명')],
      chart: { groupBy: [{ field: 'result', label: '판정' }, { field: 'customer', label: '거래처' }, { field: 'item', label: '품목' }], metrics: [{ field: '', label: '검사건수' }, { field: 'bad', label: '불량수' }] },
    }, oqc),
  ],
}

export const MODULES: Module[] = [sales_m, project_m, dev_m, purchase_m, stock_m, prod_m, qc_m]
