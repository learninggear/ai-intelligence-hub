
const DB_NAME = 'ai-intelligence-hub'
const STORE = 'editions'
const VERSION = 1

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
export async function saveLocalEdition(publicationId, data, fileName) {
  const db = await openDb()
  const id = `${publicationId}:${data.date || data.edition || data.editionDate || fileName}`
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put({ id, publicationId, fileName, data, savedAt: new Date().toISOString() })
    tx.oncomplete = resolve
    tx.onerror = () => reject(tx.error)
  })
  db.close()
  return id
}
export async function getLocalEditions(publicationId) {
  const db = await openDb()
  const rows = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).getAll()
    req.onsuccess = () => resolve(req.result.filter(x => x.publicationId === publicationId))
    req.onerror = () => reject(req.error)
  })
  db.close()
  return rows.sort((a,b) => String(b.data.date || b.data.edition || b.data.editionDate).localeCompare(String(a.data.date || a.data.edition || a.data.editionDate)))
}
