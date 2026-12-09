/** English UI text of Typing Duel (catalog scope `typingDuel`). Stage 1 ships English only. */
export default {
  typingDuel: {
    title: 'Typing Duel',
    pitch: 'Type the saved word to strike the enemy with your avatar.',
    subtitle: 'Type the word',
    briefing: {
      objective: 'An enemy walks toward your avatar on the forest path. Every enemy shows one saved word or sentence. Type it right to strike the enemy down.',
      instructions: {
        read: { title: 'Read the word', description: 'The enemy shows a word with its meaning. A sentence shows one word at a time.' },
        type: {
          title: 'Type the letters',
          description:
            'Type only the underlined small letters with your keyboard. Capitals, spaces, digits, and punctuation need no input. A wrong letter shows the right word, and you type it again.',
        },
        tiles: { title: 'Or tap the tiles', description: 'On a touch screen, tap the letter tiles in order. There is no timer.' },
      },
      controls: { touch: { label: 'Tap', action: 'Tap the letter tiles' }, pointer: { label: 'Keyboard', action: 'Type the letters' } },
      learningPreview: 'Your words',
      tip: 'A wrong word moves the enemy one step closer. When it reaches your avatar, you lose one courage. You never lose the round.',
      start: 'Start the duel ⌨️',
    },
    hud: {
      place: 'The Forest Path',
      progress: 'Item {current}/{total}',
      courage: 'Courage {courage}/{max}',
      modeKeyboard: '⌨️ Keyboard',
      modeTouch: '👆 Tiles',
      switchHint: 'Switch your keyboard to English to type the word.',
      wrong: 'Not this letter. Look at the word and type it again.',
      combo: 'Combo!',
      setback: '-1 ❤',
      backspace: '⌫ Backspace',
      mute: 'Sound',
      muted: 'Sound muted',
      unmuted: 'Sound on',
      story: '📖 Story',
      rest: { title: 'Take a deep breath', text: 'Your avatar rests, and courage comes back.' },
      victory: { title: 'Victory!', text: 'You typed every saved word and sentence.' },
    },
  },
} as const;
