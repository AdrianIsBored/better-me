import { STORIES, type Story } from './stories';

export interface Series {
  id: string;
  title: string;
  stories: Story[];
}

const series = (id: string, title: string, storyIds: string[]): Series => ({
  id,
  title,
  stories: storyIds.flatMap((storyId) => STORIES.find((s) => s.id === storyId) ?? []),
});

/** Every story in exactly one series, New Testament first. This is the order they are suggested in. */
export const SERIES: Series[] = [
  series('beginnings', 'Birth and beginnings', ['birth-of-jesus', 'wise-men', 'baptism', 'temptation']),
  series('meeting-jesus', 'Meeting Jesus', ['fishermen', 'woman-at-well', 'zacchaeus']),
  series('miracles', 'Miracles', [
    'water-into-wine',
    'through-the-roof',
    'calming-the-storm',
    'five-thousand',
    'walking-on-water',
    'lazarus',
  ]),
  series('teaching', 'Parables and teaching', ['sermon-on-the-mount', 'good-samaritan', 'prodigal-son']),
  series('last-week', 'The last week', ['washing-feet', 'gethsemane', 'crucifixion', 'resurrection']),
  series('early-church', 'The early church', ['pentecost', 'road-to-damascus']),
  series('genesis', 'Stories from Genesis', ['creation', 'noah', 'call-of-abram', 'joseph']),
  series('courage', 'Courage and rescue', ['red-sea', 'david-goliath', 'daniel-lions', 'jonah']),
];

export const READING_ORDER: Story[] = SERIES.flatMap((s) => s.stories);

export const seriesOf = (storyId: string): Series | undefined =>
  SERIES.find((s) => s.stories.some((story) => story.id === storyId));

/** Where a story sits, e.g. "Miracles · 2 of 6". */
export function placeOf(storyId: string): string {
  const s = seriesOf(storyId);
  if (!s) return '';
  return `${s.title} · ${s.stories.findIndex((story) => story.id === storyId) + 1} of ${s.stories.length}`;
}
