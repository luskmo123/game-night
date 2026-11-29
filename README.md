# Game Night: multiplayer board game hub

Games: **The Gang** (co-op poker heist), **Coup** (bluffing), **Yacht Dice**, **Las Vegas Royale** (dice and casinos) and **Sitting Ducks** (shooting-gallery cards).

## Run locally
```
npm install
npm start
```
Then open http://localhost:3000

Run the tests with `npm test`.

## Project layout
```
server.js            shared: rooms, codes, join/reconnect, kick/leave
games/thegang.js     The Gang rules
games/poker.js       poker hand evaluator (used by The Gang)
games/coup.js        Coup rules
games/yacht.js       Yacht Dice rules
games/lasvegas.js    Las Vegas Royale rules (spec: docs/las-vegas-royale.md)
games/sittingducks.js Sitting Ducks rules
public/index.html    hub menu (pick a game / join by code)
public/thegang.html  The Gang UI
public/coup.html     Coup UI
public/yacht.html    Yacht Dice UI (+ yacht3d.js physics dice)
public/lasvegas.html Las Vegas Royale UI
public/sittingducks.html Sitting Ducks UI
tests/               node:test tests (npm test)
```

## Adding a new game
1. Create `games/<id>.js` exporting:
   `{ id, name, min, max, start(room), action(room, me, type, data), onRemove(room, pid), view(room, pid) }`
   - `start`: set up `room.gs` (the game state)
   - `action`: handle a move; return an error string to reject it
   - `view`: what one player is allowed to see (hide other players' secrets here!)
2. Register it in `server.js` → `GAMES`.
3. Create `public/<id>.html` with its own UI. Copy the connection code from `coup.html` (the `enter()` function and `socket.on('state')`) and send moves with `socket.emit('action', { type, ... })`.
4. Add a card for it on `public/index.html` linking to `/<id>.html?create`.
