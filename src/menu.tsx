import type { ComponentType } from 'react'
import { GENERIC } from './data'
import type { Module, Screen } from './types'
import BomEditor from './plm/BomEditor'
import DrawingRegister, { DrawingList } from './plm/Drawings'
import { BomCompare, BomRelease, WhereUsed } from './plm/DesignMisc'
import { ChangeStatus, EcnScreen, EcoScreen, EcrScreen } from './plm/Change'
import { PoCreate, PoList, PoStatus, PurchaseBom } from './plm/Purchase'
import ApprovalBox from './plm/Approval'
import { PriceMaster, ProjectUnits, SupplierMaster } from './plm/Masters'

/** 전용 화면 (BOM·도면·설계변경·발주·결재) */
export const CUSTOM: Record<string, ComponentType> = {
  projunit: ProjectUnits,
  bom: BomEditor, drawreg: DrawingRegister, drawlist: DrawingList, release: BomRelease, compare: BomCompare, whereused: WhereUsed,
  ecr: EcrScreen, eco: EcoScreen, ecn: EcnScreen, ecstatus: ChangeStatus,
  mbom: PurchaseBom, pocreate: PoCreate, polist: PoList, postatus: PoStatus, price: PriceMaster, supplier: SupplierMaster,
  approval: ApprovalBox,
}

const cs = (id: string, title: string, group?: string): Screen & { group?: string } => ({ id, title, custom: true, desc: '', keyField: '', keyPrefix: '', cols: [], search: [], rows: [], chart: { groupBy: [], metrics: [] }, group })
const g = (m: Module, id: string) => m.screens.find((x) => x.id === id)!

const { sales_m, purchase_m, stock_m, prod_m, qc_m } = GENERIC

export const MODULES: (Module & { screens: (Screen & { group?: string; star?: boolean })[] })[] = [
  { id: 'sales', title: '영업·프로젝트', icon: 'briefcase', screens: [g(sales_m, 'quote'), g(sales_m, 'order'), cs('projunit', '프로젝트·Unit 구성'), g(sales_m, 'ship'), g(sales_m, 'sales')] },
  {
    id: 'design', title: '설계·개발', icon: 'cpu', screens: [
      { ...cs('bom', 'BOM 등록', 'BOM·도면'), star: true }, { ...cs('drawreg', '도면 등록', 'BOM·도면'), star: true }, cs('drawlist', '도면 조회·뷰어', 'BOM·도면'),
      cs('release', 'BOM 배포', 'BOM·도면'), cs('compare', 'BOM 비교', 'BOM·도면'), cs('whereused', 'BOM 조회·역전개', 'BOM·도면'),
      cs('ecr', 'ECR 변경 요청', '설계변경'), { ...cs('eco', 'ECO 변경 지시', '설계변경'), star: true }, cs('ecn', 'ECN 변경 통보', '설계변경'), cs('ecstatus', '설계변경 현황', '설계변경'),
    ],
  },
  {
    id: 'purchase', title: '구매', icon: 'cart', screens: [
      cs('mbom', '구매 BOM'), { ...cs('pocreate', '발주 생성'), star: true }, cs('polist', '발주서 관리'), cs('postatus', '발주 현황'),
      cs('price', '품목·단가 마스터', '기준정보'), cs('supplier', '공급업체 관리', '기준정보'),
    ],
  },
  { id: 'stock', title: '자재·입고', icon: 'boxes', screens: [g(purchase_m, 'gr'), ...stock_m.screens] },
  { ...prod_m, title: '생산·출하' },
  qc_m,
  { id: 'approval', title: '결재', icon: 'stamp', screens: [{ ...cs('approval', '결재함'), star: true }] },
]

export const findScreen = (screenId: string) => {
  for (const m of MODULES) { const sc = m.screens.find((x) => x.id === screenId); if (sc) return { module: m, screen: sc } }
  return null
}
