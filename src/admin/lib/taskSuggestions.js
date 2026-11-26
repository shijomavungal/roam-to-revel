import { KIND_TO_CATEGORY } from './constants';

export function draftRevision(itinerary) {
  if (!itinerary?.revisions?.length) return null;
  return [...itinerary.revisions].reverse().find((rev) => !rev.locked) || null;
}

export function lockedRevision(itinerary) {
  if (!itinerary?.revisions?.length) return null;
  return [...itinerary.revisions].reverse().find((rev) => rev.locked && rev.approvalStatus === 'Approved') || null;
}

export function currentRevision(itinerary) {
  return draftRevision(itinerary) || lockedRevision(itinerary) || itinerary?.revisions?.at(-1) || null;
}

export function suggestTasks(itinerary) {
  const revision = lockedRevision(itinerary) || currentRevision(itinerary);
  if (!revision) return [];
  const suggestions = [];
  revision.days.forEach((day) => {
    day.blocks.forEach((block) => {
      const category = KIND_TO_CATEGORY[block.kind];
      if (!category) return;
      suggestions.push({
        key: block.id,
        name: `${category.replace(' Booking', '').replace(' Ticket', '')} — ${block.title}`,
        category,
        description: [day.title, block.detail].filter(Boolean).join(' · '),
        travelDate: day.date,
        inclusion: block.inclusion,
        selected: block.inclusion === 'included',
        sourceTitle: block.title,
      });
    });
  });
  suggestions.push({
    key: 'documents',
    name: 'Supporting Document Collection',
    category: 'Supporting Document Collection',
    description: 'Collect passports, visas and any traveller documents required for this booking.',
    travelDate: revision.days[0]?.date || '',
    inclusion: 'included',
    selected: true,
    sourceTitle: 'Documents',
  });
  return suggestions;
}
