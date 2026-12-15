import { useCallback, useMemo, useState } from 'react'
import { CUSTOM, MODULES, findScreen } from './menu'
import { Icon } from './Icon'
import ScreenView from './ScreenView'
import { PlmProvider, usePlm } from './plm/store'
import DrawingViewerModal from './plm/DrawingViewer'
import { OpsProvider } from './ops/store'
import { AttachProvider } from './attach/store'
import './ops/ops.css'
import './theme-a.css'

function Bell() {
  const { s, go } = usePlm()
  const n = s.approvals.filter((a) => a.status === '진행중').length
  return <button className="icon-btn light" title={`결재 대기 ${n}건`} onClick={() => go('approval')}><Icon name="bell" />{n > 0 && <i className="dot-n">{n}</i>}</button>
}

export default function App() {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ home: true, sales: true, project: true })
  const [collapsed, setCollapsed] = useState(false)
  const [tabs, setTabs] = useState<string[]>(['home'])
  const [active, setActive] = useState(0)
  const [menuQuery, setMenuQuery] = useState('')

  const open = useCallback((screenId: string) => {
    if (!findScreen(screenId)) return
    setTabs((ts) => {
      const idx = ts.indexOf(screenId)
      if (idx >= 0) { setActive(idx); return ts }
      const next = [...ts, screenId].slice(-10)
      setActive(next.length - 1)
      return next
    })
    const m = findScreen(screenId)!.module
    setExpanded((e) => ({ ...e, [m.id]: true }))
  }, [])
  const close = (i: number) => {
    if (tabs.length === 1) return
    setTabs(tabs.filter((_, k) => k !== i))
    setActive((a) => (a > i ? a - 1 : a === i ? Math.max(0, i - 1) : a))
  }

  const cur = findScreen(tabs[active])!
  const filteredModules = useMemo(() => {
    const q = menuQuery.trim()
    if (!q) return MODULES
    return MODULES.map((m) => ({ ...m, screens: m.screens.filter((s) => s.title.includes(q) || m.title.includes(q)) })).filter((m) => m.screens.length)
  }, [menuQuery])

  return (
    <PlmProvider open={open}>
      <OpsProvider>
      <AttachProvider>
      <div className="app">
        <header className="topbar">
          <button className="icon-btn light" onClick={() => setCollapsed((v) => !v)} title="메뉴 접기/펼치기"><Icon name="menu" /></button>
          <div className="brand"><span className="brand-mark">YS</span><span>ys-<b>erp</b></span></div>
          <nav className="topnav">
            {MODULES.map((m) => (
              <button key={m.id} className={cur.module.id === m.id ? 'on' : ''} onClick={() => open(m.screens[0].id)}>{m.title}</button>
            ))}
          </nav>
          <div className="topbar-right">
            <span className="company">(주)와이에스엔지니어링 · 설비사업부</span>
            <Bell />
            <span className="user-name"><b>류영식</b> 님</span>
            <button className="logout" onClick={() => window.location.reload()} title="데모 데이터를 처음 상태로 되돌립니다">로그아웃</button>
          </div>
        </header>

        <div className="body">
          <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
            <div className="menu-search">
              <Icon name="search" />
              <input placeholder="메뉴 검색" value={menuQuery} onChange={(e) => setMenuQuery(e.target.value)} />
            </div>
            <div className="menu">
              {filteredModules.map((m) => {
                const isOpen = !!menuQuery || expanded[m.id]
                let lastGroup: string | undefined
                return (
                  <div key={m.id} className={`menu-group ${cur.module.id === m.id ? 'current' : ''}`}>
                    <button className="menu-l1" onClick={() => setExpanded((e) => ({ ...e, [m.id]: !e[m.id] }))} title={m.title}>
                      <Icon name={m.icon} />
                      <span className="lbl">{m.title}</span>
                      <span className={`chev ${isOpen ? 'open' : ''}`}><Icon name="chev" /></span>
                    </button>
                    {isOpen && (
                      <div className="menu-l2">
                        {m.screens.map((s) => {
                          const head = s.group && s.group !== lastGroup ? s.group : null
                          lastGroup = s.group
                          return (
                            <div key={s.id}>
                              {head && <div className="menu-sub">{head}</div>}
                              <button className={tabs[active] === s.id ? 'on' : ''} onClick={() => open(s.id)}><span className="mi">{s.title}</span>{s.star && <i className="star">★</i>}</button>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
              {!menuQuery && (
                <div className="menu-group menu-fav">
                  <div className="menu-l1"><Icon name="star" /><span className="lbl">즐겨찾기</span></div>
                  <div className="menu-l2">{MODULES.flatMap((m) => m.screens.filter((s) => s.star)).slice(0, 8).map((s) => <button key={s.id} className={tabs[active] === s.id ? 'on' : ''} onClick={() => open(s.id)}><span className="mi">{s.title}</span></button>)}</div>
                </div>
              )}
            </div>
            <div className="sidebar-foot">v0.6 동작 데모 (A안) · 브라우저 메모리 저장</div>
          </aside>

          <main className="main">
            <div className="mdi-tabs">
              {tabs.map((id, i) => (
                <div key={id} className={`mdi-tab ${i === active ? 'on' : ''}`} onClick={() => setActive(i)}>
                  <span>{findScreen(id)!.screen.title}</span>
                  {tabs.length > 1 && <button onClick={(e) => { e.stopPropagation(); close(i) }} aria-label="닫기"><Icon name="x" /></button>}
                </div>
              ))}
            </div>
            {tabs.map((id, i) => {
              const { module, screen } = findScreen(id)!
              const C = screen.custom ? CUSTOM[id] : null
              return (
                <div key={id} className="screen-host" style={{ display: i === active ? 'flex' : 'none' }}>
                  {C ? <C /> : <ScreenView moduleTitle={module.title} screen={screen} />}
                </div>
              )
            })}
          </main>
        </div>
        <DrawingViewerModal />
      </div>
      </AttachProvider>
      </OpsProvider>
    </PlmProvider>
  )
}
