import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../Icon'
import { usePlm } from '../plm/store'
import { ACCEPT, CATEGORIES, ENTITY_LABEL, KIND_LABEL, fileKind, fmtSize, type AttachEntity, type Attachment } from './model'
import { useAttach } from './store'
import './attach.css'

const isImgUrl = (a: Attachment) => !!a.url && (fileKind(a.fileName, a.mime) === 'image' || a.url.startsWith('data:image'))

/** 파일 형식 아이콘 (IMG / PDF / XLS / DOC / PPT / MP4 …) */
export function FileBadge({ a }: { a: Pick<Attachment, 'fileName' | 'mime'> }) {
  const k = fileKind(a.fileName, a.mime)
  return <span className={`fbadge fk-${k}`}>{KIND_LABEL[k]}</span>
}

/** 작은 썸네일: 사진은 이미지, 문서는 형식 아이콘 */
function Thumb({ a, onClick }: { a: Attachment; onClick?: () => void }) {
  const k = fileKind(a.fileName, a.mime)
  return (
    <span className={`athumb fk-${k}`} onClick={onClick} title="미리보기">
      {isImgUrl(a) ? <img src={a.url} alt="" /> : <b>{KIND_LABEL[k]}</b>}
      {k === 'video' && <i className="play">▶</i>}
    </span>
  )
}

/**
 * 첨부 영역: 끌어다 놓기 + 구분 선택 + 파일 목록(썸네일·형식 아이콘·미리보기·삭제)
 * entity/refId 가 바뀌면 다른 문서의 첨부를 보여 줌
 */
export function AttachPanel({ entity, refId, readOnly, title = '첨부파일', hint }: { entity: AttachEntity; refId: string; readOnly?: boolean; title?: string; hint?: string }) {
  const { list, add, remove } = useAttach()
  const { toast } = usePlm()
  const cats = CATEGORIES[entity]
  const [cat, setCat] = useState(cats[0])
  const [over, setOver] = useState(false)
  const [view, setView] = useState<number | null>(null)
  const [cf, setCf] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const files = list(entity, refId)
  const shown = files.filter((a) => !cf || a.category === cf)
  const upload = async (fl: File[]) => {
    if (!fl.length) return
    const r = await add(entity, refId, fl, cat)
    toast(`${cat} ${r.ok}개를 첨부했습니다.${r.skipped.length ? ` 제외: ${r.skipped.join(', ')}` : ''}`)
  }
  return (
    <div className="attach">
      <div className="attach-head">
        <b><Icon name="clip" size={14} />{title}</b><em>{files.length}</em>
        <div className="attach-cats">
          <button className={!cf ? 'on' : ''} onClick={() => setCf('')}>전체</button>
          {cats.map((c) => { const n = files.filter((a) => a.category === c).length; return <button key={c} className={cf === c ? 'on' : ''} onClick={() => setCf(c)}>{c}{n > 0 && <i>{n}</i>}</button> })}
        </div>
      </div>
      {!readOnly && (
        <div className={`attach-drop ${over ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); void upload([...e.dataTransfer.files]) }}>
          <span className="lbl">구분</span>
          <select value={cat} onChange={(e) => setCat(e.target.value)}>{cats.map((c) => <option key={c}>{c}</option>)}</select>
          <button className="btn sm" onClick={() => input.current?.click()}><Icon name="upload" size={14} />파일 선택</button>
          <span className="muted">또는 여기로 끌어다 놓기 · 사진·PDF·엑셀·워드·PPT·영상, 파일당 50MB까지</span>
          <input ref={input} type="file" multiple hidden accept={ACCEPT} onChange={(e) => { void upload([...(e.target.files ?? [])]); e.target.value = '' }} />
        </div>
      )}
      {shown.length > 0 ? (
        <table className="tbl nono attach-tbl">
          <thead><tr><th className="c" style={{ width: 34 }}>No</th><th className="c" style={{ width: 58 }}>미리보기</th><th>구분</th><th>파일명</th><th className="r">크기</th><th>등록일</th><th>등록자</th><th className="c" style={{ width: 76 }}>보기/삭제</th></tr></thead>
          <tbody>{shown.map((a, i) => (
            <tr key={a.id}>
              <td className="c">{i + 1}</td>
              <td className="c"><Thumb a={a} onClick={() => setView(i)} /></td>
              <td>{a.category}</td>
              <td><span className="link" onClick={() => setView(i)}><FileBadge a={a} /> {a.fileName}</span></td>
              <td className="r">{fmtSize(a.size)}</td><td>{a.uploadedAt}</td><td>{a.uploadedBy}</td>
              <td className="c nowrap">
                <button className="icon-btn sm" title="미리보기" onClick={() => setView(i)}><Icon name="search" size={14} /></button>
                {!readOnly && <button className="icon-btn sm" title="삭제" onClick={() => { remove(a.id); toast(`${a.fileName}을(를) 삭제했습니다.`) }}><Icon name="x" size={14} /></button>}
              </td>
            </tr>))}</tbody>
        </table>
      ) : <div className="attach-empty">{hint ?? `첨부된 ${cf || '파일'}이(가) 없습니다.`}</div>}
      {view !== null && shown[view] && <PreviewModal files={shown} index={view} onIndex={setView} onClose={() => setView(null)} />}
    </div>
  )
}

/** 그리드 한 칸: 클립 아이콘 + 첨부 수. 누르면 파일상세 창 */
export function AttachCell({ entity, refId, label }: { entity: AttachEntity; refId: string; label?: string }) {
  const { list } = useAttach()
  const [open, setOpen] = useState(false)
  const files = list(entity, refId)
  const hasImg = files.find(isImgUrl)
  return (
    <td className="c attach-cell" onClick={(e) => e.stopPropagation()}>
      <button className={`aclip ${files.length ? 'has' : ''}`} title={files.length ? `첨부 ${files.length}개` : '첨부 추가'} onClick={() => setOpen(true)}>
        {hasImg ? <img src={hasImg.url} alt="" /> : <Icon name="clip" size={14} />}{files.length > 0 ? files.length : '+'}
      </button>
      {open && createPortal(
        <div className="modal-back attach-modal" onClick={() => setOpen(false)}>
          <div className="modal wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head"><h2>파일상세 · {ENTITY_LABEL[entity]} {label ?? refId}</h2><button className="icon-btn" onClick={() => setOpen(false)} aria-label="닫기"><Icon name="x" /></button></div>
            <div className="modal-content"><AttachPanel entity={entity} refId={refId} /></div>
            <div className="modal-actions"><button className="btn" onClick={() => setOpen(false)}>닫기</button></div>
          </div>
        </div>, document.body,
      )}
    </td>
  )
}

/** 목록 카드용 작은 첨부 수 표시 */
export function AttachCount({ entity, refId }: { entity: AttachEntity; refId: string }) {
  const n = useAttach().list(entity, refId).length
  return n ? <span className="acount" title={`첨부 ${n}개`}><Icon name="clip" size={12} />{n}</span> : null
}

/** 미리보기: 사진·PDF·영상은 그대로, 샘플 문서는 종이 모양으로, 그 외는 형식 아이콘과 다운로드 */
export function PreviewModal({ files, index, onIndex, onClose }: { files: Attachment[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const a = files[index]
  const k = fileKind(a.fileName, a.mime)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight' && index < files.length - 1) onIndex(index + 1); if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1) }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [index, files.length, onIndex, onClose])
  let body
  if (a.demo) {
    const d = a.demo
    body = (
      <div className="paper">
        <h3>{d.title}</h3>
        <table className="ptbl meta"><tbody>{d.meta.map(([k2, v]) => <tr key={k2}><th>{k2}</th><td>{v}</td></tr>)}</tbody></table>
        {d.head && <table className="ptbl"><thead><tr>{d.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{d.rows?.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={c === '불합격' ? 'bad' : ''}>{c}</td>)}</tr>)}</tbody></table>}
        {d.note && <p>{d.note}</p>}
        {d.sign && <div className="sign">{d.sign.map((s) => <div key={s}><span>{s}</span><i>(인)</i></div>)}</div>}
        <div className="wm">데모용 샘플 문서</div>
      </div>
    )
  } else if (a.url && isImgUrl(a)) {
    body = <div className="pv-img"><img src={a.url} alt={a.fileName} />{k === 'video' && <i className="play big">▶</i>}</div>
  } else if (a.url && k === 'pdf') {
    body = <iframe className="pv-frame" src={a.url} title={a.fileName} />
  } else if (a.url && k === 'video') {
    body = <video className="pv-video" src={a.url} controls />
  } else {
    body = <div className="pv-none"><span className={`fbadge big fk-${k}`}>{KIND_LABEL[k]}</span><div>{a.fileName}</div><div className="muted">{KIND_LABEL[k]} 파일은 브라우저 미리보기를 지원하지 않습니다. 다운로드해서 여세요.</div>{a.url && <a className="btn" href={a.url} download={a.fileName}><Icon name="download" />다운로드</a>}</div>
  }
  return createPortal(
    <div className="modal-back preview-back" onClick={onClose}>
      <div className="modal preview" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2><FileBadge a={a} /> {a.fileName}</h2>
          <span className="muted small">{a.category} · {fmtSize(a.size)} · {a.uploadedAt} {a.uploadedBy} · {index + 1}/{files.length}</span>
          <button className="icon-btn" onClick={onClose} aria-label="닫기"><Icon name="x" /></button>
        </div>
        <div className="pv-body">
          {index > 0 && <button className="pv-nav l" onClick={() => onIndex(index - 1)} aria-label="이전">‹</button>}
          {body}
          {index < files.length - 1 && <button className="pv-nav r" onClick={() => onIndex(index + 1)} aria-label="다음">›</button>}
        </div>
        <div className="pv-strip">{files.map((f, i) => <span key={f.id} className={i === index ? 'on' : ''}><Thumb a={f} onClick={() => onIndex(i)} /></span>)}</div>
        <div className="pv-path muted small">저장 위치: attachments/{a.storagePath}</div>
      </div>
    </div>, document.body,
  )
}
