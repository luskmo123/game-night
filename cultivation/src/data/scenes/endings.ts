// Death and the end of the written road. Choices starting with "ui:" are handled by the UI (title, tomb, reload).
import { defineScene } from '../../engine/core';
import { say } from '../../engine/state';

defineScene({
  id: 'death',
  choices: s => [
    { id: 'ui:reload', text: 'Return to the moment before (Dao Seeker)', style: 'special', show: s => s.mode === 'seeker', run: () => {} },
    { id: 'ui:tomb', text: s.mode === 'seeker' ? 'Accept it. Close the coffin.' : 'Close the coffin', run: () => {} },
  ],
});

defineScene({
  id: 'chapter.end',
  enter: s => {
    say(s, '— Here the written road ends, for now. —', 'sys');
    say(s, 'The next chapter, sect life, Qi Refining and the dangers of the Seven Peaks, is still being carved. Your save keeps this moment; when the road continues, so will you.', 'sys');
  },
  choices: () => [
    { id: 'ui:title', text: 'Save and return to the title screen', run: () => {} },
  ],
});
