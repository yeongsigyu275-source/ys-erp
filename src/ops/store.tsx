import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import * as M from '../plm/model'
import { usePlm } from '../plm/store'
import * as O from './model'

export interface OpsState {
  customers: O.Customer[]
  quotes: O.Quote[]
  orders: O.SalesOrder[]
  budgets: O.Budget[]
  invoices: O.Invoice[]
  receipts: O.Receipt[]
  notices: O.Notice[]
  moves: O.Move[]
  wos: O.WorkOrder[]
  logs: O.WorkLog[]
  fats: O.Fat[]
  ncrs: O.Ncr[]
  shipments: O.Shipment[]
  installs: O.Install[]
  as: O.AsTicket[]
  expenses: O.Expense[]
  schedules: Record<string, O.Milestone[]>
  seq: Record<string, number>
}

const initial = (): OpsState => ({
  customers: O.CUSTOMERS, quotes: O.QUOTES, orders: O.ORDERS, budgets: O.BUDGETS, invoices: O.INVOICES, receipts: O.RECEIPTS, notices: O.NOTICES, moves: O.MOVES,
  wos: O.WORK_ORDERS, logs: O.WORK_LOGS, fats: O.FATS, ncrs: O.NCRS, shipments: O.SHIPMENTS, installs: O.INSTALLS, as: O.AS_TICKETS,
  expenses: O.EXPENSES, schedules: O.SCHEDULES,
  seq: { qt: 20, so: 6, gr: O.RECEIPTS.length, log: O.WORK_LOGS.length, ncr: 22, sh: 2, as: 3, exp: O.EXPENSES.length, ntc: O.NOTICES.length },
})

export interface ConfirmInput { quoteNo: string; projectNo: string; name: string; due: string; pm: string; units: { name: string; designer: string }[] }
export interface ShipInput { projectNo: string; machine: number; planDate: string; carrier: string; vehicle: string }

interface OpsApi {
  o: OpsState
  saveCustomer: (c: O.Customer, orig?: string) => void
  saveQuote: (q: Omit<O.Quote, 'no'> & { no?: string }) => string
  setQuoteStatus: (no: string, status: O.QuoteStatus, lostReason?: string) => void
  confirmOrder: (input: ConfirmInput) => string
  issueInvoice: (no: string) => void
  collect: (no: string) => void
  receive: (poNo: string, lines: O.RcvLine[], note: string, assignee: string) => string
  readNotice: (id?: number) => void
  inspect: (grNo: string, defects: Record<string, number>, note: string) => void
  createWo: (projectNo: string, unitCode: string, team: string, start: string, due: string) => string
  issue: (woNo: string, qty: Record<string, number>) => void
  addLog: (log: Omit<O.WorkLog, 'id'>, progress: number) => void
  createFat: (projectNo: string, machine: number, date: string, witness: string, inspector: string) => string
  saveFat: (no: string, items: O.Fat['items']) => O.Fat['status']
  addNcr: (n: Omit<O.Ncr, 'no' | 'status'>) => string
  updateNcr: (no: string, patch: Partial<O.Ncr>) => void
  ncrToEcr: (no: string) => void
  createShipment: (s: ShipInput) => string
  ship: (no: string, freight: number) => void
  toggleInstallStep: (no: string, step: string) => void
  accept: (no: string, by: string) => void
  addAs: (t: Omit<O.AsTicket, 'no' | 'status' | 'cost'>) => string
  updateAs: (no: string, patch: Partial<O.AsTicket>) => void
  addExpense: (e: Omit<O.Expense, 'id'>) => number
  setSchedule: (projectNo: string, ms: O.Milestone[]) => void
  setBudget: (b: O.Budget) => void
  addMove: (m: O.Move) => void
}

const Ctx = createContext<OpsApi | null>(null)
export const useOps = () => useContext(Ctx)!

const yymm = () => M.TODAY.slice(2, 4) + M.TODAY.slice(5, 7)
const p3 = (n: number) => String(n).padStart(3, '0')
const p4 = (n: number) => String(n).padStart(4, '0')
const next = (d: OpsState, key: string) => { d.seq = { ...d.seq, [key]: (d.seq[key] ?? 0) + 1 }; return d.seq[key] }

export function OpsProvider({ children }: { children: ReactNode }) {
  const plm = usePlm()
  const [o, setO] = useState<OpsState>(initial)
  const ref = useRef(o)
  ref.current = o
  const plmRef = useRef(plm)
  plmRef.current = plm

  const mutate = useCallback((fn: (d: OpsState) => void) => {
    const d: OpsState = { ...ref.current }
    fn(d)
    ref.current = d
    setO(d)
  }, [])

  /** 프로젝트 진행 단계를 앞으로만 이동 */
  const advance = useCallback((projectNo: string, stage: string) => {
    const p = plmRef.current.s.projects.find((x) => x.no === projectNo)
    if (!p) return
    if (O.STAGES.indexOf(stage) > O.STAGES.indexOf(p.status)) plmRef.current.setProject(projectNo, { status: stage })
  }, [])

  const api = useMemo<OpsApi>(() => ({
    o,
    saveCustomer: (c, orig) => mutate((d) => { d.customers = orig ? d.customers.map((x) => (x.name === orig ? c : x)) : [...d.customers, c] }),
    saveQuote: (q) => {
      let no = q.no ?? ''
      mutate((d) => {
        if (q.no) { d.quotes = d.quotes.map((x) => (x.no === q.no ? { ...x, ...q, no: x.no } : x)); return }
        no = `QT-${yymm()}-${p3(next(d, 'qt'))}`
        d.quotes = [{ ...q, no }, ...d.quotes]
      })
      return no
    },
    setQuoteStatus: (no, status, lostReason) => mutate((d) => { d.quotes = d.quotes.map((x) => (x.no === no ? { ...x, status, lostReason } : x)) }),
    confirmOrder: ({ quoteNo, projectNo, name, due, pm, units }) => {
      let soNo = ''
      const q = ref.current.quotes.find((x) => x.no === quoteNo)!
      mutate((d) => {
        soNo = `SO-${yymm()}-${p3(next(d, 'so'))}`
        const amount = O.quoteAmount(q)
        d.quotes = d.quotes.map((x) => (x.no === quoteNo ? { ...x, status: '수주확정', orderNo: soNo } : x))
        d.orders = [{ no: soNo, date: M.TODAY, quoteNo, customer: q.customer, projectNo, title: name, equipment: q.equipment, qty: q.qty, amount, due, pm, status: '진행중' }, ...d.orders]
        const c = O.quoteCost(q)
        d.budgets = [...d.budgets, { projectNo, material: Math.round(c * 0.62 / 1e5) * 1e5, labor: Math.round(c * 0.2 / 1e5) * 1e5, expense: Math.round(c * 0.08 / 1e5) * 1e5 }]
        const span = M.dateDiff(M.TODAY, due)
        const plan = [M.dateAdd(M.TODAY, 14), M.dateAdd(M.TODAY, Math.round(span * 0.6)), M.dateAdd(due, 20)]
        d.invoices = [...O.PAY_TERMS.map((t, i) => ({ no: `INV-${projectNo}-${i + 1}`, projectNo, customer: q.customer, milestone: t.name, rate: t.rate, amount: Math.round(amount * t.rate / 100), plannedDate: plan[i], status: '청구예정' as const })), ...d.invoices]
        const at = (r: number) => M.dateAdd(M.TODAY, Math.round(span * r))
        d.schedules = { ...d.schedules, [projectNo]: [{ name: '설계', start: at(0.02), end: at(0.32) }, { name: '구매', start: at(0.22), end: at(0.55) }, { name: '제작', start: at(0.45), end: at(0.78) }, { name: 'FAT', start: at(0.78), end: at(0.84) }, { name: '출하', start: at(0.85), end: at(0.88) }, { name: '설치·시운전', start: at(0.88), end: due }] }
      })
      plmRef.current.addProject({ no: projectNo, name, customer: q.customer, equipment: q.equipment, qty: q.qty, due, pm, status: '설계중', orderDate: M.TODAY }, units.map((u) => ({ ...u, copy: undefined })))
      return soNo
    },
    issueInvoice: (no) => mutate((d) => { d.invoices = d.invoices.map((x) => (x.no === no ? { ...x, status: '발행', issueDate: M.TODAY } : x)) }),
    collect: (no) => mutate((d) => { d.invoices = d.invoices.map((x) => (x.no === no ? { ...x, status: '수금완료', collectedAt: M.TODAY, issueDate: x.issueDate ?? M.TODAY } : x)) }),
    receive: (poNo, lines, note, assignee) => {
      let no = ''
      const po = plmRef.current.s.orders.find((x) => x.no === poNo)!
      mutate((d) => {
        no = `GR-${yymm()}-${p4(next(d, 'gr'))}`
        const free = lines.filter((l) => l.insp === '무검사')
        const all = free.length === lines.length
        const due = M.dateAdd(M.TODAY, 2)
        d.receipts = [{ no, date: M.TODAY, poNo, supplier: po.supplier, projectNo: po.projectNo, unitCode: po.unitCode, lines, status: all ? '무검사입고' : '검사대기', assignee: all ? undefined : assignee, dueAt: all ? undefined : due, inspector: all ? '-' : undefined, inspectedAt: all ? M.TODAY : undefined, note }, ...d.receipts]
        d.moves = [...free.map((l) => ({ date: M.TODAY, type: '입고' as const, partNo: l.partNo, name: l.name, qty: l.qty, ref: no, projectNo: po.projectNo })), ...d.moves]
        if (!all) d.notices = [{ id: next(d, 'ntc'), at: M.TODAY, to: assignee, kind: '검사요청', title: `${no} 수입검사 요청`, body: `${po.supplier} · ${po.projectNo}${po.unitCode ? `-${po.unitCode}` : ''} · 검사 ${lines.length - free.length}품목 (기한 ${due})${free.length ? ` · 무검사 ${free.length}품목은 바로 입고` : ''}`, screen: 'iqc', param: no, read: false }, ...d.notices]
      })
      const free = lines.filter((l) => l.insp === '무검사')
      if (free.length) plmRef.current.adjustStock(Object.fromEntries(free.map((l) => [l.partNo, l.qty])))
      return no
    },
    readNotice: (id) => mutate((d) => { d.notices = d.notices.map((n) => (id === undefined || n.id === id ? { ...n, read: true } : n)) }),
    inspect: (grNo, defects, note) => {
      const r = ref.current.receipts.find((x) => x.no === grNo)
      if (!r) return
      const lines = r.lines.map((l) => ({ ...l, defect: l.insp === '무검사' ? 0 : Math.min(l.qty, defects[l.partNo] ?? 0) }))
      const checked = lines.filter((l) => l.insp !== '무검사')
      const bad = checked.reduce((a, l) => a + l.defect, 0)
      const total = checked.reduce((a, l) => a + l.qty, 0)
      const status: O.RcvStatus = !bad ? '합격' : bad >= total ? '불합격' : '부분합격'
      const delta: Record<string, number> = {}
      checked.forEach((l) => { if (l.qty - l.defect > 0) delta[l.partNo] = (delta[l.partNo] ?? 0) + l.qty - l.defect })
      mutate((d) => {
        d.receipts = d.receipts.map((x) => (x.no === grNo ? { ...x, lines, status, inspector: x.assignee ?? M.ME, inspectedAt: M.TODAY, note: note || x.note } : x))
        d.moves = [...checked.filter((l) => l.qty - l.defect > 0).map((l) => ({ date: M.TODAY, type: '입고' as const, partNo: l.partNo, name: l.name, qty: l.qty - l.defect, ref: grNo, projectNo: r.projectNo })), ...d.moves]
        lines.filter((l) => l.defect > 0).forEach((l) => {
          const no = `NCR-26-${p3(next(d, 'ncr'))}`
          d.ncrs = [{ no, date: M.TODAY, source: '수입검사', projectNo: r.projectNo, partNo: l.partNo, name: l.name, qty: l.defect, desc: note || '수입검사 불합격', disposition: '미정', cause: '', action: '', owner: M.ME, status: '등록', ref: grNo }, ...d.ncrs]
        })
      })
      plmRef.current.adjustStock(delta)
    },
    createWo: (projectNo, unitCode, team, start, due) => {
      const no = `WO-${projectNo}-${unitCode}`
      const u = plmRef.current.s.units.find((x) => x.projectNo === projectNo && x.code === unitCode)
      mutate((d) => {
        d.wos = [{ no, date: M.TODAY, projectNo, unitCode, unitName: u?.name ?? unitCode, team, start, due, status: '대기', steps: Object.fromEntries(O.WO_STEPS.map((s) => [s, 0])), issued: {} }, ...d.wos]
      })
      return no
    },
    issue: (woNo, qty) => {
      const wo = ref.current.wos.find((x) => x.no === woNo)
      if (!wo) return
      const names = plmRef.current.s.bom
      mutate((d) => {
        d.wos = d.wos.map((x) => {
          if (x.no !== woNo) return x
          const issued = { ...x.issued }
          Object.entries(qty).forEach(([k, v]) => { if (v > 0) issued[k] = (issued[k] ?? 0) + v })
          return { ...x, issued, status: x.status === '대기' ? '자재불출' : x.status }
        })
        d.moves = [...Object.entries(qty).filter(([, v]) => v > 0).map(([k, v]) => ({ date: M.TODAY, type: '불출' as const, partNo: k, name: names.find((l) => l.partNo === k)?.name ?? k, qty: -v, ref: woNo, projectNo: wo.projectNo })), ...d.moves]
      })
      plmRef.current.adjustStock(Object.fromEntries(Object.entries(qty).map(([k, v]) => [k, -v])))
    },
    addLog: (log, progress) => {
      const wo = ref.current.wos.find((x) => x.no === log.woNo)
      if (!wo) return
      mutate((d) => {
        d.logs = [{ ...log, id: next(d, 'log') }, ...d.logs]
        d.wos = d.wos.map((x) => {
          if (x.no !== log.woNo) return x
          const steps = { ...x.steps, [log.step]: Math.max(x.steps[log.step] ?? 0, progress) }
          const done = O.WO_STEPS.every((s) => steps[s] >= 100)
          return { ...x, steps, status: done ? '완료' : '작업중', doneAt: done ? M.TODAY : undefined }
        })
      })
      advance(wo.projectNo, '제작중')
    },
    createFat: (projectNo, machine, date, witness, inspector) => {
      const no = `FAT-${projectNo}-${machine}`
      mutate((d) => { d.fats = [{ no, projectNo, machine, date, witness, inspector, items: O.FAT_ITEMS.map((name) => ({ name, result: '미검사', note: '' })), status: '예정' }, ...d.fats.filter((f) => f.no !== no)] })
      advance(projectNo, 'FAT')
      return no
    },
    saveFat: (no, items) => {
      const status: O.Fat['status'] = items.some((i) => i.result === '불합격') ? '불합격' : items.every((i) => i.result !== '미검사') ? '합격' : '진행중'
      const f = ref.current.fats.find((x) => x.no === no)
      mutate((d) => { d.fats = d.fats.map((x) => (x.no === no ? { ...x, items, status } : x)) })
      if (status === '합격' && f) {
        const p = plmRef.current.s.projects.find((x) => x.no === f.projectNo)
        const passed = new Set([...ref.current.fats.filter((x) => x.projectNo === f.projectNo && x.status === '합격').map((x) => x.machine), f.machine])
        if (p && passed.size >= p.qty) advance(f.projectNo, '출하')
      }
      return status
    },
    addNcr: (n) => {
      let no = ''
      mutate((d) => { no = `NCR-26-${p3(next(d, 'ncr'))}`; d.ncrs = [{ ...n, no, status: '등록' }, ...d.ncrs] })
      return no
    },
    updateNcr: (no, patch) => mutate((d) => { d.ncrs = d.ncrs.map((x) => (x.no === no ? { ...x, ...patch } : x)) }),
    ncrToEcr: (no) => {
      const n = ref.current.ncrs.find((x) => x.no === no)
      if (!n) return
      const line = plmRef.current.s.bom.find((l) => l.partNo === n.partNo && l.projectNo === n.projectNo)
      plmRef.current.addEcr({ requester: M.ME, dept: '품질팀', projectNo: n.projectNo, unitCode: line?.unitCode ?? '01', partNo: n.partNo, reason: '품질 개선', content: `[${n.no}] ${n.desc}${n.cause ? ` / 원인: ${n.cause}` : ''}` })
      const ecrNo = `ECR-26-${p3((plmRef.current.s.seq.ecr ?? 0) + 1)}`
      mutate((d) => { d.ncrs = d.ncrs.map((x) => (x.no === no ? { ...x, ecrNo, status: x.status === '등록' ? '조치중' : x.status } : x)) })
    },
    createShipment: (s) => {
      let no = ''
      const c = ref.current.customers.find((x) => x.name === plmRef.current.s.projects.find((p) => p.no === s.projectNo)?.customer)
      mutate((d) => { no = `SH-${yymm()}-${p3(next(d, 'sh'))}`; d.shipments = [{ ...s, no, site: c?.site ?? '-', status: '출하대기' }, ...d.shipments] })
      return no
    },
    ship: (no, freight) => {
      const sh = ref.current.shipments.find((x) => x.no === no)
      if (!sh) return
      mutate((d) => {
        d.shipments = d.shipments.map((x) => (x.no === no ? { ...x, status: '출하완료', shipDate: M.TODAY } : x))
        d.installs = [{ no: `IN-${sh.projectNo}-${sh.machine}`, projectNo: sh.projectNo, machine: sh.machine, site: sh.site, engineer: O.ENGINEERS[sh.machine % O.ENGINEERS.length], start: M.dateAdd(M.TODAY, 1), steps: Object.fromEntries(O.INSTALL_STEPS.map((s) => [s, false])), status: '설치중' }, ...d.installs.filter((i) => i.no !== `IN-${sh.projectNo}-${sh.machine}`)]
        if (freight > 0) d.expenses = [{ id: next(d, 'exp'), date: M.TODAY, projectNo: sh.projectNo, category: '운송비', desc: `${sh.machine}호기 출하 운송 (${sh.carrier})`, amount: freight }, ...d.expenses]
      })
      advance(sh.projectNo, '설치중')
    },
    toggleInstallStep: (no, step) => mutate((d) => { d.installs = d.installs.map((x) => (x.no === no ? { ...x, steps: { ...x.steps, [step]: !x.steps[step] } } : x)) }),
    accept: (no, by) => {
      const ins = ref.current.installs.find((x) => x.no === no)
      if (!ins) return
      const p = plmRef.current.s.projects.find((x) => x.no === ins.projectNo)
      const accepted = new Set([...ref.current.installs.filter((x) => x.projectNo === ins.projectNo && x.status === '인수완료').map((x) => x.machine), ins.machine])
      const all = !!p && accepted.size >= p.qty
      mutate((d) => {
        d.installs = d.installs.map((x) => (x.no === no ? { ...x, status: '인수완료', end: M.TODAY, acceptedBy: by } : x))
        if (all) {
          d.orders = d.orders.map((x) => (x.projectNo === ins.projectNo ? { ...x, status: '완료' } : x))
          d.invoices = d.invoices.map((x) => (x.projectNo === ins.projectNo && x.milestone === '잔금' && x.status === '청구예정' ? { ...x, plannedDate: M.TODAY } : x))
        }
      })
      if (all) advance(ins.projectNo, '완료')
    },
    addAs: (t) => {
      let no = ''
      mutate((d) => { no = `AS-${yymm()}-${p3(next(d, 'as'))}`; d.as = [{ ...t, no, status: '접수', cost: 0 }, ...d.as] })
      return no
    },
    updateAs: (no, patch) => mutate((d) => {
      const t = d.as.find((x) => x.no === no)
      d.as = d.as.map((x) => (x.no === no ? { ...x, ...patch } : x))
      if (t && patch.status === '완료' && t.paid && (patch.cost ?? t.cost) > 0) {
        d.invoices = [{ no: `INV-${no}`, projectNo: t.projectNo, customer: t.customer, milestone: 'A/S 유상', rate: 0, amount: patch.cost ?? t.cost, plannedDate: M.TODAY, status: '청구예정' }, ...d.invoices]
      }
    }),
    addExpense: (e) => { let id = 0; mutate((d) => { id = next(d, 'exp'); d.expenses = [{ ...e, id }, ...d.expenses] }); return id },
    setSchedule: (projectNo, ms) => mutate((d) => { d.schedules = { ...d.schedules, [projectNo]: ms } }),
    addMove: (m) => mutate((d) => { d.moves = [m, ...d.moves] }),
    setBudget: (b) => mutate((d) => { d.budgets = d.budgets.map((x) => (x.projectNo === b.projectNo ? b : x)) }),
  }), [o, mutate, advance])

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

// ---------- 공용 계산 ----------
/** 발주 라인별 입고(합격+검사대기) 수량 */
export const receivedQty = (receipts: O.Receipt[], poNo: string, partNo: string) =>
  receipts.filter((r) => r.poNo === poNo).reduce((a, r) => a + r.lines.filter((l) => l.partNo === partNo).reduce((x, l) => x + l.qty - l.defect, 0), 0)

export const woProgress = (wo: O.WorkOrder) => Math.round(O.WO_STEPS.reduce((a, s) => a + (wo.steps[s] ?? 0), 0) / O.WO_STEPS.length)

/** 프로젝트 원가 집계: 재료비 = 발주확정 금액 + 재료비 경비, 노무비 = 실적 공수 × 단가 */
export function projectCost(projectNo: string, o: OpsState, orders: M.PurchaseOrder[]) {
  const po = orders.filter((x) => x.projectNo === projectNo && x.status === '발주확정').reduce((a, x) => a + M.poAmount(x), 0)
  const exp = o.expenses.filter((e) => e.projectNo === projectNo)
  const matExp = exp.filter((e) => e.category === '재료비').reduce((a, e) => a + e.amount, 0)
  const pl = o.logs.filter((l) => l.woNo.startsWith(`WO-${projectNo}-`))
  const hours = pl.reduce((a, l) => a + l.hours, 0)
  const labor = pl.reduce((a, l) => a + O.logCost(l), 0) + (O.PRIOR_LABOR[projectNo] ?? 0)
  const expense = exp.filter((e) => e.category !== '재료비').reduce((a, e) => a + e.amount, 0)
  const revenue = o.orders.find((x) => x.projectNo === projectNo)?.amount ?? 0
  const budget = o.budgets.find((b) => b.projectNo === projectNo)
  const material = po + matExp
  const total = material + labor + expense
  return { po, matExp, material, hours, labor, expense, total, revenue, budget, budgetTotal: budget ? budget.material + budget.labor + budget.expense : 0, margin: revenue ? (revenue - total) / revenue : 0 }
}

/** 일정 단계별 실적 진척률 (실제 데이터에서 자동 계산) */
export function phaseProgress(projectNo: string, o: OpsState, s: { units: M.Unit[]; orders: M.PurchaseOrder[]; projects: M.Project[] }) {
  const p = s.projects.find((x) => x.no === projectNo)!
  const stageIdx = O.STAGES.indexOf(p.status)
  const units = s.units.filter((u) => u.projectNo === projectNo)
  const design = units.length ? Math.round(units.filter((u) => u.state === '배포' || u.state === '개정중').length / units.length * 100) : stageIdx >= 2 ? 100 : 0
  const pos = s.orders.filter((x) => x.projectNo === projectNo && x.status === '발주확정')
  const ordered = pos.reduce((a, x) => a + x.lines.reduce((b, l) => b + l.qty, 0), 0)
  const got = pos.reduce((a, x) => a + x.lines.reduce((b, l) => b + Math.min(l.qty, receivedQty(o.receipts, x.no, l.partNo)), 0), 0)
  const buy = ordered ? Math.round(got / ordered * 100) : stageIdx >= 2 ? 100 : 0
  const wos = o.wos.filter((w) => w.projectNo === projectNo)
  const make = wos.length ? Math.round(wos.reduce((a, w) => a + woProgress(w), 0) / Math.max(wos.length, units.length || wos.length)) : stageIdx >= 3 ? 100 : 0
  const fatOk = o.fats.filter((f) => f.projectNo === projectNo && f.status === '합격').length
  const fat = Math.round(fatOk / p.qty * 100)
  const shipped = o.shipments.filter((x) => x.projectNo === projectNo && x.status === '출하완료').length
  const ship = Math.round(shipped / p.qty * 100)
  const ins = o.installs.filter((x) => x.projectNo === projectNo)
  const install = Math.round(ins.reduce((a, x) => a + (x.status === '인수완료' ? 100 : Object.values(x.steps).filter(Boolean).length / O.INSTALL_STEPS.length * 100), 0) / p.qty)
  return { 설계: design, 구매: buy, 제작: make, FAT: fat, 출하: ship, '설치·시운전': install } as Record<string, number>
}
