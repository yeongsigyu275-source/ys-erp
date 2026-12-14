import type { ReactNode } from 'react'
import { themeQuartz } from 'ag-grid-community'
import { Icon } from '../Icon'
import { latestDrawings, usePlm } from './store'

export const gridTheme = themeQuartz.withParams({
  fontFamily: 'inherit', fontSize: 13, headerFontSize: 12.5, headerFontWeight: 600,
  headerBackgroundColor: '#f3f5f9', headerTextColor: '#3b4556', rowHeight: 34, headerHeight: 36,
  borderColor: '#e2e6ee', accentColor: '#2563c9', oddRowBackgroundColor: '#fbfcfe', wrapperBorderRadius: 0,
  rowHoverColor: '#eef4ff', selectedRowBackgroundColor: '#e3edff', cellHorizontalPadding: 10, spacing: 6,
})
export const LOCALE = { noRowsToShow: '조회된 데이터가 없습니다.', page: '페이지', of: '/', to: '~', firstPage: '처음', lastPage: '마지막', nextPage: '다음', previousPage: '이전', pageSizeSelectorLabel: '페이지당 행:' }

export const tone = (v: string) => {
  if (/(부분합격|조건부)/.test(v)) return 'amber'
  if (/(반려|취소|품번 없음|미정|오류|미확인|폐기|삭제|부족|불합격|실주|지연|초과)/.test(v)) return 'red'
  if (/(배포|승인|확정|확인|성공|완료|추가|합격|종결|정상)/.test(v)) return 'green'
  if (/(결재중|검토중|진행중|개정중|대기|변경|수정|ECO전환|이미 있음|개정|조치중|제출|자재불출|배정|FAT|출하$)/.test(v)) return 'amber'
  if (/(작성중|작업중|접수|기안|등록|발행|설계중|제작중|설치중|처리중|예정|수주)/.test(v)) return 'blue'
  return 'gray'
}
export const Badge = ({ v, t }: { v: string; t?: string }) => <span className={`badge ${t ?? tone(v)}`}>{v}</span>

export function PageHead({ crumb, title, desc, children }: { crumb: string; title: string; desc: string; children?: ReactNode }) {
  return (
    <div className="screen-head">
      <div>
        <div className="crumb">{crumb} <Icon name="chev" size={12} /> <b>{title}</b></div>
        <h1>{title}</h1>
        <p className="desc">{desc}</p>
      </div>
      {children && <div className="actions">{children}</div>}
    </div>
  )
}

/** 품번 옆 도면 아이콘 (DWG / PDF / 3D) — 클릭하면 뷰어 */
export function DrawIcons({ partNo }: { partNo: string }) {
  const { s, openViewer } = usePlm()
  const { files } = latestDrawings(s.drawings, partNo)
  if (!files.length) return <span className="dicon none" title="도면 없음">–</span>
  return (
    <span className="dicons" onClick={(e) => { e.stopPropagation(); openViewer(partNo) }}>
      {files.some((f) => f.kind === 'DWG') && <span className="dicon dwg" title="DWG 웹뷰">DWG</span>}
      {files.some((f) => f.kind === 'PDF') && <span className="dicon pdf" title="PDF 보기">PDF</span>}
      {files.some((f) => f.kind === 'STEP') && <span className="dicon stp" title="3D STEP">3D</span>}
    </span>
  )
}

export function Modal({ title, onClose, children, foot, wide }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="닫기"><Icon name="x" /></button>
        </div>
        <div className="modal-content">{children}</div>
        {foot && <div className="modal-actions">{foot}</div>}
      </div>
    </div>
  )
}

export const Field = ({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) => (
  <label className={`sf ${wide ? 'wide' : ''}`}><span>{label}</span>{children}</label>
)
