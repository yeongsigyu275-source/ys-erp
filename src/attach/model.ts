/**
 * 첨부파일(검사성적서·사진·보고서·영수증) 모델
 *
 * 데모에서는 브라우저 메모리에만 저장하지만, 구조는 Supabase에 그대로 옮길 수 있게 맞춰 두었습니다.
 *  - 파일 본문 → Supabase Storage 버킷 `attachments` 의 `storagePath` 위치
 *  - 메타 정보 → `attachments` 테이블 한 줄 (docs/supabase-attachments.sql 참고)
 * 화면 코드는 store.tsx 의 AttachAdapter 만 통해 저장·삭제하므로, 백엔드 연결 시 어댑터만 바꾸면 됩니다.
 */

/** 첨부가 붙는 업무 문서 종류 (= attachments.entity_type) */
export type AttachEntity = 'iqc' | 'fat' | 'ncr' | 'install' | 'as' | 'ecr' | 'eco' | 'expense'

export type FileKind = 'image' | 'pdf' | 'video' | 'excel' | 'word' | 'ppt' | 'cad' | 'etc'

/** 데모용 문서 미리보기 내용 (실제 운영에서는 파일 자체를 보여 줌) */
export interface DemoDoc {
  title: string
  meta: [string, string][]
  head?: string[]
  rows?: string[][]
  note?: string
  sign?: string[]
}

export interface Attachment {
  id: string
  entity: AttachEntity
  refId: string // 문서 번호 (예: NCR-26-021, RCV-…, 경비 id)
  category: string // 구분 (검사성적서, 불량 사진 …)
  fileName: string
  mime: string
  size: number
  uploadedAt: string
  uploadedBy: string
  storagePath: string // Storage 안의 경로: <entity>/<refId>/<id>_<파일명>
  url?: string // 화면 표시용 URL (데모: blob/data URL, 운영: 서명 URL)
  demo?: DemoDoc
  caption?: string // 샘플 사진에 그려 넣을 설명
}

export const BUCKET = 'attachments'
export const storagePath = (entity: AttachEntity, refId: string, id: string, fileName: string) => `${entity}/${refId}/${id}_${fileName.replace(/[^\w.\-가-힣]/g, '_')}`

export const ENTITY_LABEL: Record<AttachEntity, string> = {
  iqc: '수입검사', fat: 'FAT', ncr: '부적합(NCR)', install: '설치·시운전', as: 'A/S', ecr: 'ECR', eco: 'ECO', expense: '경비',
}

/** 문서 종류별 첨부 구분 */
export const CATEGORIES: Record<AttachEntity, string[]> = {
  iqc: ['검사성적서', '측정 사진', '공급사 성적서(CoC)'],
  fat: ['FAT 체크시트·보고서', '시험 사진·영상', '고객 입회 서명본'],
  ncr: ['불량 사진', '원인분석·대책(8D)', '재작업 확인'],
  install: ['시운전 보고서', '현장 사진', '고객 인수확인서'],
  as: ['서비스 리포트', '고장 부위 사진'],
  ecr: ['문제 사진', '도면 마크업', '영향 검토 자료'],
  eco: ['도면 마크업', '영향 검토 자료', '기타'],
  expense: ['영수증·세금계산서', '외주 견적서'],
}

export const ACCEPT = 'image/*,video/*,.pdf,.xls,.xlsx,.csv,.doc,.docx,.ppt,.pptx,.hwp,.dwg,.dxf,.step,.stp,.zip'
export const MAX_SIZE = 50 * 1024 * 1024

export function fileKind(name: string, mime = ''): FileKind {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'heic', 'svg'].includes(ext)) return 'image'
  if (mime.startsWith('video/') || ['mp4', 'mov', 'avi', 'webm'].includes(ext)) return 'video'
  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf'
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'excel'
  if (['doc', 'docx', 'hwp'].includes(ext)) return 'word'
  if (['ppt', 'pptx'].includes(ext)) return 'ppt'
  if (['dwg', 'dxf', 'step', 'stp'].includes(ext)) return 'cad'
  return 'etc'
}

export const KIND_LABEL: Record<FileKind, string> = { image: 'IMG', pdf: 'PDF', video: 'MP4', excel: 'XLS', word: 'DOC', ppt: 'PPT', cad: 'CAD', etc: 'FILE' }

export const fmtSize = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
