import type { LevelDef } from '../levels/types'
import { arcade } from './arcade'
import { desert } from './desert'
import { clocktower } from './clocktower'
import { diner } from './diner'
import { playroom } from './playroom'
import { seaside } from './seaside'
import { underground } from './underground'
import { village } from './village'
import type { Theme, ThemeId } from './types'

/** The places. A level without a theme is in the model shop (the After Hours look, built in render/scene.ts). */
export const THEMES: Record<ThemeId, Theme> = { seaside, desert, diner, arcade, village, playroom, clocktower, underground }

export function themeFor(level: LevelDef): Theme | null {
  return level.theme ? THEMES[level.theme] : null
}

export type { Theme, ThemeId } from './types'
