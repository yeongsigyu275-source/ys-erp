import { RECEIPTS } from '../ops/model'
import { storagePath, type Attachment, type AttachEntity, type DemoDoc } from './model'

/** 데모용 샘플 사진 (SVG를 그려서 data URL로 사용) */
type Scene = 'part' | 'defect' | 'machine' | 'site' | 'receipt' | 'markup'
export function samplePhoto(scene: Scene, caption: string, seed = 1): string {
  const r = (n: number) => ((seed * 9301 + n * 49297) % 233280) / 233280
  const w = 640, h = 420
  let body = ''
  if (scene === 'part' || scene === 'defect') {
    body = `<rect width="${w}" height="${h}" fill="url(#bg)"/>
<rect x="130" y="90" width="380" height="220" rx="6" fill="url(#metal)" stroke="#7b8594" stroke-width="2"/>
${[0, 1, 2, 3].map((i) => `<circle cx="${180 + i * 95}" cy="${150 + (i % 2) * 90}" r="16" fill="#3c4450" stroke="#9aa4b1" stroke-width="3"/>`).join('')}
<rect x="300" y="120" width="40" height="160" fill="#c9cfd8" opacity=".5"/>`
    if (scene === 'defect') body += `<ellipse cx="${275 + r(1) * 40}" cy="240" rx="52" ry="40" fill="none" stroke="#e02424" stroke-width="5"/>
<path d="M440 360 L330 265" stroke="#e02424" stroke-width="5" marker-end="url(#ar)"/><text x="446" y="372" fill="#e02424" font-size="22" font-weight="700">+0.4mm</text>`
  } else if (scene === 'machine' || scene === 'site') {
    body = `<rect width="${w}" height="${h}" fill="${scene === 'site' ? '#d9dee5' : '#e8ecf1'}"/>
${scene === 'site' ? `<rect y="300" width="${w}" height="120" fill="#a9b0ba"/><path d="M0 300 L${w} 300" stroke="#f2c230" stroke-width="8" stroke-dasharray="30 20"/>` : ''}
<rect x="120" y="80" width="400" height="230" fill="#f7f8fa" stroke="#5b6573" stroke-width="4"/>
<rect x="140" y="100" width="170" height="120" fill="#1d4f91" opacity=".85"/><rect x="330" y="100" width="170" height="120" fill="#9fb3cf"/>
<rect x="140" y="235" width="360" height="55" fill="#cfd5dd"/><circle cx="470" cy="262" r="14" fill="#2ea043"/><circle cx="430" cy="262" r="14" fill="#e3a008"/>
<rect x="130" y="310" width="20" height="40" fill="#5b6573"/><rect x="490" y="310" width="20" height="40" fill="#5b6573"/>`
  } else if (scene === 'receipt') {
    body = `<rect width="${w}" height="${h}" fill="#cfd4da"/><g transform="rotate(${-4 + r(2) * 8} 320 210)"><rect x="200" y="30" width="240" height="360" fill="#fff" stroke="#bbb"/>
${Array.from({ length: 11 }, (_, i) => `<rect x="220" y="${70 + i * 26}" width="${120 + r(i) * 80}" height="8" fill="#9aa3ad"/>`).join('')}
<rect x="220" y="350" width="200" height="14" fill="#333"/></g>`
  } else {
    body = `<rect width="${w}" height="${h}" fill="#fff"/><g stroke="#1f2937" stroke-width="2" fill="none"><rect x="90" y="70" width="460" height="250"/><circle cx="210" cy="190" r="40"/><path d="M90 130 H550 M300 70 V320"/></g>
<g stroke="#e02424" stroke-width="4" fill="none"><ellipse cx="420" cy="200" rx="70" ry="45"/></g><text x="380" y="285" fill="#e02424" font-size="20" font-weight="700">탭 위치 X=25 → 30</text>`
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#58606b"/><stop offset="1" stop-color="#2c323a"/></linearGradient>
<linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e4e8ee"/><stop offset=".5" stop-color="#aeb6c1"/><stop offset="1" stop-color="#d4d9e0"/></linearGradient>
<marker id="ar" markerWidth="10" markerHeight="10" refX="6" refY="5" orient="auto"><path d="M0 0 L10 5 L0 10z" fill="#e02424"/></marker></defs>
${body}
<rect y="${h - 34}" width="${w}" height="34" fill="rgba(0,0,0,.55)"/><text x="14" y="${h - 12}" fill="#fff" font-size="16" font-family="sans-serif">${caption}</text>
<text x="${w - 14}" y="${h - 12}" fill="#cbd5e1" font-size="12" text-anchor="end" font-family="sans-serif">데모용 샘플 이미지</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

let n = 0
const mk = (entity: AttachEntity, refId: string, category: string, fileName: string, size: number, uploadedAt: string, uploadedBy: string, extra: Partial<Attachment> = {}): Attachment => {
  const id = `seed-${++n}`
  const ext = fileName.split('.').pop()!.toLowerCase()
  const mime = ({ jpg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf', mp4: 'video/mp4', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' } as Record<string, string>)[ext] ?? 'application/octet-stream'
  return { id, entity, refId, category, fileName, mime, size, uploadedAt, uploadedBy, storagePath: storagePath(entity, refId, id, fileName), ...extra }
}
const photo = (scene: Scene, caption: string): Partial<Attachment> => ({ url: samplePhoto(scene, caption, ++n), caption })
const doc = (d: DemoDoc): Partial<Attachment> => ({ demo: d })

const iqcReport = (no: string, supplier: string, lines: { partNo: string; name: string; qty: number; defect: number }[], date: string): DemoDoc => ({
  title: '수입검사 성적서', meta: [['입고번호', no], ['공급사', supplier], ['검사일', date], ['검사자', '임지아']],
  head: ['품번', '품명', '입고', '검사 방법', '불량', '판정'],
  rows: lines.map((l) => [l.partNo, l.name, String(l.qty), '도면 치수 전수', String(l.defect), l.defect ? '불합격' : '합격']),
  sign: ['검사', '승인'],
})

export function seedAttachments(): Attachment[] {
  n = 0
  const out: Attachment[] = []
  // 수입검사: 검사 끝난 입고 건마다 성적서, 불량 건은 측정 사진·CoC
  RECEIPTS.filter((r) => r.inspectedAt).filter((r, i) => i < 4 || r.status === '부분합격').forEach((r) => {
    out.push(mk('iqc', r.no, '검사성적서', `수입검사성적서_${r.no}.xlsx`, 48200, r.inspectedAt!, r.inspector ?? '임지아', doc(iqcReport(r.no, r.supplier, r.lines, r.inspectedAt!))))
    if (r.status === '부분합격') {
      out.push(mk('iqc', r.no, '측정 사진', `측정_탭위치_${r.lines[0].partNo}.jpg`, 1840000, r.inspectedAt!, '임지아', photo('defect', `${r.lines[0].partNo} 탭 위치 측정`)))
      out.push(mk('iqc', r.no, '측정 사진', `측정_전경_${r.lines[0].partNo}.jpg`, 2120000, r.inspectedAt!, '임지아', photo('part', `${r.lines[0].partNo} 전경`)))
    }
    out.push(mk('iqc', r.no, '공급사 성적서(CoC)', `CoC_${r.supplier}_${r.poNo}.pdf`, 215000, r.date, r.supplier, doc({ title: '자재 성적서 (Certificate of Conformance)', meta: [['공급사', r.supplier], ['발주번호', r.poNo], ['납품일', r.date]], head: ['품번', '재질', '경도', '판정'], rows: r.lines.slice(0, 5).map((l) => [l.partNo, 'SS400', 'HB 130', '적합']), sign: ['공급사 품질책임'] })))
  })
  // FAT
  const fatDoc = (no: string, who: string): DemoDoc => ({ title: 'FAT 결과 보고서', meta: [['FAT 번호', no], ['고객 입회', who]], head: ['검사 항목', '기준', '측정', '판정'], rows: [['외관·도장', '이상 없음', '이상 없음', '합격'], ['비상정지 회로', '0.5s 이내', '0.21s', '합격'], ['사이클 타임', '4.0s 이하', '3.8s', '합격'], ['연속 운전', '4h 무정지', '4h', '합격']], sign: ['검사자', '고객 입회'] })
  ;[['FAT-1229-1', '2026-09-10', '박소영 수석'], ['FAT-1235-1', '2026-11-20', '문지호 책임']].forEach(([no, d, who]) => {
    out.push(mk('fat', no, 'FAT 체크시트·보고서', `FAT보고서_${no}.pdf`, 1320000, d, '임지아', doc(fatDoc(no, who))))
    out.push(mk('fat', no, '시험 사진·영상', `FAT_전경_${no}.jpg`, 2480000, d, '임지아', photo('machine', `${no} 설비 전경`)))
    out.push(mk('fat', no, '고객 입회 서명본', `FAT_입회서명_${no}.pdf`, 380000, d, '임지아', doc({ title: 'FAT 입회 확인서', meta: [['FAT 번호', no], ['입회자', who], ['일자', d]], note: '상기 설비의 출하 전 검사(FAT)에 입회하여 결과를 확인합니다.', sign: ['고객 입회자', '제작사 품질'] })))
  })
  out.push(mk('fat', 'FAT-1235-2', 'FAT 체크시트·보고서', 'FAT체크시트_1235_2호기.xlsx', 64000, '2026-12-11', '강하은', doc({ ...fatDoc('FAT-1235-2', '문지호 책임'), rows: [['사이클 타임', '4.0s 이하', '4.3s', '조건부'], ['비상정지 회로', '0.5s 이내', '0.19s', '합격']] })))
  out.push(mk('fat', 'FAT-1235-2', '시험 사진·영상', 'FAT_연속운전_1235_2호기.mp4', 38400000, '2026-12-11', '강하은', photo('machine', '연속 운전 시험 영상 (샘플)')))
  // NCR
  const rcv = RECEIPTS.find((r) => r.status === '부분합격')
  if (rcv) {
    out.push(mk('ncr', 'NCR-26-021', '불량 사진', `NCR-26-021_불량부위.jpg`, 1760000, rcv.inspectedAt!, '임지아', photo('defect', `${rcv.lines[0].partNo} 탭 위치 불량`)))
    out.push(mk('ncr', 'NCR-26-021', '원인분석·대책(8D)', 'NCR-26-021_8D보고서.docx', 186000, rcv.inspectedAt!, '임지아', doc({ title: '8D 보고서', meta: [['NCR', 'NCR-26-021'], ['공급사', rcv.supplier]], head: ['단계', '내용'], rows: [['D2 문제 기술', '탭 위치 도면 대비 +0.4mm'], ['D4 근본 원인', '가공 원점 설정 오류'], ['D5 시정 조치', '원점 재설정, 전수 재가공'], ['D7 재발 방지', '초품 검사 시 탭 위치 측정 추가']], sign: ['작성', '검토'] })))
  }
  out.push(mk('ncr', 'NCR-26-019', '불량 사진', 'NCR-26-019_혼마모.jpg', 2050000, '2026-11-21', '강하은', photo('defect', '용접 혼 표면 마모')))
  out.push(mk('ncr', 'NCR-26-019', '원인분석·대책(8D)', 'NCR-26-019_원인분석.pptx', 2400000, '2026-11-24', '강하은', doc({ title: '원인분석 및 대책', meta: [['NCR', 'NCR-26-019'], ['프로젝트', '1235']], head: ['구분', '내용'], rows: [['현상', '인장 시험 12% 편차'], ['원인', '혼 표면 거칠기 관리 미흡'], ['대책', '혼 교체, 연마 기준서 개정']] })))
  out.push(mk('ncr', 'NCR-26-019', '재작업 확인', 'NCR-26-019_교체후.jpg', 1980000, '2026-11-27', '강하은', photo('part', '혼 교체 후 표면 상태')))
  out.push(mk('ncr', 'NCR-26-022', '불량 사진', 'NCR-26-022_볼트간섭.jpg', 1650000, '2026-12-10', '한승우', photo('defect', '볼트 체결 간섭 부위')))
  // 설치·시운전
  out.push(mk('install', 'IN-1229-1', '시운전 보고서', '시운전보고서_1229_1호기.pdf', 1540000, '2026-10-07', '장태호', doc({ title: '시운전 보고서', meta: [['설치 번호', 'IN-1229-1'], ['현장', '충남 아산 탕정 A동'], ['기간', '2026-09-22 ~ 2026-10-08']], head: ['항목', '결과'], rows: [['유틸리티 연결', '완료'], ['단동 시운전', '이상 없음'], ['연속 운전 24h', '무정지'], ['고객 교육', '6명 이수']] })))
  out.push(mk('install', 'IN-1229-1', '현장 사진', '현장_반입_1229.jpg', 2900000, '2026-09-23', '장태호', photo('site', '1229 1호기 현장 반입')))
  out.push(mk('install', 'IN-1229-1', '현장 사진', '현장_설치완료_1229.jpg', 3100000, '2026-10-06', '장태호', photo('site', '1229 1호기 설치 완료')))
  out.push(mk('install', 'IN-1229-1', '고객 인수확인서', '인수확인서_1229_1호기.pdf', 420000, '2026-10-08', '장태호', doc({ title: '설비 인수 확인서', meta: [['설비', '1229 디스플레이 라미네이터 1호기'], ['인수일', '2026-10-08'], ['인수자', '박소영 수석 (유니온디스플레이)']], note: '상기 설비의 설치 및 시운전이 완료되었음을 확인하고 인수합니다.', sign: ['인수자', '설치 책임'] })))
  out.push(mk('install', 'IN-1235-1', '현장 사진', '현장_반입_1235.jpg', 2750000, '2026-12-03', '서민재', photo('site', '1235 1호기 현장 반입')))
  // A/S
  out.push(mk('as', 'AS-2611-004', '서비스 리포트', '서비스리포트_AS-2611-004.pdf', 310000, '2026-11-13', '장태호', doc({ title: '서비스 리포트', meta: [['A/S 번호', 'AS-2611-004'], ['고객', '유니온디스플레이'], ['방문일', '2026-11-13']], head: ['구분', '내용'], rows: [['증상', '필름 텐션 알람 간헐 발생'], ['원인', '텐션 센서 케이블 피복 손상'], ['조치', '케이블 교체, 파라미터 재설정']], sign: ['엔지니어', '고객 확인'] })))
  out.push(mk('as', 'AS-2611-004', '고장 부위 사진', 'AS-2611-004_센서케이블.jpg', 1420000, '2026-11-13', '장태호', photo('defect', '텐션 센서 케이블 손상')))
  out.push(mk('as', 'AS-2612-002', '고장 부위 사진', 'AS-2612-002_기포.jpg', 1380000, '2026-12-09', '유니온디스플레이', photo('defect', '라미네이팅 외곽 기포 (고객 촬영)')))
  // ECR / ECO
  out.push(mk('ecr', 'ECR-26-011', '문제 사진', 'ECR-26-011_벤딩간섭.jpg', 1520000, '2026-12-08', '한승우', photo('defect', '탭 위치 벤딩 라인 간섭')))
  out.push(mk('ecr', 'ECR-26-011', '도면 마크업', 'ECR-26-011_마크업.pdf', 640000, '2026-12-08', '한승우', photo('markup', '도면 마크업')))
  out.push(mk('ecr', 'ECR-26-013', '문제 사진', 'ECR-26-013_클램프.jpg', 1210000, '2026-12-11', '대성모빌리티', photo('part', '현 클램프 방식 (고객 제공)')))
  out.push(mk('eco', 'ECO-26-004', '도면 마크업', 'ECO-26-004_도면마크업.pdf', 720000, '2026-12-10', '이서연', photo('markup', 'ECO-26-004 변경 부위')))
  out.push(mk('eco', 'ECO-26-004', '영향 검토 자료', 'ECO-26-004_영향검토.xlsx', 52000, '2026-12-10', '이서연', doc({ title: '설계변경 영향 검토', meta: [['ECO', 'ECO-26-004'], ['대상', '로딩 Unit 브라켓']], head: ['항목', '영향', '조치'], rows: [['발주', '발주 1건 진행중', '발주 변경 요청'], ['재고', '없음', '-'], ['조립', 'WO-1251-02 작업중', '입고 후 조립']] })))
  // 경비 증빙
  ;([[2, '세금계산서_삼우전장.pdf', '영수증·세금계산서'], [2, '견적서_제어반_삼우전장.pdf', '외주 견적서'], [3, '운송비_영수증.jpg', '영수증·세금계산서'], [4, '출장비_정산.pdf', '영수증·세금계산서'], [6, '도장외주_견적서.pdf', '외주 견적서'], [7, '운송비_영수증_1235.jpg', '영수증·세금계산서'], [9, '세금계산서_프레임도장.pdf', '영수증·세금계산서']] as const).forEach(([id, f, c]) => {
    out.push(mk('expense', String(id), c, f, f.endsWith('jpg') ? 820000 : 145000, '2026-12-01', '경영지원', f.endsWith('jpg') ? photo('receipt', f.replace('.jpg', '')) : doc({ title: c === '외주 견적서' ? '견 적 서' : '세 금 계 산 서', meta: [['문서', f.replace('.pdf', '')]], head: ['품목', '수량', '금액'], rows: [['외주 가공·용역', '1식', '별첨']], sign: ['공급자'] })))
  })
  return out
}
