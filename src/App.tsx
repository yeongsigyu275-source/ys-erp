import { useMemo, useState } from 'react'
import { MODULES } from './data'
import type { Screen } from './types'
import { Icon } from './Icon'
import ScreenView from './ScreenView'

interface OpenTab { moduleId: string; screenId: string }

const findScreen = (t: OpenTab) => {
  const m = MODULES.find((x) => x.id === t.moduleId)!
  return { module: m, screen: m.screens.find((s) => s.id === t.screenId) as Screen }
}

export default function App() {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ sales: true })
  const [collapsed, setCollapsed] = useState(false)
  const [tabs, setTabs] = useState<OpenTab[]>([{ moduleId: 'sales', screenId: 'quote' }])
  const [active, setActive] = useState(0)
  const [menuQuery, setMenuQuery] = useState('')

  const open = (moduleId: string, screenId: string) => {
    const idx = tabs.findIndex((t) => t.moduleId === moduleId && t.screenId === screenId)
    if (idx >= 0) return setActive(idx)
    const next = [...tabs, { moduleId, screenId }].slice(-10)
    setTabs(next)
    setActive(next.length - 1)
  }
  const close = (i: number) => {
    if (tabs.length === 1) return
    const next = tabs.filter((_, k) => k !== i)
    setTabs(next)
    setActive((a) => (a > i ? a - 1 : a === i ? Math.max(0, i - 1) : a))
  }

  const cur = tabs[active]
  const filteredModules = useMemo(() => {
    const q = menuQuery.trim()
    if (!q) return MODULES
    return MODULES.map((m) => ({ ...m, screens: m.screens.filter((s) => s.title.includes(q) || m.title.includes(q)) })).filter((m) => m.screens.length)
  }, [menuQuery])

  return (
    <div className="app">
      <header className="topbar">
        <button className="icon-btn light" onClick={() => setCollapsed((v) => !v)} title="메뉴 접기/펼치기"><Icon name="menu" /></button>
        <div className="brand"><span className="brand-mark">YS</span><span>ys-<b>erp</b></span></div>
        <nav className="topnav">
          {MODULES.map((m) => (
            <button key={m.id} className={cur.moduleId === m.id ? 'on' : ''} onClick={() => { setExpanded((e) => ({ ...e, [m.id]: true })); open(m.id, m.screens[0].id) }}>{m.title}</button>
          ))}
        </nav>
        <div className="topbar-right">
          <span className="company">본사</span>
          <button className="icon-btn light" title="알림"><Icon name="bell" /><i className="dot" /></button>
          <div className="avatar">류</div>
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
              return (
                <div key={m.id} className={`menu-group ${cur.moduleId === m.id ? 'current' : ''}`}>
                  <button className="menu-l1" onClick={() => setExpanded((e) => ({ ...e, [m.id]: !e[m.id] }))} title={m.title}>
                    <Icon name={m.icon} />
                    <span className="lbl">{m.title}</span>
                    <span className={`chev ${isOpen ? 'open' : ''}`}><Icon name="chev" /></span>
                  </button>
                  {isOpen && (
                    <div className="menu-l2">
                      {m.screens.map((s) => (
                        <button key={s.id} className={cur.moduleId === m.id && cur.screenId === s.id ? 'on' : ''} onClick={() => open(m.id, s.id)}>{s.title}</button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <div className="sidebar-foot">v0.1 프로토타입 · 목업 데이터</div>
        </aside>

        <main className="main">
          <div className="mdi-tabs">
            {tabs.map((t, i) => {
              const { screen } = findScreen(t)
              return (
                <div key={`${t.moduleId}-${t.screenId}`} className={`mdi-tab ${i === active ? 'on' : ''}`} onClick={() => setActive(i)}>
                  <span>{screen.title}</span>
                  {tabs.length > 1 && <button onClick={(e) => { e.stopPropagation(); close(i) }} aria-label="닫기"><Icon name="x" /></button>}
                </div>
              )
            })}
          </div>
          {tabs.map((t, i) => {
            const { module, screen } = findScreen(t)
            return (
              <div key={`${t.moduleId}-${t.screenId}`} className="screen-host" style={{ display: i === active ? 'flex' : 'none' }}>
                <ScreenView moduleTitle={module.title} screen={screen} />
              </div>
            )
          })}
        </main>
      </div>
    </div>
  )
}
