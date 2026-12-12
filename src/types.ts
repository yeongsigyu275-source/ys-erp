export type ColType = 'text' | 'number' | 'money' | 'date' | 'status' | 'percent'

export interface ColDef {
  field: string
  header: string
  type?: ColType
  width?: number
  options?: string[] // 등록 폼에서 select로 표시
  pinned?: boolean
  sum?: boolean // 합계 행에 표시
}

export type SearchType = 'text' | 'select' | 'daterange'

export interface SearchField {
  field: string
  label: string
  type: SearchType
  options?: string[]
}

export type Row = Record<string, string | number>

export interface Screen {
  id: string
  custom?: boolean
  group?: string
  star?: boolean
  title: string
  desc: string
  keyField: string
  keyPrefix: string
  cols: ColDef[]
  search: SearchField[]
  rows: Row[]
  chart: {
    groupBy: { field: string; label: string }[]
    metrics: { field: string; label: string }[] // field '' = 건수
  }
}

export interface Module {
  id: string
  title: string
  icon: string
  screens: Screen[]
}
