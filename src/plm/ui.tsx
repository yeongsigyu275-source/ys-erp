import { useState, useSyncExternalStore, type ReactNode } from 'react'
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

export type Mode = '조회' | '등록' | '처리' | '수정'
/** 화면 성격: 조회(목록·검색, 등록은 버튼 → 등록 창) / 등록(새 문서를 만드는 화면) / 처리(문서를 골라 판정·수량 입력) */
const SCREEN_MODE: Record<string, Mode> = {
  'BOM 등록': '등록', '도면 등록': '등록', '발주 생성': '등록',
  'BOM 배포': '처리', 'ECO 변경 지시': '처리', 'ECN 변경 통보': '처리', '구매 BOM': '처리', '결재함': '처리',
  '입고 처리': '처리', '자재 불출': '처리', '수입검사': '처리', 'FAT 출하 전 검사': '처리', '설치·시운전': '처리',
}
const MODE_HINT: Record<Mode, string> = {
  조회: '조회 화면 · 위 조건은 검색용이며, 새로 만들 때는 오른쪽 버튼으로 등록 창을 엽니다',
  등록: '등록 화면 · 새 문서를 작성해 저장합니다',
  처리: '처리 화면 · 목록에서 문서를 골라 판정·수량을 입력하고 처리합니다',
  수정: '수정',
}
export const ModeTag = ({ mode }: { mode: Mode }) => <span className={`mode-tag m-${mode}`}>{mode}</span>

export function PageHead({ crumb, title, desc, children, mode }: { crumb: string; title: string; desc: string; children?: ReactNode; mode?: Mode }) {
  const m = mode ?? SCREEN_MODE[title] ?? '조회'
  return (
    <div className={`screen-head sh-${m}`}>
      <div>
        <div className="crumb">{crumb} <Icon name="chev" size={12} /> <b>{title}</b></div>
        <h1><ModeTag mode={m} />{title}<InfoTip text={desc} sub={MODE_HINT[m]} /></h1>
        <p className="desc help-only">{desc}</p>
        <p className="mode-hint help-only">{MODE_HINT[m]}</p>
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

const modalMode = (title: string): Mode => (/수정/.test(title) ? '수정' : /(등록|추가|작성|생성|접수|신규|지시)/.test(title) && !/완료/.test(title) ? '등록' : '처리')

export function Modal({ title, onClose, children, foot, wide, mode }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean; mode?: Mode }) {
  const m = mode ?? modalMode(title)
  return (
    <div className="modal-back" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''} md-${m}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2><ModeTag mode={m} />{title}</h2>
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

/* ---------- 화면 도움말 모드 ----------
 * 기본은 꺼짐: 화면 설명은 제목 옆 ⓘ 말풍선으로만 보이고, 안내 배너는 한 줄로 줄어듭니다.
 * 켜면 예전처럼 설명 문장과 안내가 모두 펼쳐집니다 (신규 사용자·교육용). 설정은 브라우저에 기억합니다. */
const helpSubs = new Set<() => void>()
let helpOn = (() => { try { return localStorage.getItem('help-mode') === '1' } catch { return false } })()
if (typeof document !== 'undefined') document.body.classList.toggle('help-on', helpOn)
export function setHelp(v: boolean) {
  helpOn = v
  try { localStorage.setItem('help-mode', v ? '1' : '0') } catch { /* 무시 */ }
  document.body.classList.toggle('help-on', v)
  helpSubs.forEach((f) => f())
}
export const useHelp = () => useSyncExternalStore((f) => { helpSubs.add(f); return () => { helpSubs.delete(f) } }, () => helpOn)

/** 제목 옆 ⓘ: 마우스를 올리거나 누르면 화면 설명이 말풍선으로 뜸 */
export function InfoTip({ text, sub }: { text: string; sub?: string }) {
  const [pin, setPin] = useState(false)
  if (!text) return null
  return (
    <span className={`info-tip ${pin ? 'pin' : ''}`} onMouseLeave={() => setPin(false)}>
      <button type="button" className="it-btn" onClick={() => setPin(!pin)} aria-label="화면 설명">i</button>
      <span className="it-pop" role="tooltip"><span className="it-text">{text}</span>{sub && <span className="it-sub">{sub}</span>}</span>
    </span>
  )
}

/** 안내 배너: 한 줄로 줄이고(전체 문장은 마우스를 올리면 보임) ×로 닫으면 다시 안 보임. 도움말 모드에서는 항상 펼침 */
export function GuideBanner({ id, children, className = '' }: { id: string; children: ReactNode; className?: string }) {
  const help = useHelp()
  const key = `banner-closed:${id}`
  const [closed, setClosed] = useState(() => { try { return localStorage.getItem(key) === '1' } catch { return false } })
  if (closed && !help) return null
  const close = () => { setClosed(true); try { localStorage.setItem(key, '1') } catch { /* 무시 */ } }
  return (
    <div className={`banner info guide ${className}`}>
      <span className="gb-text" title={typeof children === 'string' ? children : undefined}>{children}</span>
      {!help && <button className="gb-close" onClick={close} title="닫기 (도움말 모드에서 다시 볼 수 있음)">×</button>}
    </div>
  )
}
