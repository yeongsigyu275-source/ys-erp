import { InfoTip } from './plm/ui'
import { useMemo, useRef, useState } from 'react'
import { AgGridReact } from 'ag-grid-react'
import { themeQuartz, type ColDef as AgColDef, type ICellRendererParams } from 'ag-grid-community'
import type { ColDef, Row, Screen } from './types'
import { Icon } from './Icon'
import ChartPanel from './ChartPanel'
import NewRecordModal from './NewRecordModal'

const fmtNum = (v: unknown) => (typeof v === 'number' ? v.toLocaleString('ko-KR') : (v as string) ?? '')

export const statusTone = (v: string) => {
  if (/(불합격|반려|실주|지연|미달|미수금|중단|재고없음|취소|단종|미발행|미제출)/.test(v)) return 'red'
  if (/(완료|승인|합격|정상|확정|사용|수주확정)/.test(v) && !/조건부/.test(v)) return 'green'
  if (/(진행|검토|생산중|피킹|부분|조건부|제출|원인분석|조치중|출하대기|지시|개발중|등록)/.test(v)) return 'blue'
  return 'gray'
}
const StatusCell = (p: ICellRendererParams) => (p.value == null || p.node.rowPinned ? <span>{p.value}</span> : <span className={`badge ${statusTone(String(p.value))}`}>{p.value}</span>)
const PercentCell = (p: ICellRendererParams) => {
  if (p.node.rowPinned || p.value == null) return null
  const v = Number(p.value)
  return <div className="pct"><div className="pct-bar"><i style={{ width: `${v}%` }} /></div><span>{v}%</span></div>
}

const gridTheme = themeQuartz.withParams({
  fontFamily: 'inherit', fontSize: 13, headerFontSize: 12.5, headerFontWeight: 600,
  headerBackgroundColor: '#f3f5f9', headerTextColor: '#3b4556', rowHeight: 34, headerHeight: 36,
  borderColor: '#e2e6ee', accentColor: '#2563c9', oddRowBackgroundColor: '#fbfcfe', wrapperBorderRadius: 0,
  rowHoverColor: '#eef4ff', selectedRowBackgroundColor: '#e3edff', cellHorizontalPadding: 10, spacing: 6,
})

const LOCALE = { noRowsToShow: '조회된 데이터가 없습니다.', loadingOoo: '불러오는 중...', page: '페이지', of: '/', to: '~', firstPage: '처음', lastPage: '마지막', nextPage: '다음', previousPage: '이전', pageSizeSelectorLabel: '페이지당 행:' }

type Filters = Record<string, string>

const applyFilters = (rows: Row[], screen: Screen, f: Filters) =>
  rows.filter((r) =>
    screen.search.every((s) => {
      if (s.type === 'daterange') {
        const from = f[`${s.field}__from`]; const to = f[`${s.field}__to`]; const v = String(r[s.field] ?? '')
        return (!from || v >= from) && (!to || v <= to)
      }
      const q = f[s.field]
      if (!q) return true
      return s.type === 'select' ? String(r[s.field]) === q : String(r[s.field] ?? '').toLowerCase().includes(q.toLowerCase())
    }),
  )

export default function ScreenView({ moduleTitle, screen }: { moduleTitle: string; screen: Screen }) {
  const [rows, setRows] = useState<Row[]>(screen.rows)
  const [draft, setDraft] = useState<Filters>({})
  const [filters, setFilters] = useState<Filters>({})
  const [tab, setTab] = useState<'data' | 'chart'>('data')
  const [selected, setSelected] = useState<Row[]>([])
  const [showNew, setShowNew] = useState(false)
  const [toast, setToast] = useState('')
  const gridRef = useRef<AgGridReact<Row>>(null)

  const data = useMemo(() => applyFilters(rows, screen, filters), [rows, screen, filters])

  const colDefs = useMemo<AgColDef<Row>[]>(() => screen.cols.map((c: ColDef) => {
    const base: AgColDef<Row> = { field: c.field, headerName: c.header, width: c.width ?? (c.type === 'date' ? 110 : c.type === 'money' ? 130 : c.type === 'number' ? 100 : 120), pinned: c.pinned ? 'left' : undefined, sortable: true, resizable: true }
    if (c.type === 'number' || c.type === 'money') Object.assign(base, { type: 'rightAligned', valueFormatter: (p: { value: unknown }) => fmtNum(p.value) })
    if (c.type === 'status') Object.assign(base, { cellRenderer: StatusCell, cellClass: 'center', headerClass: 'center-h' })
    if (c.type === 'percent') Object.assign(base, { cellRenderer: PercentCell, width: 130 })
    if (c.type === 'date') Object.assign(base, { cellClass: 'center', headerClass: 'center-h' })
    return base
  }), [screen])

  const pinnedBottom = useMemo(() => {
    const sumCols = screen.cols.filter((c) => c.sum)
    if (!sumCols.length) return undefined
    const r: Row = { [screen.cols[0].field]: `합계 (${data.length.toLocaleString()}건)` }
    sumCols.forEach((c) => { r[c.field] = data.reduce((a, x) => a + (Number(x[c.field]) || 0), 0) })
    return [r]
  }, [data, screen])

  const flash = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2200) }
  const search = () => setFilters({ ...draft })
  const reset = () => { setDraft({}); setFilters({}) }
  const remove = () => {
    if (!selected.length) return flash('삭제할 행을 선택하세요.')
    const set = new Set(selected)
    setRows((rs) => rs.filter((r) => !set.has(r)))
    flash(`${selected.length}건을 삭제했습니다.`)
    setSelected([])
  }
  const exportCsv = () => gridRef.current?.api.exportDataAsCsv({ fileName: `${screen.title}.csv` })
  const addRow = (r: Row) => { setRows((rs) => [r, ...rs]); setShowNew(false); flash('신규 데이터가 등록되었습니다.') }

  return (
    <div className="screen">
      <div className="screen-head">
        <div>
          <div className="crumb">{moduleTitle} <Icon name="chev" size={12} /> <b>{screen.title}</b></div>
          <h1>{screen.title}<InfoTip text={screen.desc} /><button className="fav" title="즐겨찾기"><Icon name="star" size={15} /></button></h1>
          <p className="desc help-only">{screen.desc}</p>
        </div>
        <div className="actions">
          <button className="btn primary" onClick={() => setShowNew(true)}><Icon name="plus" />신규</button>
          <button className="btn" onClick={remove}><Icon name="trash" />삭제</button>
          <button className="btn" onClick={exportCsv}><Icon name="download" />엑셀</button>
          <button className="btn" onClick={() => window.print()}><Icon name="print" />인쇄</button>
        </div>
      </div>

      <form className="search-panel" onSubmit={(e) => { e.preventDefault(); search() }}>
        <div className="search-fields">
          {screen.search.map((s) => (
            <label key={s.field} className={`sf ${s.type === 'daterange' ? 'wide' : ''}`}>
              <span>{s.label}</span>
              {s.type === 'daterange' ? (
                <div className="range">
                  <input type="date" value={draft[`${s.field}__from`] ?? ''} onChange={(e) => setDraft({ ...draft, [`${s.field}__from`]: e.target.value })} />
                  <em>~</em>
                  <input type="date" value={draft[`${s.field}__to`] ?? ''} onChange={(e) => setDraft({ ...draft, [`${s.field}__to`]: e.target.value })} />
                </div>
              ) : s.type === 'select' ? (
                <select value={draft[s.field] ?? ''} onChange={(e) => setDraft({ ...draft, [s.field]: e.target.value })}>
                  <option value="">전체</option>
                  {s.options!.map((o) => <option key={o}>{o}</option>)}
                </select>
              ) : (
                <input placeholder={`${s.label} 입력`} value={draft[s.field] ?? ''} onChange={(e) => setDraft({ ...draft, [s.field]: e.target.value })} />
              )}
            </label>
          ))}
        </div>
        <div className="search-btns">
          <button type="submit" className="btn search"><Icon name="search" />검색</button>
          <button type="button" className="btn" onClick={reset}><Icon name="reset" />초기화</button>
        </div>
      </form>

      <div className="content-card">
        <div className="view-tabs">
          <button className={tab === 'data' ? 'on' : ''} onClick={() => setTab('data')}><Icon name="table" />데이터</button>
          <button className={tab === 'chart' ? 'on' : ''} onClick={() => setTab('chart')}><Icon name="pie" />차트</button>
          <div className="count">총 <b>{data.length.toLocaleString()}</b>건{selected.length > 0 && <> · 선택 <b>{selected.length}</b>건</>}</div>
        </div>
        <div className="view-body">
          <div className="grid-wrap" style={{ display: tab === 'data' ? 'block' : 'none' }}>
            <AgGridReact<Row>
              ref={gridRef}
              theme={gridTheme}
              rowData={data}
              columnDefs={colDefs}
              pinnedBottomRowData={pinnedBottom}
              rowSelection={{ mode: 'multiRow', checkboxes: true, headerCheckbox: true }}
              selectionColumnDef={{ pinned: 'left', width: 44 }}
              onSelectionChanged={(e) => setSelected(e.api.getSelectedRows())}
              pagination
              paginationPageSize={50}
              paginationPageSizeSelector={[20, 50, 100]}
              localeText={LOCALE}
              getRowClass={(p) => (p.node.rowPinned ? 'sum-row' : '')}
            />
          </div>
          {tab === 'chart' && <ChartPanel screen={screen} rows={data} />}
        </div>
      </div>

      {showNew && <NewRecordModal screen={screen} count={rows.length} onClose={() => setShowNew(false)} onSave={addRow} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
