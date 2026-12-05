// Streaming ZIP writer (store method, no compression).
// WAV audio does not compress, so storing the bytes keeps the archive the same size
// while letting the download start on the first file instead of after the last one.
// Memory stays at a few files instead of the whole archive.

const encoder = new TextEncoder()

let CRC_TABLE: Uint32Array | null = null
function crcTable(): Uint32Array {
  if (CRC_TABLE) return CRC_TABLE
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  CRC_TABLE = t
  return t
}

export function crc32(data: Uint8Array): number {
  const t = crcTable()
  let c = 0xffffffff
  for (let i = 0; i < data.length; i++) c = t[(c ^ data[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function dosDateTime(d: Date): { time: number; date: number } {
  const time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((Math.floor(d.getSeconds() / 2)) & 31)
  const date = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31)
  return { time, date }
}

function localHeader(name: Uint8Array, crc: number, size: number, time: number, date: number): Uint8Array {
  const out = new Uint8Array(30 + name.length)
  const v = new DataView(out.buffer)
  v.setUint32(0, 0x04034b50, true)
  v.setUint16(4, 20, true) // version needed
  v.setUint16(6, 0x0800, true) // UTF-8 names
  v.setUint16(8, 0, true) // store
  v.setUint16(10, time, true)
  v.setUint16(12, date, true)
  v.setUint32(14, crc, true)
  v.setUint32(18, size, true)
  v.setUint32(22, size, true)
  v.setUint16(26, name.length, true)
  v.setUint16(28, 0, true)
  out.set(name, 30)
  return out
}

function centralHeader(name: Uint8Array, crc: number, size: number, time: number, date: number, offset: number): Uint8Array {
  const out = new Uint8Array(46 + name.length)
  const v = new DataView(out.buffer)
  v.setUint32(0, 0x02014b50, true)
  v.setUint16(4, 20, true) // version made by
  v.setUint16(6, 20, true) // version needed
  v.setUint16(8, 0x0800, true)
  v.setUint16(10, 0, true)
  v.setUint16(12, time, true)
  v.setUint16(14, date, true)
  v.setUint32(16, crc, true)
  v.setUint32(20, size, true)
  v.setUint32(24, size, true)
  v.setUint16(28, name.length, true)
  v.setUint16(30, 0, true) // extra
  v.setUint16(32, 0, true) // comment
  v.setUint16(34, 0, true) // disk
  v.setUint16(36, 0, true) // internal attrs
  v.setUint32(38, 0, true) // external attrs
  v.setUint32(42, offset, true)
  out.set(name, 46)
  return out
}

function endOfCentralDirectory(count: number, cdSize: number, cdOffset: number): Uint8Array {
  const out = new Uint8Array(22)
  const v = new DataView(out.buffer)
  v.setUint32(0, 0x06054b50, true)
  v.setUint16(4, 0, true)
  v.setUint16(6, 0, true)
  v.setUint16(8, count, true)
  v.setUint16(10, count, true)
  v.setUint32(12, cdSize, true)
  v.setUint32(16, cdOffset, true)
  v.setUint16(20, 0, true)
  return out
}

export type ZipItem = {
  name: string
  // Returns the file bytes, or null when the file is missing (it is skipped).
  get: () => Promise<Uint8Array | null>
}

/**
 * Builds a ZIP as a stream. Files are fetched ahead of time (bounded by `concurrency`)
 * and written in order, so the client receives the first file as soon as it is ready.
 */
export function buildZipStream(items: ZipItem[], opts?: { concurrency?: number; now?: Date }): ReadableStream<Uint8Array> {
  const concurrency = Math.max(1, opts?.concurrency ?? 6)
  const { time, date } = dosDateTime(opts?.now ?? new Date())

  async function* chunks(): AsyncGenerator<Uint8Array> {
    const central: Uint8Array[] = []
    let offset = 0
    let count = 0

    const pending = new Map<number, Promise<Uint8Array | null>>()
    let next = 0
    const launch = () => {
      while (pending.size < concurrency && next < items.length) {
        const i = next++
        pending.set(i, items[i].get().catch(() => null))
      }
    }
    launch()

    for (let i = 0; i < items.length; i++) {
      const data = await pending.get(i)!
      pending.delete(i)
      launch()
      if (!data) continue
      const name = encoder.encode(items[i].name)
      const crc = crc32(data)
      const lh = localHeader(name, crc, data.length, time, date)
      yield lh
      yield data
      central.push(centralHeader(name, crc, data.length, time, date, offset))
      offset += lh.length + data.length
      count++
    }

    const cdOffset = offset
    let cdSize = 0
    for (const c of central) {
      cdSize += c.length
      yield c
    }
    yield endOfCentralDirectory(count, cdSize, cdOffset)
  }

  const gen = chunks()
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await gen.next()
      if (done) controller.close()
      else controller.enqueue(value)
    },
  })
}
