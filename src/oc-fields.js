// Optional character profile fields.
// Shared by the wiki infobox (build.js + ui.js) and the compose form (ui.js).
// `key` is the frontmatter field name. `label` is shown in the form and infobox.
// Blank fields stay off the wiki page.

export const OC_FIELD_GROUPS = [
  {
    id: 'basics',
    title: 'Appearance & Basics',
    fields: [
      { key: 'date_of_birth', label: 'date of birth', placeholder: 'March 3' },
      { key: 'gender', label: 'gender', placeholder: 'Male' },
      { key: 'year', label: 'year', placeholder: '2nd year' },
      { key: 'height', label: 'height', placeholder: '180 cm' },
      { key: 'weight', label: 'weight', placeholder: '70 kg' },
      { key: 'hair', label: 'hair colour', placeholder: 'Black' },
      { key: 'eyes', label: 'eye colour', placeholder: 'Brown' },
      { key: 'skin', label: 'skin tone', placeholder: 'Warm brown' },
      { key: 'marks', label: 'distinguishing marks', placeholder: 'Scar on left eyebrow' },
      { key: 'voice / accent', label: 'voice / accent', placeholder: 'soft spoken / kansai accent' },
    ],
  },
  {
    id: 'home',
    title: 'Career & Background',
    fields: [
      { key: 'number', label: 'number', placeholder: '10' },
      { key: 'position', label: 'position', placeholder: 'Forward' },
      { key: 'element', label: 'element', placeholder: 'Wind' },
      { key: 'team', label: 'team', placeholder: 'Zero' },
      { key: 'homeplace', label: 'homeplace', placeholder: 'Shibuya, Tokyo' },
      { key: 'relationship_status', label: 'relationship status', placeholder: 'Single/Crushing/Taken/Complicated' },
      { key: 'languages', label: 'languages', placeholder: 'Japanese, English' },
    ],
  },
  {
    id: 'relationships',
    title: 'Relationships',
    fields: [
      { key: 'significant_other', label: 'significant other', placeholder: 'Name or none' },
      { key: 'children', label: 'children', placeholder: 'None' },
      { key: 'friends', label: 'friends', placeholder: 'Drakon' },
      { key: 'enemies', label: 'enemies', placeholder: 'Aiden' },
      { key: 'parents', label: 'parents', placeholder: 'Yin' },
      { key: 'other', label: 'other', placeholder: 'Other family or people' },
    ],
  },
  {
    id: 'personality',
    title: 'Personality',
    fields: [
      { key: 'hobbies', label: 'hobbies', placeholder: 'Reading, running' },
      { key: 'habits', label: 'habits', placeholder: 'Talking to himself' },
      { key: 'goals', label: 'goals', placeholder: 'To defeat Aiden' },
      { key: 'fears', label: 'fears', placeholder: 'Losing his friends' },
      { key: 'flaws', label: 'flaws', placeholder: 'Too stubborn' },
      { key: 'strengths', label: 'strengths', placeholder: 'Brave, kind' },
      { key: 'orientation', label: 'sexual orientation', placeholder: 'Straight' },
    ],
  },
];

export const OC_FIELDS = OC_FIELD_GROUPS.flatMap((group) => group.fields);
