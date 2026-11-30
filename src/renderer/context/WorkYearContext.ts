import { createContext, useContext } from 'react'
import { readWorkYearSettings, type WorkYearSettings } from '../utils/workYear'

export type WorkYear = WorkYearSettings & {
  available: boolean; ready: boolean; saving: boolean; error: string; years: number[]
  activeYear: number | undefined
  movementsFrom?: string
  update: (change: Partial<WorkYearSettings>) => Promise<void>
  reload: () => void
}
export const WorkYearContext = createContext<WorkYear>({ ...readWorkYearSettings(null), available: false, ready: true, saving: false, error: '', years: [], activeYear: undefined, update: async () => {}, reload: () => {} })
export const useWorkYear = () => useContext(WorkYearContext)
