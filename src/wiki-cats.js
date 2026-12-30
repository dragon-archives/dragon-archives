// Sections of the wiki. Characters use content/ocs/; misc pages use content/misc/
// and pick one of these categories (or write their own with "Others").
// `id` becomes the URL part: /wiki/<id>/.

export const WIKI_MISC_CATS = [
  {
    id: 'items',
    label: 'Items',
    blurb: 'Gear, artifacts, and other things the characters use.',
  },
  {
    id: 'locations',
    label: 'Locations',
    blurb: 'Places in the stories: schools, cities, and grounds.',
  },
  {
    id: 'systems',
    label: 'Systems',
    blurb: 'Rules, powers, and other systems that run the world.',
  },
];

// Label used when a misc page picks "Others" and leaves the text blank.
export const MISC_OTHER_LABEL = 'Others';
