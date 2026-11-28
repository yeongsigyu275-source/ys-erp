import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Row, Screen } from './types'
import { Icon } from './Icon'

// 검증된 범주형 팔레트 (고정 순서, 순환 금지) + 기타(회색)
const PALETTE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2']
const OTHER = '#a3abb8'
const MAX = PALETTE.length

const compact = (n: number) => {
  if (Math.abs(n) >= 1e8) return `${(n / 1e8).toFixed(1).replace(/\.0$/, '')}억`
  if (Math.abs(n) >= 1e4) return `${(n / 1e4).toFixed(1).replace(/\.0$/, '')}만`
  return n.toLocaleString('ko-KR')
}

interface Slice { name: string; value: number; color: string }

export default function ChartPanel({ screen, rows }: { screen: Screen; rows: Row[] }) {
  const [kind, setKind] = useState<'donut' | 'bar'>('donut')
  const [groupBy, setGroupBy] = useState(screen.chart.groupBy[0].field)
  const [metric, setMetric] = useState(screen.chart.metrics[0].field)
  const metricLabel = screen.chart.metrics.find((m) => m.field === metric)!.label
  const groupLabel = screen.chart.groupBy.find((g) => g.field === groupBy)!.label

  // 색은 항목(엔티티)에 고정: 전체 데이터 기준 순위로 슬롯 배정 → 필터가 바뀌어도 같은 항목은 같은 색
  const stableOrder = useMemo(() => {
    const t = new Map<string, number>()
    screen.rows.forEach((r) => { const k = String(r[groupBy]); t.set(k, (t.get(k) ?? 0) + (metric ? Number(r[metric]) || 0 : 1)) })
    return [...t.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)
  }, [screen, groupBy, metric])

  const slices = useMemo<Slice[]>(() => {
    const t = new Map<string, number>()
    rows.forEach((r) => { const k = String(r[groupBy]); t.set(k, (t.get(k) ?? 0) + (metric ? Number(r[metric]) || 0 : 1)) })
    const out: Slice[] = []; let other = 0
    t.forEach((v, k) => {
      const idx = stableOrder.indexOf(k)
      if (idx > -1 && idx < MAX) out.push({ name: k, value: v, color: PALETTE[idx] })
      else other += v
    })
    out.sort((a, b) => stableOrder.indexOf(a.name) - stableOrder.indexOf(b.name))
    if (other > 0) out.push({ name: '기타', value: other, color: OTHER })
    return out
  }, [rows, groupBy, metric, stableOrder])

  const total = slices.reduce((a, s) => a + s.value, 0)
  const barData = [...slices].sort((a, b) => (a.name === '기타' ? 1 : b.name === '기타' ? -1 : b.value - a.value))

  return (
    <div className="chart-panel">
      <div className="chart-controls">
        <label>기준
          <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>{screen.chart.groupBy.map((g) => <option key={g.field} value={g.field}>{g.label}</option>)}</select>
        </label>
        <label>값
          <select value={metric} onChange={(e) => setMetric(e.target.value)}>{screen.chart.metrics.map((m) => <option key={m.field} value={m.field}>{m.label}</option>)}</select>
        </label>
        <div className="toggle" role="group" aria-label="차트 형태">
          <button className={kind === 'donut' ? 'on' : ''} onClick={() => setKind('donut')}><Icon name="pie" />도넛형</button>
          <button className={kind === 'bar' ? 'on' : ''} onClick={() => setKind('bar')}><Icon name="bar" />막대형</button>
        </div>
      </div>

      {total === 0 ? <div className="empty">표시할 데이터가 없습니다.</div> : (
        <div className="chart-layout">
          <div className="chart-box">
            <div className="chart-title">{groupLabel}별 {metricLabel}</div>
            <ResponsiveContainer width="100%" height={360}>
              {kind === 'donut' ? (
                <PieChart>
                  <Pie data={slices} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="86%" paddingAngle={0.6} stroke="#fff" strokeWidth={2} isAnimationActive={false}>
                    {slices.map((s) => <Cell key={s.name} fill={s.color} />)}
                  </Pie>
                  <Tooltip formatter={(v) => [Number(v).toLocaleString('ko-KR'), metricLabel]} />
                  <text x="50%" y="47%" textAnchor="middle" className="donut-cap">합계</text>
                  <text x="50%" y="55%" textAnchor="middle" className="donut-val">{compact(total)}</text>
                </PieChart>
              ) : (
                <BarChart data={barData} layout="vertical" margin={{ left: 8, right: 56, top: 4, bottom: 4 }} barCategoryGap={6}>
                  <CartesianGrid horizontal={false} stroke="#edf0f5" />
                  <XAxis type="number" tickFormatter={compact} tick={{ fontSize: 12, fill: '#6b7585' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12, fill: '#3b4556' }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: '#f1f4f9' }} formatter={(v) => [Number(v).toLocaleString('ko-KR'), metricLabel]} />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={26} isAnimationActive={false} label={{ position: 'right', fontSize: 11.5, fill: '#3b4556', formatter: (v: unknown) => compact(Number(v)) }}>
                    {barData.map((s) => <Cell key={s.name} fill={s.color} />)}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
          <table className="legend-table">
            <thead><tr><th>{groupLabel}</th><th>{metricLabel}</th><th>비율</th></tr></thead>
            <tbody>
              {barData.map((s) => (
                <tr key={s.name}>
                  <td><i style={{ background: s.color }} />{s.name}</td>
                  <td className="r">{s.value.toLocaleString('ko-KR')}</td>
                  <td className="r">{((s.value / total) * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td>합계</td><td className="r">{total.toLocaleString('ko-KR')}</td><td className="r">100%</td></tr></tfoot>
          </table>
        </div>
      )}
    </div>
  )
}
