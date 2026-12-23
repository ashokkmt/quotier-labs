import { createContext } from 'react'
import { desktop } from '@/services/desktop'

export type BuilderServices = typeof desktop
export const BuilderContext = createContext<BuilderServices>(desktop)
