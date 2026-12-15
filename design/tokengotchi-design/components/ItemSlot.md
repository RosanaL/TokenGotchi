# ItemSlot

Use slots for the backpack, store, food and equipment (MCP tools).

- Show a 12×12 sprite at 4× inside a 72×88 slot. Put .tg-slot__qty in surface-200 over ink at the top right and .tg-slot__val below. K means 1,000 tokens.
- Hover uses surface-300 and a one-frame 4px hop. Selection adds a 4px candy-yellow inset. Disable .is-empty and outline it with a dashed track border.
- On drag, follow the pointer and show an open mouth. On drop, show a RewardPop such as +5,000 and fill the meter one cell at a time.
- Explain in the store that feeding allocates local budget. It cannot buy provider credit.
