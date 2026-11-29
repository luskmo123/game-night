# Las Vegas Royale — Game Spec for Game Night

Put this file in the repo at `docs/las-vegas-royale.md`.

Build in phases. Each phase should be playable and pushed before starting the next.

---

## 1. Must-haves
- Add it as a new game in the existing Game Night hub, with its own distinct look: a neon Las Vegas strip at night.
- Dice rolls and card shuffles happen on the server.
- Each player's money total is hidden from the others; they only see how many money cards each player has.
- All tunable numbers (rewards, jackpot steps and so on) live in one CONFIG object.

## 2. Components (digital)

- **6 casinos**, numbered 1–6. Each casino matches a die face.
- **Dice per player:** 7 small dice + 1 **Biggy** (big die), 8 in total. The Biggy counts as **2 dice** for majority and ties. Use 5 player colours.
- **Money deck: 90 cards**, values in $1,000s:

  | Value | 30 | 40 | 50 | 60 | 70 | 80 | 90 | 100 |
  |---|---|---|---|---|---|---|---|---|
  | Count | 11 | 11 | 13 | 15 | 13 | 11 | 9 | 7 |

- **Chips:** each player gets 2 at the start of every round, and leftovers carry over. Each chip left at the end is worth $10,000.

---

## 3. Phase 1: base game ("Las Vegas")

### Setup (each round)
1. Shuffle the money deck. Deal 6 pairs of cards face up.
2. Sort the pairs by total value. The highest pair goes to casino 6, the next to casino 5, and so on, so the lowest pair is at casino 1. If two pairs have the same total, the pair with the higher single card goes to the higher casino.
3. Each player takes back all 8 dice and gets +2 chips.

### Turn
1. The current player presses **Roll**, and the server rolls all of that player's remaining dice.
2. The player then chooses **one** of:
   - **Place:** pick one number that was rolled. **All** dice showing that number (including the Biggy if it matches) go into the matching casino. You can't place only some of them. The other rolled dice return to the player's supply.
   - **Skip with a chip:** pay 1 chip and place nothing. All the dice go back to the supply.
3. Play passes clockwise to the next player who still has dice. A player with no dice is skipped. Near the end of a round, one player may take several turns in a row.

### Round end and payout
The round ends when nobody has dice left. Then each casino pays out separately:
1. Count each player's dice in the casino, with the Biggy counting as 2.
2. **Ties cancel:** every group of players with the *same* count is removed from that casino and wins nothing there.
3. The remaining players, from most dice down, take the cards from **highest to lowest**. With 2 cards, 1st place gets the higher card, 2nd place gets the lower card, and everyone else gets nothing.
4. Unclaimed cards go back to the bottom of the deck.

**Starting player for the next round:** the player who took the highest card at casino 6. If nobody won there, use casino 5, then 4, and so on. If nobody won anywhere, the next player clockwise starts.

### Game end
- After **3 rounds**, add $10,000 for each leftover chip. The most money wins.
- **Tie-break:** most money cards plus chips. If still tied, the tied players share the win.

### 2-player rule
At the start of each round, roll 8 dice for a **neutral** grey player and place them in the matching casinos. At payout the neutral player counts as a third player, so it can block players and create ties. Money it wins goes back to the deck.

### Phase 1 UI
- **Top:** a hexagonal "dice arena" in the centre, with the 6 casinos around it as neon signs. Each casino shows its 2 money cards and a stack of coloured dice per player, with the Biggy drawn larger and a count badge.
- **During a roll:** an animated dice tumble in the arena. Then the rolled dice are grouped by number, and hovering or tapping a group highlights its casino. Tapping a group places it; the "Skip (1 chip)" button skips.
- **Player bar:** name, colour, dice left, chips, and money-card count for each player. Your own total money is shown only to you.
- **Payout screen:** reveal one casino at a time. Tied players are crossed out, and the winners' cards fly to them.
- **Also:** a round counter (1/3), a game log, and a final ranking screen with Play again / Back to lobby for the host.
- It must work on phones.

### Phase 1 tests
- Unit tests for payout: ties cancelling (including 3 players tied), the Biggy counting as 2, only 1 winner left, and 0 winners.
- A bot simulation of 500 full games with 2–5 players. Check there are no stuck states, money is conserved (deck + casinos + players = 90 cards), and every game ends after 3 rounds.

---

## 4. Phase 2: Royale casino tiles (first 8)

### How tiles work
- At the start of each round, pick **3 tiles at random** from those enabled in `CONFIG.ENABLED_TILES`. Place one each next to casinos **1, 2 and 3**. Casinos 4–6 have no tile.
- **Placing dice in a casino with a tile activates that tile** for the player who placed them.
- **The bank:** all face-up money cards not used this round. Tile rewards are paid from the bank. When a payment needs change, the bank gives it, so store each player's money as a total plus a card count.
- **Black dice:** 2 extra dice used by some tiles. **Grey dice:** neutral dice used by some tiles.

### Phase 2 tiles
| Tile | When | Effect |
|---|---|---|
| **Jackpot** | On activation | Roll 2 black dice. If they total 7 or are a double, the player takes the current jackpot (starts at $30k) and it resets to $30k. Otherwise the jackpot rises one step: $30k → $40k → … → max $80k. |
| **Prime Time** | Before payout | The player who is about to win this casino (they have the clear majority here) rolls 2 black dice and may add none, one or both to the matching casinos. Those dice count as theirs at payout. |
| **High Five** | On activation | The first player to have **5 dice** in this casino (Biggy = 2) takes the High Five token. At payout, it's worth $100k. |
| **Bad Luck** | Before payout | Every player with the **fewest** dice here (0 counts, checked before ties are removed) pays $50k to the bank. A player who can't pay gives everything they have, with chips worth $10k each. |
| **Pay Day** | On activation | Count the casinos where you have at least 1 die and multiply by $10k. $10k or $20k is paid as 1 or 2 chips; $30k–$60k is paid as money from the bank. |
| **Block It!** | On activation | 9 grey dice start on the tile in clusters 1, 1, 2, 2, 3. The player moves one whole cluster into any casino. Grey dice count as a neutral player at payout, so they can block or tie. |
| **Double Down** | On activation | The player may move any of their dice from this casino onto the tile. At payout the tile pays like a casino: 1st place $60k, 2nd place $30k from the bank, ties cancel. Dice on the tile don't count for the casino itself. |
| **My Choice** | On activation | Roll 2 black dice and choose one result: **1** → +1 chip, **2** → +2 chips, **3** → +$30k, **4** → activate another tile in play, **5** → move one of your dice from any casino back to your supply, **6** → put one of your remaining dice on the tile's gold space (at payout, take it back plus $60k). |

**Tile UI:** a tile card next to its casino with an icon, name and a one-line effect, plus a tooltip with the full text. Tiles that need a choice open a small popup for the active player only. Everyone else sees "Momo is choosing…".

### Phase 2 tests
Unit-test each tile on its own, then run the 500-game bot simulation with all 8 tiles enabled.

---

## 5. Phase 3: remaining tiles (optional)

These need extra interaction or have values the summary didn't fully specify. Use the defaults in `CONFIG` and adjust after playtesting.

| Tile | Effect | Unclear values → default |
|---|---|---|
| **Lucky Punch** | The activating player secretly picks 1–3. The player on their left guesses the number. If the guess is wrong, the activator chooses 2 chips, $30k or $40k. If it's right, nothing happens. | none |
| **Fifty Fifty** | Roll 2 black dice and move the counter one step; the counter's step shows a reward. The player may stop and take that reward, or guess "higher or lower" and roll again. A wrong guess or rolling the same total again loses everything. | track `[0,10,20,30,40,50,60]`k |
| **Power Play** | If you alone have the majority here, take the Power Play token. On your next turn, instead of rolling, you may set one die to any number and place it (triggering that casino's tile). If there's no clear majority, the token returns. | none |
| **No Entry!** | Close any other casino: nobody can add or remove dice there, including tile effects. Then advance a reward track and take the reward. | track `[0, 1 chip, 30k, 0, 40k, 50k]` |
| **Knockout?** | Every opponent must put one remaining die into this tile's "bar" (max 2 per player). Dice in the bar don't count at payout. | none |
| **Handicap** | Setup: grey dice in casinos (1 each in 1–3, 2 each in 4–6). On activation, move one grey die from any casino onto the tile. Rewards by slot: 2nd → 1 chip, 3rd → $30k, 4th → reroll and place one die, or return one die. | 1st slot = nothing |
| **Black Box** | At payout, the player to the winner's left splits 6 hidden reward tokens into 2 piles (3+3, 4+2 or 5+1). The winner picks a pile without seeing it. | tokens `[2 chips, 40k, 60k, 80k, 100k, 0]`; pile = sum |
| **Nice Dice** | You may move a die you just placed onto the tile's slot that matches its number. If a die is already there, it goes back to its casino. At payout, each die on the tile earns that slot's reward. | slots 1–6 → `[1 chip, 2 chips, 30k, 40k, 50k, 60k]` |

---

## 6. Prompt to paste into Claude Code

```
Read docs/las-vegas-royale.md and build Phase 1 of Las Vegas Royale as a new game in this Game Night hub. Look at how the existing games are structured and follow the same pattern. Write the tests described in the spec, fix anything they find, then commit and push to GitHub.
```

Later:
```
Read docs/las-vegas-royale.md and build Phase 2 (the first 8 casino tiles). Test each tile, then commit and push.
```

---

## 7. Implementation notes (values confirmed from photos of the real tiles)

All 16 tile faces are built, on 8 double-sided tiles (A–H) like the box: two sides of one tile never appear in the same round.

| Tile | Values used |
|---|---|
| Lucky Punch (A1) | hidden 1 → 2 chips, 2 → $30k, 3 → $40k (if the guess is wrong) |
| Fifty Fifty (B2) | track $0 → 1 chip → $30k → $40k → $60k |
| No Entry! (E1) | ring after the start arrow: 2 chips → $30k → empty → 1 chip → arrow (nothing) |
| Handicap (F2) | setup 1 grey die in casinos 1–3, 2 in 4–6; groups 2 spaces → 1 chip, 3 → $30k, 4 → place a die as any number / take one back |
| Nice Dice (H1) | spaces 1 → 1 chip, 2 → 2 chips, 3 → $30k, 4 → $40k, 5 → $50k, 6 → $60k |
| Black Box (G1) | tokens 2 chips, $40k, $60k, $80k, $100k (rulebook text) and $0 (the rulebook picture shows $0 tokens) |

Everything is in `CONFIG` in `games/lasvegas.js`.

Checked against the official rulebook PDF (Ravensburger 2019): Handicap is optional, the Power Play token returns whenever
nobody has a clear majority in its casino, Nice Dice only takes an already-placed die from its own casino, Black Box tokens
lie face up on the tile, and the host may use 3–6 tiles per round (rulebook variant).
Not modelled: the bank is unlimited (in the box it is the leftover face-up cards, which in practice never run out).
Casino names follow the real board: 1 Miracle, 2 Kings, 3 Marina, 4 Plaza, 5 Cleopatra, 6 Sunset.
