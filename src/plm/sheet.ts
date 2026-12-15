// 엑셀형 BOM 입력: 붙여넣기 · 엑셀/CSV 파싱 · 검사 · 자동채번
import { PART_APPROVALS, PART_RULE, makePartNo, type BomLine, type PriceInfo, type Proc } from './model'

export const SHEET_COLS = [
  { key: 'level', label: '레벨', w: 52 },
  { key: 'partNo', label: '품번(도번)', w: 150 },
  { key: 'name', label: '품명', w: 150 },
  { key: 'spec', label: '규격/형번', w: 130 },
  { key: 'material', label: '재질', w: 80 },
  { key: 'surface', label: '표면처리', w: 100 },
  { key: 'qty', label: '수량', w: 56 },
  { key: 'uom', label: '단위', w: 52 },
  { key: 'proc', label: '조달구분', w: 72 },
  { key: 'maker', label: '메이커', w: 90 },
  { key: 'rev', label: 'REV', w: 48 },
  { key: 'approval', label: '승인상태', w: 78 },
  { key: 'limit', label: '한도수량', w: 64 },
  { key: 'insp', label: '검사구분', w: 70 },
  { key: 'note', label: '비고', w: 120 },
] as const
export type SheetKey = (typeof SHEET_COLS)[number]['key']
export type SheetRow = Record<SheetKey, string>
export const emptyRow = (): SheetRow => ({ level: '', partNo: '', name: '', spec: '', material: '', surface: '', qty: '', uom: 'EA', proc: '', maker: '', rev: 'A', note: '', approval: '', limit: '', insp: '' })
export const PROCS: Proc[] = ['조립', '가공', '구매', '소재']

const ALIAS: Record<string, SheetKey> = {
  레벨: 'level', level: 'level', lv: 'level', 수준: 'level',
  품번: 'partNo', 도번: 'partNo', '품번(도번)': 'partNo', partno: 'partNo', 'part no': 'partNo',
  품명: 'name', name: 'name', 규격: 'spec', 형번: 'spec', '규격/형번': 'spec', spec: 'spec',
  재질: 'material', material: 'material', 표면처리: 'surface', 수량: 'qty', qty: 'qty', 단위: 'uom', unit: 'uom',
  조달구분: 'proc', 구분: 'proc', 메이커: 'maker', maker: 'maker', rev: 'rev', 리비전: 'rev', 비고: 'note', note: 'note',
  승인상태: 'approval', 승인: 'approval', approval: 'approval', 한도수량: 'limit', 한도: 'limit', limit: 'limit', 검사구분: 'insp', 검사: 'insp', 수입검사: 'insp',
}

export const isEmpty = (r: SheetRow) => SHEET_COLS.every((c) => !r[c.key] || (c.key === 'uom' && r.uom === 'EA') || (c.key === 'rev' && r.rev === 'A'))

/** 엑셀에서 복사한 텍스트(TSV) → 2차원 배열 */
export const parseTsv = (text: string) => text.replace(/\r/g, '').replace(/\n$/, '').split('\n').map((l) => l.split('\t'))

export const parseCsv = (text: string) => {
  const rows: string[][] = []; let row: string[] = []; let cur = ''; let q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++ } else if (ch === '"') q = false; else cur += ch }
    else if (ch === '"') q = true
    else if (ch === ',') { row.push(cur); cur = '' }
    else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = '' }
    else if (ch !== '\r') cur += ch
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows
}

/** 표(머리글 포함 가능) → 시트 행. 머리글이 있으면 열 이름으로, 없으면 화면 열 순서로 매칭 */
export const tableToRows = (table: unknown[][]): SheetRow[] => {
  const cells = table.map((r) => r.map((v) => (v == null ? '' : String(v).trim())))
  const head = cells[0]?.map((h) => ALIAS[h.replace(/\s+/g, ' ').toLowerCase()] ?? ALIAS[h])
  const hasHead = head && head.filter(Boolean).length >= 2
  const order: (SheetKey | undefined)[] = hasHead ? head : SHEET_COLS.map((c) => c.key)
  return cells.slice(hasHead ? 1 : 0).filter((r) => r.some((v) => v)).map((r) => {
    const row = emptyRow()
    order.forEach((k, i) => { if (k && r[i] !== undefined) row[k] = r[i] })
    return normalize(row)
  })
}

export const normalize = (r: SheetRow): SheetRow => {
  const out = { ...r }
  out.level = out.level.replace(/[^0-9]/g, '')
  if (out.qty) out.qty = String(Number(String(out.qty).replace(/,/g, '')) || out.qty)
  const p = out.proc
  if (/가공|machin/i.test(p)) out.proc = '가공'
  else if (/구매|표준|purch/i.test(p)) out.proc = '구매'
  else if (/소재|원자재/i.test(p)) out.proc = '소재'
  else if (/조립|assy/i.test(p)) out.proc = '조립'
  if (!out.proc && out.partNo) out.proc = PART_RULE.test(out.partNo) ? (out.partNo.endsWith('000') ? '조립' : '가공') : '구매'
  const a = out.approval.replace(/\s/g, '')
  out.approval = /한도/.test(a) ? '한도승인' : /미승인|불가|대기/.test(a) ? '미승인' : /승인|ok/i.test(a) ? '승인' : a
  out.limit = out.limit ? String(Number(String(out.limit).replace(/,/g, '')) || out.limit) : ''
  out.insp = /전수/.test(out.insp) ? '전수' : /샘플|sample/i.test(out.insp) ? '샘플' : /무검사|생략|없음/.test(out.insp) ? '무검사' : out.insp
  if (!out.level && out.proc) out.level = out.proc === '조립' || out.proc === '소재' ? '3' : '4'
  return out
}

export type Errors = Record<number, Partial<Record<SheetKey, string>>>

export const validate = (rows: SheetRow[], projectNo: string, unitCode: string, otherUnitParts: Map<string, string>): Errors => {
  const err: Errors = {}
  const add = (i: number, k: SheetKey, m: string) => { err[i] = { ...err[i], [k]: m } }
  let parent = ''
  const seen = new Map<string, number>()
  rows.forEach((r, i) => {
    if (isEmpty(r)) return
    if (r.level !== '3' && r.level !== '4') add(i, 'level', '레벨은 3(Assy/부품) 또는 4(하위 부품)')
    if (r.level === '3') parent = r.partNo || `#${i}`
    if (r.level === '4' && !parent) add(i, 'level', '레벨 4 위에 레벨 3(Assy)이 있어야 합니다')
    if (!r.partNo) add(i, 'partNo', '품번 필수 (자동채번 사용 가능)')
    if (!r.name) add(i, 'name', '품명 필수')
    if (!(Number(r.qty) > 0)) add(i, 'qty', '수량은 0보다 커야 합니다')
    if (!PROCS.includes(r.proc as Proc)) add(i, 'proc', '조립/가공/구매/소재 중 선택')
    if ((r.proc === '가공' || r.proc === '조립') && r.partNo) {
      const m = PART_RULE.exec(r.partNo)
      if (!m) add(i, 'partNo', '품번 규칙: 프로젝트-Unit·Assy·순번 (예: 1248-0102020)')
      else if (m[1] !== projectNo || m[2] !== unitCode) add(i, 'partNo', `이 Unit의 품번은 ${projectNo}-${unitCode}로 시작해야 합니다`)
      const other = otherUnitParts.get(r.partNo)
      if (other) add(i, 'partNo', `${other}에서 이미 쓰는 품번`)
    }
    if (r.proc === '구매' && !r.maker) add(i, 'maker', '구매품은 메이커 필수')
    if (r.approval && !PART_APPROVALS.includes(r.approval as never)) add(i, 'approval', '승인/한도승인/미승인 중 입력 (빈 칸이면 기본값)')
    if (r.approval === '한도승인' && !(Number(r.limit) > 0)) add(i, 'limit', '한도승인은 한도수량 필수')
    if (r.insp && !['전수', '샘플', '무검사'].includes(r.insp)) add(i, 'insp', '전수/샘플/무검사 중 입력 (빈 칸이면 기본값)')
    const key = (r.level === '4' ? parent : unitCode) + '|' + r.partNo
    if (r.partNo && seen.has(key)) add(i, 'partNo', `${seen.get(key)! + 1}행과 중복`)
    else if (r.partNo) seen.set(key, i)
  })
  return err
}

/** 비어 있는 가공/조립 품번에 프로젝트-Unit-Assy-순번 부여 */
export const autoNumber = (rows: SheetRow[], projectNo: string, unitCode: string): SheetRow[] => {
  let assy = 0
  const used = new Set(rows.map((r) => r.partNo).filter(Boolean))
  rows.forEach((r) => { const m = PART_RULE.exec(r.partNo); if (m) assy = Math.max(assy, Number(m[3])) })
  let curAssy = 0; let seq = 0
  return rows.map((r) => {
    const out = { ...r }
    if (out.level === '3') {
      const m = PART_RULE.exec(out.partNo)
      if (m) { curAssy = Number(m[3]); seq = 0 }
      else if (!out.partNo && out.proc === '조립') { curAssy = ++assy; seq = 0; out.partNo = makePartNo(projectNo, unitCode, curAssy, 0) }
    }
    if (out.level === '4' && out.proc === '가공') {
      const m = PART_RULE.exec(out.partNo)
      if (m) seq = Math.max(seq, Number(m[4]))
      else if (!out.partNo && curAssy) {
        do { seq += 10 } while (used.has(makePartNo(projectNo, unitCode, curAssy, seq)))
        out.partNo = makePartNo(projectNo, unitCode, curAssy, seq); used.add(out.partNo)
      }
    }
    return out
  })
}

export const lineToRow = (l: BomLine, item?: PriceInfo): SheetRow => ({ level: String(l.level), partNo: l.partNo, name: l.name, spec: l.spec, material: l.material, surface: l.surface, qty: String(l.qty), uom: l.uom, proc: l.proc, maker: l.maker, rev: l.rev, note: l.note, approval: item?.approval ?? '', limit: item?.approval === '한도승인' ? String(item.limitQty) : '', insp: item?.insp ?? '' })

/** BOM 등록 양식: 승인상태·한도수량·검사구분 칸 포함. 빈 칸은 품번 형식·조달구분으로 기본값을 넣음 */
export const TEMPLATE_CSV = '\ufeff레벨,품번(도번),품명,규격/형번,재질,표면처리,수량,단위,조달구분,메이커,REV,승인상태,한도수량,검사구분,비고\n'
  + '3,,FRAME ASSY,,-,-,1,SET,조립,자체,A,,,,빈 품번은 자동채번\n'
  + '4,,BASE PLATE,,SS400,흑색 산화,1,EA,가공,자체설계,A,,,,승인상태 빈 칸 = 전용 가공품 미승인 / 검사 빈 칸 = 전수\n'
  + '4,,SIDE FRAME,,AL6061,아노다이징,2,EA,가공,자체설계,A,한도승인,2,전수,시작품 2개만 먼저 발주\n'
  + '4,MIS-SSEBZ15-300,LM 가이드,SSEBZ15-300,-,-,2,EA,구매,MISUMI,-,,,샘플,공용 구매품 빈 칸 = 승인\n'
  + '4,MIS-CBE5-10,볼트,CBE5-10,-,-,8,EA,구매,MISUMI,-,승인,,무검사,체결류\n'
