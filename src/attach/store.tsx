import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { ME, TODAY } from '../plm/model'
import { BUCKET, MAX_SIZE, storagePath, type AttachEntity, type Attachment } from './model'
import { seedAttachments } from './seed'

/**
 * 저장소 어댑터: 데모는 브라우저 메모리(blob URL), 운영은 Supabase Storage.
 *
 * Supabase 연결 시 예시:
 *   upload: async (path, file) => {
 *     await supabase.storage.from(BUCKET).upload(path, file)
 *     const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)
 *     return data!.signedUrl
 *   }
 *   remove: (path) => supabase.storage.from(BUCKET).remove([path])
 * 메타 정보는 attachments 테이블에 insert/delete (docs/supabase-attachments.sql).
 */
export interface AttachAdapter {
  upload: (path: string, file: File) => Promise<string>
  remove: (path: string) => Promise<void>
}
const memoryAdapter: AttachAdapter = {
  upload: async (_path, file) => URL.createObjectURL(file),
  remove: async () => {},
}
void BUCKET

interface Ctx {
  all: Attachment[]
  list: (entity: AttachEntity, refId: string) => Attachment[]
  add: (entity: AttachEntity, refId: string, files: File[], category: string) => Promise<{ ok: number; skipped: string[] }>
  remove: (id: string) => void
  /** 등록 화면에서 임시 번호로 붙인 첨부를 실제 문서 번호로 옮김 */
  rebind: (entity: AttachEntity, fromId: string, toId: string) => void
  discard: (entity: AttachEntity, refId: string) => void
}
const AttachCtx = createContext<Ctx | null>(null)

let seq = 0
export function AttachProvider({ children, adapter = memoryAdapter }: { children: ReactNode; adapter?: AttachAdapter }) {
  const [all, setAll] = useState<Attachment[]>(seedAttachments)
  const list = useCallback((entity: AttachEntity, refId: string) => all.filter((a) => a.entity === entity && a.refId === refId), [all])
  const add = useCallback(async (entity: AttachEntity, refId: string, files: File[], category: string) => {
    const skipped: string[] = []
    const made: Attachment[] = []
    for (const f of files) {
      if (f.size > MAX_SIZE) { skipped.push(`${f.name} (50MB 초과)`); continue }
      const id = `f${Date.now().toString(36)}${++seq}`
      const path = storagePath(entity, refId, id, f.name)
      const url = await adapter.upload(path, f)
      made.push({ id, entity, refId, category, fileName: f.name, mime: f.type, size: f.size, uploadedAt: TODAY, uploadedBy: ME, storagePath: path, url })
    }
    setAll((a) => [...a, ...made])
    return { ok: made.length, skipped }
  }, [adapter])
  const remove = useCallback((id: string) => {
    setAll((a) => {
      const t = a.find((x) => x.id === id)
      if (t) { void adapter.remove(t.storagePath); if (t.url?.startsWith('blob:')) URL.revokeObjectURL(t.url) }
      return a.filter((x) => x.id !== id)
    })
  }, [adapter])
  const rebind = useCallback((entity: AttachEntity, fromId: string, toId: string) => {
    setAll((a) => a.map((x) => (x.entity === entity && x.refId === fromId ? { ...x, refId: toId, storagePath: storagePath(entity, toId, x.id, x.fileName) } : x)))
  }, [])
  const discard = useCallback((entity: AttachEntity, refId: string) => setAll((a) => a.filter((x) => !(x.entity === entity && x.refId === refId))), [])
  const v = useMemo(() => ({ all, list, add, remove, rebind, discard }), [all, list, add, remove, rebind, discard])
  return <AttachCtx.Provider value={v}>{children}</AttachCtx.Provider>
}

export function useAttach() {
  const c = useContext(AttachCtx)
  if (!c) throw new Error('AttachProvider 없음')
  return c
}
