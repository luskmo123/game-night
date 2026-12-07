// Death. Choices starting with "ui:" are handled by the UI (tomb, reload). There is no other ending.
import { defineScene } from '../../engine/core';

defineScene({
  id: 'death',
  choices: s => [
    { id: 'ui:reload', text: 'Return to the moment before (Dao Seeker)', style: 'special', show: s => s.mode === 'seeker', run: () => {} },
    { id: 'ui:points', text: 'Load a save point', style: 'special', run: () => {} },
    { id: 'ui:tomb', text: s.mode === 'seeker' ? 'Accept it. Close the coffin.' : 'Close the coffin', run: () => {} },
  ],
});
