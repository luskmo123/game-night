// Death. "ui:tomb" is handled by the UI (the tomb, then the soul). There is no going back (update 056).
import { defineScene } from '../../engine/core';

defineScene({
  id: 'death',
  choices: s => [
    { id: 'ui:tomb', text: 'Close the coffin', run: () => {} },
  ],
});
