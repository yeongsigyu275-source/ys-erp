import type { ComponentType } from 'react'
import type { Module, Screen } from './types'
import BomEditor from './plm/BomEditor'
import DrawingRegister, { DrawingList } from './plm/Drawings'
import { BomCompare, BomRelease, WhereUsed } from './plm/DesignMisc'
import { ChangeStatus, EcnScreen, EcoScreen, EcrScreen } from './plm/Change'
import { PoCreate, PoList, PoStatus, PurchaseBom } from './plm/Purchase'
import { PoDashScreen } from './ops/PurchaseDash'
import ApprovalBox from './plm/Approval'
import { PriceMaster, ProjectUnits, SupplierMaster } from './plm/Masters'
import { CustomerScreen, HomeScreen } from './ops/Home'
import { BillingScreen, QuoteScreen, SalesOrderScreen } from './ops/Sales'
import { ScheduleScreen } from './ops/Project'
import { IssueScreen, LedgerScreen, ReceiveScreen, StockScreen } from './ops/Material'
import { ProdBoard, WoScreen, WorkLogScreen } from './ops/Production'
import { FatScreen, IqcScreen, NcrScreen } from './ops/Quality'
import { AsScreen, InstallScreen, ShipScreen } from './ops/Delivery'
import { CostScreen, ExpenseScreen } from './ops/Cost'

/** 화면 ID → 컴포넌트 */
export const CUSTOM: Record<string, ComponentType> = {
  home: HomeScreen,
  quote: QuoteScreen, salesorder: SalesOrderScreen, billing: BillingScreen,
  projunit: ProjectUnits, schedule: ScheduleScreen,
  bom: BomEditor, drawreg: DrawingRegister, drawlist: DrawingList, release: BomRelease, compare: BomCompare, whereused: WhereUsed,
  ecr: EcrScreen, eco: EcoScreen, ecn: EcnScreen, ecstatus: ChangeStatus,
  podash: PoDashScreen, mbom: PurchaseBom, pocreate: PoCreate, polist: PoList, postatus: PoStatus,
  receive: ReceiveScreen, stock: StockScreen, issue: IssueScreen, ledger: LedgerScreen,
  wo: WoScreen, worklog: WorkLogScreen, prodboard: ProdBoard,
  iqc: IqcScreen, fat: FatScreen, ncr: NcrScreen,
  ship: ShipScreen, install: InstallScreen, as: AsScreen,
  cost: CostScreen, expense: ExpenseScreen,
  customer: CustomerScreen, price: PriceMaster, supplier: SupplierMaster,
  approval: ApprovalBox,
}

type MenuScreen = Screen & { group?: string; star?: boolean }
const cs = (id: string, title: string, group?: string, star?: boolean): MenuScreen => ({ id, title, custom: true, desc: '', keyField: '', keyPrefix: '', cols: [], search: [], rows: [], chart: { groupBy: [], metrics: [] }, group, star })

export const MODULES: (Module & { screens: MenuScreen[] })[] = [
  { id: 'home', title: '홈', icon: 'home', screens: [cs('home', '대시보드')] },
  { id: 'sales', title: '영업', icon: 'briefcase', screens: [cs('quote', '견적 관리', undefined, true), cs('salesorder', '수주 관리'), cs('billing', '매출·수금')] },
  { id: 'project', title: '프로젝트', icon: 'folder', screens: [cs('schedule', '프로젝트 일정·진척', undefined, true), cs('projunit', '프로젝트·Unit 구성')] },
  {
    id: 'design', title: '설계·개발', icon: 'cpu', screens: [
      cs('bom', 'BOM 등록', 'BOM·도면', true), cs('drawreg', '도면 등록', 'BOM·도면', true), cs('drawlist', '도면 조회·뷰어', 'BOM·도면'),
      cs('release', 'BOM 배포', 'BOM·도면'), cs('compare', 'BOM 비교', 'BOM·도면'), cs('whereused', 'BOM 조회·역전개', 'BOM·도면'),
      cs('ecr', 'ECR 변경 요청', '설계변경'), cs('eco', 'ECO 변경 지시', '설계변경', true), cs('ecn', 'ECN 변경 통보', '설계변경'), cs('ecstatus', '설계변경 현황', '설계변경'),
    ],
  },
  { id: 'purchase', title: '구매', icon: 'cart', screens: [cs('podash', '프로젝트별 발주·입고 현황', undefined, true), cs('mbom', '구매 BOM'), cs('pocreate', '발주 생성', undefined, true), cs('polist', '발주서 관리'), cs('postatus', '발주 현황')] },
  { id: 'stock', title: '자재·재고', icon: 'boxes', screens: [cs('receive', '입고 처리', undefined, true), cs('stock', '재고 현황'), cs('issue', '자재 불출'), cs('ledger', '재고 수불부')] },
  { id: 'prod', title: '생산', icon: 'factory', screens: [cs('wo', '작업지시', undefined, true), cs('worklog', '작업 실적'), cs('prodboard', '생산 현황판')] },
  { id: 'qc', title: '품질', icon: 'shield', screens: [cs('iqc', '수입검사'), cs('fat', 'FAT 출하 전 검사', undefined, true), cs('ncr', '부적합(NCR) 관리')] },
  { id: 'delivery', title: '출하·설치', icon: 'truck', screens: [cs('ship', '출하 관리'), cs('install', '설치·시운전'), cs('as', 'A/S 관리')] },
  { id: 'cost', title: '원가', icon: 'coins', screens: [cs('cost', '프로젝트 원가', undefined, true), cs('expense', '경비 관리')] },
  { id: 'master', title: '기준정보', icon: 'db', screens: [cs('customer', '고객사 관리'), cs('supplier', '공급업체 관리'), cs('price', '품목·단가 마스터')] },
  { id: 'approval', title: '결재', icon: 'stamp', screens: [cs('approval', '결재함', undefined, true)] },
]

export const findScreen = (screenId: string) => {
  for (const m of MODULES) { const sc = m.screens.find((x) => x.id === screenId); if (sc) return { module: m, screen: sc } }
  return null
}
