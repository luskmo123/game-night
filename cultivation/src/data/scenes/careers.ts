// Every career action, for the hubs to show. Each action decides for itself where and when it appears.
import type { ChoiceDef } from '../../engine/core';
import { MORTAL_CAREER_ACTIONS } from './careers-mortal';
import { ROGUE_CAREER_ACTIONS } from './careers-rogue';
export const careerActions = (): ChoiceDef[] => [...MORTAL_CAREER_ACTIONS, ...ROGUE_CAREER_ACTIONS];
