import type { SkillCard } from '../schema';

export const materialUiCard: SkillCard = {
  id: 'material_ui',
  why: 'Admin panels and internal tools are often built on Material UI because the parts are ready.',
  proof: 'Screens you built with it, and how you changed the theme.',
  learnFirst: ['react'],
  steps: [
    { learn: 'Layout, buttons and forms', read: { title: 'Material UI: Getting started', url: 'https://mui.com/material-ui/getting-started/' } },
    { learn: 'Theme and dark mode', read: { title: 'Material UI: Getting started', url: 'https://mui.com/material-ui/getting-started/' } },
    { learn: 'Tables, dialogs and keyboard use' },
  ],
  easy: {
    title: 'Lab stock screen',
    make: 'A table of lab items with search, an add form and a low stock warning.',
    done: 'The whole screen works by keyboard and uses your own theme.',
  },
  harder: {
    title: 'Role based admin panel',
    make: 'List, detail and edit screens where some roles only see and others change.',
    done: 'A viewer cannot reach an edit screen by typing its address.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'mui/material-ui',
    url: 'https://github.com/mui/material-ui',
    start: 'Large project; start with its documentation.',
    later: true,
  },
  line: 'Built [N] screens in Material UI with a custom theme for [who]',
  evidence: ['The live screens or a short recording.', 'The theme file.'],
};
