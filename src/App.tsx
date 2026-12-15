import { setHelp, useHelp } from './plm/ui'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CUSTOM, MODULES, findScreen } from './menu'
import { Icon } from './Icon'
import ScreenView from './ScreenView'
import { CommandK } from './CommandK'
import { PlmProvider, usePlm } from './plm/store'
import DrawingViewerModal from './plm/DrawingViewer'
import { OpsProvider, useOps } from './ops/store'
import { AttachProvider } from './attach/store'
import './ops/ops.css'
import './theme-a.css'
import './theme-c.css'
import './combo.css'

function Bell() {
  const { s, go } = usePlm()
  const { o, readNotice } = useOps()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'n' | 'a'>('n')
  const aps = s.approvals.filter((a) => a.status === '진행중')
  const unread = o.notices.filter((n) => !n.read).length
  const n = unread + aps.length
  return (
    <div className="bell-wrap">
      <button className="icon-btn light" title={`알림 ${unread}건 · 결재 대기 ${aps.length}건`} onClick={() => setOpen(!open)}><Icon name="bell" />{n > 0 && <i className="dot-n">{n}</i>}</button>
      {open && <>
        <div className="bell-back" onClick={() => setOpen(false)} />
        <div className="bell-panel">
          <div className="bell-tabs">
            <button className={tab === 'n' ? 'on' : ''} onClick={() => setTab('n')}>알림 {unread > 0 && <em>{unread}</em>}</button>
            <button className={tab === 'a' ? 'on' : ''} onClick={() => setTab('a')}>결재 대기 {aps.length > 0 && <em>{aps.length}</em>}</button>
            {tab === 'n' && unread > 0 && <button className="all" onClick={() => readNotice()}>모두 읽음</button>}
          </div>
          <div className="bell-list">
            {tab === 'n' ? o.notices.map((x) => (
              <div key={x.id} className={`bell-item ${x.read ? '' : 'new'}`} onClick={() => { readNotice(x.id); setOpen(false); go(x.screen, x.param) }}>
                <div className="bi-top"><span className={`bk k-${x.kind}`}>{x.kind}</span><b>{x.title}</b><span className="at">{x.at}</span></div>
                <div className="bi-body">{x.body}</div>
                <div className="bi-to">받는 사람 <b>{x.to}</b> · 화면 알림 <span className="ch">메일·알림톡은 백엔드 연결 후</span></div>
              </div>
            )) : aps.map((a) => (
              <div key={a.no} className="bell-item" onClick={() => { setOpen(false); go('approval', a.no) }}>
                <div className="bi-top"><span className="bk k-결재">{a.kind}</span><b>{a.no}</b><span className="at">{a.date}</span></div>
                <div className="bi-body">{a.title}</div>
                <div className="bi-to">기안 {a.drafter} · 현재 {a.steps.find((x) => x.state === '대기')?.name ?? '-'}</div>
              </div>
            ))}
            {tab === 'n' && !o.notices.length && <div className="muted pad c">알림이 없습니다.</div>}
            {tab === 'a' && !aps.length && <div className="muted pad c">결재 대기 문서가 없습니다.</div>}
          </div>
          <div className="bell-foot">데모에서는 모든 사용자의 알림을 함께 보여 줍니다. 실제로는 로그인한 사람에게 온 알림만 보입니다.</div>
        </div>
      </>}
    </div>
  )
}

export default function App() {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ home: true, sales: true, project: true })
  const [collapsed, setCollapsed] = useState(false)
  const [tabs, setTabs] = useState<string[]>(['home'])
  const [active, setActive] = useState(0)
  const [menuQuery, setMenuQuery] = useState('')
  const [ui, setUi] = useState<'3' | 'A'>(() => { try { return localStorage.getItem('ui-style') === 'A' ? 'A' : '3' } catch { return '3' } })
  useEffect(() => { document.body.classList.toggle('t3', ui === '3'); try { localStorage.setItem('ui-style', ui) } catch { /* 무시 */ } }, [ui])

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

  const closeAll = () => { setTabs(['home']); setActive(0) }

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
            <button className="cmdk-btn" onClick={() => window.dispatchEvent(new Event('open-cmdk'))} title="메뉴·프로젝트·발주·작업지시·품목 통합 검색"><Icon name="search" size={14} /><span className="cmdk-lbl">통합 검색</span><kbd>Ctrl K</kbd></button>
            <span className="company">(주)와이에스엔지니어링 · 설비사업부</span>
            <Bell />
            <HelpSwitch />
            <button className="style-switch" onClick={() => setUi(ui === '3' ? 'A' : '3')} title="화면 스타일 바꾸기 (3안 상단 메뉴형 ↔ A안 클래식 업무형)">{ui === '3' ? '3안' : 'A안'} 스타일</button>
            <span className="user-name"><b>류영식</b> 님</span>
            <button className="logout" onClick={() => window.location.reload()} title="데모 데이터를 처음 상태로 되돌립니다">로그아웃</button>
          </div>
        </header>

        {ui === '3' && (
          <nav className="subnav" aria-label={`${cur.module.title} 메뉴`}>
            {(() => { let last: string | undefined; return cur.module.screens.map((sc) => {
              const g = (sc as { group?: string }).group
              const sep = g && g !== last && last !== undefined
              last = g
              return <span key={sc.id} className="sn-item">{sep && <i className="sn-sep" />}<button className={tabs[active] === sc.id ? 'on' : ''} onClick={() => open(sc.id)}>{sc.title}</button></span>
            }) })()}
            <label className="sn-search"><Icon name="search" size={14} /><input placeholder="메뉴 검색" value={menuQuery} onChange={(e) => setMenuQuery(e.target.value)} />
              {menuQuery && <div className="sn-results">{filteredModules.flatMap((m) => m.screens.map((sc) => <button key={sc.id} onClick={() => { open(sc.id); setMenuQuery('') }}><span>{m.title}</span>{sc.title}</button>))}{!filteredModules.length && <em>찾는 메뉴가 없습니다</em>}</div>}
            </label>
          </nav>
        )}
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
            <div className="sidebar-foot">v2.1 동작 데모 ({ui === '3' ? '3안' : 'A안'}) · 브라우저 메모리 저장</div>
          </aside>

          <main className="main">
            <div className="mdi-tabs">
              <div className="mdi-tab-list">
              {tabs.map((id, i) => (
                <div key={id} className={`mdi-tab ${i === active ? 'on' : ''}`} onClick={() => setActive(i)}>
                  <span>{findScreen(id)!.screen.title}</span>
                  {tabs.length > 1 && <button onClick={(e) => { e.stopPropagation(); close(i) }} aria-label="닫기"><Icon name="x" /></button>}
                </div>
              ))}
              </div>
              <button className="mdi-close-all" disabled={tabs.length === 1 && tabs[0] === 'home'} onClick={closeAll} title="열린 화면을 모두 닫고 대시보드만 남깁니다"><Icon name="x" size={13} />전체 닫기</button>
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
        <CommandK />
      </div>
      </AttachProvider>
      </OpsProvider>
    </PlmProvider>
  )
}

/** 상단 "화면 도움말" 스위치 (기본 꺼짐) */
function HelpSwitch() {
  const on = useHelp()
  return (
    <button className={`help-switch ${on ? 'on' : ''}`} onClick={() => setHelp(!on)} title={on ? '화면 설명과 안내를 숨깁니다' : '신규 사용자·교육용: 화면 설명과 안내를 모두 펼칩니다'}>
      <span className="hs-track"><span className="hs-knob" /></span>화면 도움말
    </button>
  )
}
