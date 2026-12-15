import { useEffect, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'

/**
 * 그리드 페이지 나누기: 표 아래에 페이지 번호(처음/이전/번호/다음/끝)와 페이지당 표시 건수를 둡니다.
 * - 데모는 화면에 그려진 행을 나눠 보여주고, 백엔드 연결 후에는 같은 값(page, size)으로 서버에서 잘라 받습니다
 * - 페이지당 건수는 화면별로 기억합니다
 */
const SIZES = [10, 20, 50, 100]
const load = (k: string) => { try { return Number(localStorage.getItem(`page:${k}`)) || 20 } catch { return 20 } }

export function Pager({ name, anchor }: { name: string; anchor: RefObject<HTMLDivElement | null> }) {
  const [host, setHost] = useState<HTMLElement | null>(null)
  const [size, setSize] = useState(() => load(name))
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)

  // 표를 감싼 카드 끝에 페이지 영역을 붙임
  useEffect(() => {
    const card = anchor.current?.nextElementSibling as HTMLElement | null
    if (!card) return
    const el = document.createElement('div')
    el.className = 'pager'
    card.after(el)
    setHost(el)
    return () => el.remove()
  }, [anchor])

  useEffect(() => {
    const card = anchor.current?.nextElementSibling as HTMLElement | null
    const table = card?.querySelector('table')
    const body = table?.tBodies[0]
    if (!table || !body) return
    const run = () => {
      ob.disconnect()
      const rows = [...body.rows].filter((r) => !(r.cells.length === 1 && r.cells[0].colSpan > 1))
      const pages = Math.max(1, Math.ceil(rows.length / size))
      const p = Math.min(page, pages)
      const from = (p - 1) * size
      rows.forEach((r, i) => { r.style.display = i >= from && i < from + size ? '' : 'none' })
      body.style.counterReset = `rowno ${from}`
      setTotal(rows.length)
      if (p !== page) setPage(p)
      ob.observe(body, { childList: true })
    }
    const ob = new MutationObserver(run)
    run()
    return () => ob.disconnect()
  }, [anchor, page, size])

  if (!host) return null
  const pages = Math.max(1, Math.ceil(total / size))
  const start = Math.max(1, Math.min(page - 4, pages - 9))
  const nums = Array.from({ length: Math.min(10, pages) }, (_, i) => start + i)
  const from = total ? (page - 1) * size + 1 : 0
  return createPortal(
    <>
      <span className="pg-info">{from}-{Math.min(page * size, total)} / 총 {total}건</span>
      <div className="pg-nav">
        <button disabled={page <= 1} onClick={() => setPage(1)} title="처음">«</button>
        <button disabled={page <= 1} onClick={() => setPage(page - 1)} title="이전">‹</button>
        {nums.map((n) => <button key={n} className={n === page ? 'on' : ''} onClick={() => setPage(n)}>{n}</button>)}
        <button disabled={page >= pages} onClick={() => setPage(page + 1)} title="다음">›</button>
        <button disabled={page >= pages} onClick={() => setPage(pages)} title="끝">»</button>
      </div>
      <label className="pg-size">페이지당
        <select value={size} onChange={(e) => { const v = Number(e.target.value); setSize(v); setPage(1); try { localStorage.setItem(`page:${name}`, String(v)) } catch { /* 무시 */ } }}>
          {SIZES.map((s) => <option key={s} value={s}>{s}건</option>)}
        </select>
      </label>
    </>, host)
}
