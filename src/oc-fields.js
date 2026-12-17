// Optional character profile fields.
// Shared by the wiki infobox (build.js + ui.js) and the compose form (ui.js).
// `key` is the frontmatter field name. `label` is shown in the form and infobox.
// Blank fields stay off the wiki page.

export const OC_FIELD_GROUPS = [
  {
    id: 'basics',
    title: 'appearance & basics',
    fields: [
      { key: 'date_of_birth', label: 'date of birth', placeholder: 'march 3' },
      { key: 'gender', label: 'gender', placeholder: 'male' },
      { key: 'height', label: 'height', placeholder: '180 cm' },
      { key: 'weight', label: 'weight', placeholder: '70 kg' },
      { key: 'build', label: 'build', placeholder: 'athletic' },
      { key: 'hair', label: 'hair colour', placeholder: 'black' },
      { key: 'eyes', label: 'eye colour', placeholder: 'brown' },
      { key: 'skin', label: 'skin tone', placeholder: 'warm brown' },
      { key: 'marks', label: 'distinguishing marks', placeholder: 'scar on left eyebrow' },
      { key: 'accent', label: 'accent', placeholder: 'soft japanese accent' },
    ],
  },
  {
    id: 'home',
    title: 'residence & background',
    fields: [
      { key: 'residence', label: 'residence', placeholder: 'shibuya, tokyo' },
      { key: 'relationship_status', label: 'relationship status', placeholder: 'single' },
      { key: 'social_status', label: 'social status', placeholder: 'middle class' },
      { key: 'languages', label: 'languages', placeholder: 'japanese, english' },
      { key: 'hometown', label: 'hometown', placeholder: 'kyoto' },
      { key: 'education', label: 'education', placeholder: 'high school' },
      { key: 'social_class', label: 'social class', placeholder: 'working class' },
    ],
  },
  {
    id: 'relationships',
    title: 'relationships',
    fields: [
      { key: 'significant_other', label: 'significant other', placeholder: 'name or none' },
      { key: 'children', label: 'children', placeholder: 'none' },
      { key: 'friends', label: 'friends', placeholder: 'rowan vale' },
      { key: 'enemies', label: 'enemies', placeholder: 'name' },
      { key: 'parents', label: 'parents', placeholder: 'names' },
      { key: 'other', label: 'other', placeholder: 'other family or people' },
    ],
  },
  {
    id: 'personality',
    title: 'personality',
    fields: [
      { key: 'hobbies', label: 'hobbies', placeholder: 'reading, running' },
      { key: 'habits', label: 'habits', placeholder: 'bites nails' },
      { key: 'religion', label: 'religion', placeholder: 'none' },
      { key: 'goals', label: 'goals', placeholder: 'to find the map' },
      { key: 'fears', label: 'fears', placeholder: 'losing his friends' },
      { key: 'flaws', label: 'flaws', placeholder: 'too stubborn' },
      { key: 'strengths', label: 'strengths', placeholder: 'brave, kind' },
      { key: 'orientation', label: 'sexual orientation', placeholder: 'straight' },
    ],
  },
];

export const OC_FIELDS = OC_FIELD_GROUPS.flatMap((group) => group.fields);
