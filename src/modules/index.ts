import type { ModuleDefinition } from '@/core/module';

import bible from './bible';
import gym from './gym';
import habits from './habits';
import meals from './meals';
import water from './water';

/**
 * Every module in the app, in Today-screen order.
 * To add one: copy src/modules/_template, then import and list it here.
 * This is the ONLY file that imports modules.
 */
export const modules: ModuleDefinition[] = [water, meals, habits, gym, bible];
