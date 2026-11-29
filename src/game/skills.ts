import type { Topic } from './types';

/** The four primary interview skills. Each question topic belongs to exactly one. */
export type Skill = 'complexity' | 'data-structures' | 'algorithms' | 'problem-solving';

export const SKILLS: readonly Skill[] = ['complexity', 'data-structures', 'algorithms', 'problem-solving'];

export const SKILL_LABEL: Record<Skill, string> = {
  complexity: 'Complexity',
  'data-structures': 'Data structures',
  algorithms: 'Algorithms',
  'problem-solving': 'Problem solving',
};

const TOPIC_SKILL: Record<Topic, Skill> = {
  complexity: 'complexity',
  'data-structures': 'data-structures',
  patterns: 'algorithms',
  'code-trace': 'problem-solving',
  'bug-hunt': 'problem-solving',
  'edge-cases': 'problem-solving',
};

export function skillOf(topic: Topic): Skill {
  return TOPIC_SKILL[topic];
}
