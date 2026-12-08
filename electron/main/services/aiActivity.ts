import { EventEmitter } from 'node:events'

export const aiActivity = new EventEmitter()
let pending = 0

export function isAiRunning() {
  return pending > 0
}

export async function withAiActivity<T>(work: () => Promise<T>): Promise<T> {
  if (++pending === 1) aiActivity.emit('change', true)
  try {
    return await work()
  } finally {
    if (--pending === 0) aiActivity.emit('change', false)
  }
}
