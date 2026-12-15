import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import * as M from './model'
import { SEED_STOCK } from '../ops/model'
import type { Approval, ApprovalKind, BomLine, DrawingFile, Eco, Ecn, Ecr, PurchaseOrder, Unit } from './model'

export interface PlmState {
  projects: M.Project[]
  units: Unit[]
  bom: BomLine[]
  history: Record<string, M.BomVersion[]>
  drawings: DrawingFile[]
  stock: Record<string, number>
  prices: M.PriceInfo[]
  orders: PurchaseOrder[]
  approvals: Approval[]
  ecrs: Ecr[]
  ecos: Eco[]
  ecns: Ecn[]
  /** 배포된 BOM의 개정 작업본 (ECO 승인 시 반영) */
  drafts: Record<string, BomLine[]>
  seq: Record<string, number>
}

const initial = (): PlmState => ({
  projects: M.PROJECTS, units: M.UNITS, bom: M.BOM, history: M.HISTORY, drawings: M.DRAWINGS, stock: Object.fromEntries([...new Set([...Object.keys(M.STOCK), ...Object.keys(SEED_STOCK)])].map((k) => [k, (M.STOCK[k] ?? 0) + (SEED_STOCK[k] ?? 0)])), prices: M.PRICES,
  orders: M.ORDERS, approvals: M.APPROVALS, ecrs: M.ECRS, ecos: M.ECOS, ecns: M.ECNS, drafts: {},
  seq: { po: M.ORDERS.length, ap: 7, ecr: 13, eco: 4, ecn: 3 },
})

export interface SubmitInput { kind: ApprovalKind; title: string; refs: string[]; amount?: number; opinion?: string; line: string[] }

interface Api {
  s: PlmState
  /** 화면 이동 (다른 화면에 파라미터 전달) */
  go: (screenId: string, param?: string) => void
  focus: Record<string, string | undefined>
  toast: (msg: string) => void
  viewer: string | null
  openViewer: (partNo: string | null) => void
  saveUnitBom: (projectNo: string, unitCode: string, lines: BomLine[]) => void
  patchLines: (patch: Record<string, Partial<BomLine>>) => void
  addDrawings: (files: DrawingFile[]) => void
  createPOs: (pos: Omit<PurchaseOrder, 'no'>[]) => string[]
  /** 발주서 품목의 납기예정일(구매팀) 수정. 빈 값이면 자동값으로 되돌림 */
  setPoEta: (poNo: string, idx: number, eta: string, reason: string) => void
  submit: (input: SubmitInput) => string
  decide: (approvalNo: string, ok: boolean, comment?: string) => void
  setPoStatus: (nos: string[], status: M.PoStatus) => void
  addEcr: (e: Omit<Ecr, 'no' | 'date' | 'status'>) => string
  setEcr: (no: string, patch: Partial<Ecr>) => void
  addEco: (e: Omit<Eco, 'no' | 'date' | 'status'>) => string
  setEco: (no: string, patch: Partial<Eco>) => void
  confirmEcn: (no: string, target: string) => void
  addUnit: (projectNo: string, name: string, designer: string, copyFrom?: string) => void
  addProject: (p: M.Project, units: { name: string; designer: string; copy?: string }[]) => void
  /** 배포된 BOM 개정본 저장 → ECO 초안 생성/갱신, ECO 번호 반환 */
  saveRevision: (projectNo: string, unitCode: string, lines: BomLine[], items: M.EcoItem[]) => string
  /** 프로젝트 속성 변경 (진행 단계 등) — 영업·생산·출하 화면에서 사용 */
  setProject: (no: string, patch: Partial<M.Project>) => void
  setPrices: (partNos: string[], patch: Partial<M.PriceInfo>) => void
  /** BOM 엑셀 업로드 = 품목 등록: 처음 보는 품번은 품목 자동 생성, 있는 품번은 엑셀에 적힌 승인·검사 값만 갱신 */
  upsertItems: (items: ItemInput[], source: string) => { created: string[]; updated: string[] }
  /** 재고 증감 (입고 +, 불출 −) */
  adjustStock: (delta: Record<string, number>) => void
}

const Ctx = createContext<Api | null>(null)
export const usePlm = () => useContext(Ctx)!

const yymm = () => M.TODAY.slice(2, 4) + M.TODAY.slice(5, 7)
const nextNo = (s: PlmState, key: string, fmt: (n: number) => string) => { s.seq[key] = (s.seq[key] ?? 0) + 1; return fmt(s.seq[key]) }
const p4 = (n: number) => String(n).padStart(4, '0')
const p3 = (n: number) => String(n).padStart(3, '0')

/** 결재 최종 승인 시 문서 종류별 후속 처리 */
const onApproved = (s: PlmState, ap: Approval) => {
  if (ap.kind === '발주품의') {
    s.orders = s.orders.map((o) => (ap.refs.includes(o.no) ? { ...o, status: '발주확정' } : o))
  }
  if (ap.kind === 'BOM배포') {
    ap.refs.forEach((key) => release(s, key))
  }
  if (ap.kind === 'ECO') {
    const eco = s.ecos.find((e) => e.no === ap.refs[0])
    if (!eco) return
    eco.status = '승인'
    const key = M.unitKey(eco.projectNo, eco.unitCode)
    if (s.drafts[key]) {
      s.bom = [...s.bom.filter((l) => !(l.projectNo === eco.projectNo && l.unitCode === eco.unitCode)), ...s.drafts[key]]
      const { [key]: _done, ...rest } = s.drafts; void _done
      s.drafts = rest
    }
    const parts = new Set(eco.items.map((i) => i.partNo))
    s.bom = s.bom.flatMap((l) => {
      if (l.projectNo !== eco.projectNo || !parts.has(l.partNo)) return [l]
      const it = eco.items.find((i) => i.partNo === l.partNo)!
      if (it.change === '삭제') return []
      return [{ ...l, rev: it.newRev || l.rev, eco: eco.no, note: it.after ? `설변: ${it.after}` : l.note }]
    })
    const affectedSup = new Set<string>()
    s.orders = s.orders.map((o) => {
      if (o.projectNo !== eco.projectNo || o.status === '취소' || !o.lines.some((l) => parts.has(l.partNo))) return o
      affectedSup.add(o.supplier)
      return { ...o, ecoFlag: eco.no }
    })
    release(s, M.unitKey(eco.projectNo, eco.unitCode), eco.no)
    const no = nextNo(s, 'ecn', (n) => `ECN-26-${p3(n)}`)
    s.ecns = [{ no, ecoNo: eco.no, date: M.TODAY, title: eco.title, recipients: [...['구매팀', '생산팀', '품질팀'].map((t) => ({ target: t, kind: '부서' as const, state: '미확인' as const })), ...[...affectedSup].map((t) => ({ target: t, kind: '협력사' as const, state: '미확인' as const }))] }, ...s.ecns]
  }
}
const onRejected = (s: PlmState, ap: Approval) => {
  if (ap.kind === '발주품의') s.orders = s.orders.map((o) => (ap.refs.includes(o.no) ? { ...o, status: '반려' } : o))
  if (ap.kind === 'BOM배포') s.units = s.units.map((u) => (ap.refs.includes(M.unitKey(u.projectNo, u.code)) ? { ...u, state: '작업중' } : u))
  if (ap.kind === 'ECO') {
    const eco = s.ecos.find((e) => e.no === ap.refs[0])
    if (eco) { eco.status = '반려'; s.units = s.units.map((u) => (u.projectNo === eco.projectNo && u.code === eco.unitCode ? { ...u, state: '배포' } : u)) }
  }
}
const newUnit = (d: PlmState, projectNo: string, name: string, designer: string, copyFrom?: string) => {
  const code = String(d.units.filter((u) => u.projectNo === projectNo).length + 1).padStart(2, '0')
  d.units = [...d.units, { projectNo, code, name, designer, state: '작업중', version: 0 }]
  if (copyFrom) {
    const [p, c] = copyFrom.split('-')
    const src = d.bom.filter((l) => l.projectNo === p && l.unitCode === c)
    const re = (pn: string) => (M.PART_RULE.test(pn) ? `${projectNo}-${code}${pn.slice(7)}` : pn)
    d.bom = [...d.bom, ...src.map((l) => ({ ...l, id: M.lineId(), projectNo, unitCode: code, partNo: re(l.partNo), parent: l.level === 3 ? code : re(l.parent), rev: l.rev === '-' ? '-' : 'A', eco: undefined }))]
  }
}
/** BOM 배포: 버전을 올리고 스냅샷 보존 */
const release = (s: PlmState, key: string, eco?: string) => {
  const u = s.units.find((x) => M.unitKey(x.projectNo, x.code) === key)
  if (!u) return
  const hist = s.history[key] ?? []
  const version = hist.length ? hist[hist.length - 1].version + 1 : 0
  const lines = s.bom.filter((l) => l.projectNo === u.projectNo && l.unitCode === u.code).map((l) => ({ ...l }))
  s.history = { ...s.history, [key]: [...hist, { version, releasedAt: M.TODAY, eco, lines }] }
  s.units = s.units.map((x) => (x === u ? { ...x, state: '배포', version, releasedAt: M.TODAY } : x))
}

export type ItemInput = { partNo: string; name: string; proc: M.Proc; approval?: M.PartApproval; limit: number; insp?: M.InspType }

export function PlmProvider({ children, open }: { children: ReactNode; open: (screenId: string) => void }) {
  const [s, setS] = useState<PlmState>(initial)
  const [focus, setFocus] = useState<Record<string, string | undefined>>({})
  const [toastMsg, setToastMsg] = useState('')
  const [viewer, setViewer] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const ref = useRef(s)
  ref.current = s

  const mutate = useCallback((fn: (d: PlmState) => void) => {
    const d: PlmState = { ...ref.current, seq: { ...ref.current.seq }, ecos: ref.current.ecos.map((e) => ({ ...e })), ecrs: [...ref.current.ecrs], approvals: ref.current.approvals.map((a) => ({ ...a, steps: a.steps.map((x) => ({ ...x })) })) }
    fn(d)
    ref.current = d
    setS(d)
  }, [])

  const toast = useCallback((msg: string) => {
    setToastMsg(msg)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToastMsg(''), 2600)
  }, [])

  const api = useMemo<Api>(() => ({
    s, focus, toast, viewer,
    openViewer: setViewer,
    go: (screenId, param) => { setFocus((f) => ({ ...f, [screenId]: param })); open(screenId) },
    saveUnitBom: (projectNo, unitCode, lines) => mutate((d) => {
      d.bom = [...d.bom.filter((l) => !(l.projectNo === projectNo && l.unitCode === unitCode)), ...lines]
    }),
    patchLines: (patch) => mutate((d) => {
      d.bom = d.bom.map((l) => (patch[l.id] ? { ...l, ...patch[l.id] } : l))
      // 구매 BOM에서 채운 업체·단가는 품목(단가 마스터)에도 저장
      const byPart = new Map(d.bom.filter((l) => patch[l.id] && (patch[l.id].supplier || patch[l.id].price)).map((l) => [l.partNo, l]))
      d.prices = d.prices.map((p) => { const l = byPart.get(p.partNo); return l ? { ...p, supplier: l.supplier || p.supplier, price: l.price || p.price, leadDays: p.leadDays || (l.proc === '가공' ? 14 : 7) } : p })
    }),
    addDrawings: (files) => mutate((d) => {
      const keys = new Set(files.map((f) => f.fileName.toLowerCase()))
      d.drawings = [...d.drawings.filter((f) => !keys.has(f.fileName.toLowerCase())), ...files]
    }),
    setPoEta: (poNo, idx, eta, reason) => mutate((d) => {
      d.orders = d.orders.map((o) => {
        if (o.no !== poNo) return o
        return { ...o, lines: o.lines.map((l, i) => {
          if (i !== idx) return l
          const { auto, buyer } = M.lineEta(o, l, d.prices)
          const to = eta || auto
          if (to === buyer) return l
          return { ...l, eta: to === auto ? undefined : to, etaLog: [...(l.etaLog ?? []), { at: M.TODAY, by: M.ME, from: buyer, to, reason }] }
        }) }
      })
    }),
    createPOs: (pos) => {
      const nos: string[] = []
      mutate((d) => {
        const made = pos.map((p) => { const no = nextNo(d, 'po', (n) => `PO-${yymm()}-${p4(n)}`); nos.push(no); return { ...p, no } as PurchaseOrder })
        d.orders = [...made, ...d.orders]
      })
      return nos
    },
    submit: ({ kind, title, refs, amount, opinion, line }) => {
      let no = ''
      mutate((d) => {
        no = nextNo(d, 'ap', (n) => `AP-${yymm()}-${p4(n)}`)
        const steps = [{ role: '기안', name: M.ME, state: '기안' as const, at: M.TODAY }, ...line.map((name, i) => ({ role: i === line.length - 1 ? '승인' : '검토', name, state: '대기' as const }))]
        d.approvals = [{ no, kind, title, drafter: M.ME, date: M.TODAY, refs, amount, steps, status: '진행중', opinion }, ...d.approvals]
        if (kind === '발주품의') d.orders = d.orders.map((o) => (refs.includes(o.no) ? { ...o, status: '결재중', approvalNo: no } : o))
        if (kind === 'BOM배포') d.units = d.units.map((u) => (refs.includes(M.unitKey(u.projectNo, u.code)) ? { ...u, state: '검토중' } : u))
        if (kind === 'ECO') {
          const eco = d.ecos.find((e) => e.no === refs[0])
          if (eco) { eco.status = '결재중'; eco.approvalNo = no; d.units = d.units.map((u) => (u.projectNo === eco.projectNo && u.code === eco.unitCode ? { ...u, state: '개정중' } : u)) }
        }
      })
      return no
    },
    decide: (approvalNo, ok, comment) => mutate((d) => {
      const ap = d.approvals.find((a) => a.no === approvalNo)
      if (!ap || ap.status !== '진행중') return
      const step = ap.steps.find((x) => x.state === '대기')
      if (!step) return
      step.state = ok ? '승인' : '반려'; step.at = M.TODAY; step.comment = comment
      if (!ok) { ap.status = '반려'; onRejected(d, ap); return }
      if (!ap.steps.some((x) => x.state === '대기')) { ap.status = '승인'; onApproved(d, ap) }
    }),
    setPoStatus: (nos, status) => mutate((d) => { d.orders = d.orders.map((o) => (nos.includes(o.no) ? { ...o, status } : o)) }),
    addEcr: (e) => { let no = ''; mutate((d) => { no = nextNo(d, 'ecr', (n) => `ECR-26-${p3(n)}`); d.ecrs = [{ ...e, no, date: M.TODAY, status: '접수' }, ...d.ecrs] }); return no },
    setEcr: (no, patch) => mutate((d) => { d.ecrs = d.ecrs.map((e) => (e.no === no ? { ...e, ...patch } : e)) }),
    addEco: (e) => {
      let no = ''
      mutate((d) => {
        no = nextNo(d, 'eco', (n) => `ECO-26-${p3(n)}`)
        d.ecos = [{ ...e, no, date: M.TODAY, status: '작성중' }, ...d.ecos]
        d.ecrs = d.ecrs.map((r) => (e.ecrNos.includes(r.no) ? { ...r, status: 'ECO전환' } : r))
      })
      return no
    },
    setEco: (no, patch) => mutate((d) => { d.ecos = d.ecos.map((e) => (e.no === no ? { ...e, ...patch } : e)) }),
    confirmEcn: (no, target) => mutate((d) => {
      d.ecns = d.ecns.map((e) => (e.no === no ? { ...e, recipients: e.recipients.map((r) => (r.target === target ? { ...r, state: '확인', at: M.TODAY } : r)) } : e))
    }),
    addUnit: (projectNo, name, designer, copyFrom) => mutate((d) => newUnit(d, projectNo, name, designer, copyFrom)),
    addProject: (p, units) => mutate((d) => {
      d.projects = [...d.projects, p]
      units.forEach((u) => newUnit(d, p.no, u.name, u.designer, u.copy))
    }),
    saveRevision: (projectNo, unitCode, lines, items) => {
      let no = ''
      mutate((d) => {
        const key = M.unitKey(projectNo, unitCode)
        d.drafts = { ...d.drafts, [key]: lines }
        const open = d.ecos.find((e) => e.fromDraft && e.projectNo === projectNo && e.unitCode === unitCode && (e.status === '작성중' || e.status === '반려'))
        if (open) { open.items = items; open.status = '작성중'; no = open.no; return }
        no = nextNo(d, 'eco', (n) => `ECO-26-${p3(n)}`)
        const u = d.units.find((x) => x.projectNo === projectNo && x.code === unitCode)
        d.ecos = [{ no, date: M.TODAY, ecrNos: [], title: `${u?.name ?? unitCode} BOM 개정 (V${(u?.version ?? 0) + 1})`, projectNo, unitCode, author: M.ME, reason: '설계 오류', applyPoint: '즉시', items, status: '작성중', fromDraft: true }, ...d.ecos]
      })
      return no
    },
    upsertItems: (items, source) => {
      const created: string[] = []; const updated: string[] = []
      mutate((d) => {
        const list = [...d.prices]
        items.filter((x) => x.partNo && x.proc !== '조립').forEach((x) => {
          const i = list.findIndex((p) => p.partNo === x.partNo)
          const patch: Partial<M.PriceInfo> = {}
          if (x.approval) { patch.approval = x.approval; patch.limitQty = x.approval === '한도승인' ? x.limit : 0 }
          if (x.insp) { const dflt = M.defaultInsp(x); patch.insp = x.insp; patch.sampleRate = x.insp === '샘플' ? (dflt.sampleRate || 10) : 0; patch.sampleMin = x.insp === '샘플' ? (dflt.sampleMin || 2) : 0; patch.qc = x.insp === '무검사' ? '-' : dflt.qc === '-' ? '강하은' : dflt.qc }
          if (i >= 0) {
            const o = list[i]
            if (Object.entries(patch).some(([k, v]) => o[k as keyof M.PriceInfo] !== v)) { list[i] = { ...o, ...patch }; updated.push(x.partNo) }
          } else {
            const approval = x.approval || M.defaultApproval(x)
            list.push({ partNo: x.partNo, name: x.name, proc: x.proc, supplier: '', price: 0, leadDays: 0, ...M.defaultInsp(x), approval, limitQty: approval === '한도승인' ? x.limit : 0, source, ...patch })
            created.push(x.partNo)
          }
        })
        d.prices = list
      })
      return { created, updated }
    },
    setPrices: (partNos, patch) => mutate((d) => { const set = new Set(partNos); d.prices = d.prices.map((p) => (set.has(p.partNo) ? { ...p, ...patch } : p)) }),
    setProject: (no, patch) => mutate((d) => { d.projects = d.projects.map((p) => (p.no === no ? { ...p, ...patch } : p)) }),
    adjustStock: (delta) => mutate((d) => {
      const st = { ...d.stock }
      Object.entries(delta).forEach(([k, v]) => { st[k] = Math.max(0, (st[k] ?? 0) + v) })
      d.stock = st
    }),
  }), [s, focus, toast, viewer, open, mutate])

  return (
    <Ctx.Provider value={api}>
      {children}
      {toastMsg && <div className="toast">{toastMsg}</div>}
    </Ctx.Provider>
  )
}

// ---------- 공용 셀렉터 ----------
export const useUnitLines = (projectNo: string, unitCode?: string) => {
  const { s } = usePlm()
  return useMemo(() => s.bom.filter((l) => l.projectNo === projectNo && (!unitCode || l.unitCode === unitCode)), [s.bom, projectNo, unitCode])
}
export const latestDrawings = (drawings: DrawingFile[], partNo: string) => {
  const list = drawings.filter((d) => d.partNo === partNo)
  const revs = [...new Set(list.map((d) => d.rev))].sort()
  const latest = revs[revs.length - 1]
  return { list, latest, files: list.filter((d) => d.rev === latest) }
}
/** 발주된 수량 (취소·반려 제외) — 프로젝트+Unit+품번 기준 */
export const orderedQty = (orders: PurchaseOrder[], projectNo: string, unitCode: string, partNo: string) =>
  orders.filter((o) => o.projectNo === projectNo && o.status !== '취소' && o.status !== '반려')
    .reduce((a, o) => a + o.lines.filter((l) => l.unitCode === unitCode && l.partNo === partNo).reduce((x, l) => x + l.qty, 0), 0)
