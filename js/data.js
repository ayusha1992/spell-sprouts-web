/* Spell Sprouts — game content.
 * Each world has a guide character and a difficulty profile:
 *   ghost:  how many letters are pre-printed faintly in the slots (Infinity = whole word)
 *   decoys: extra wrong letter tiles mixed into the tray
 *   peek:   in the "Meet" phase the word is shown, then hidden before spelling (memory mode)
 */
window.SS_DATA = (function () {
  const worlds = [
    {
      id: 'orchard', name: 'Sunny Orchard', guide: 'pip', kind: 'Fruits',
      blurb: 'Short, sweet fruit words', colors: ['#FFE27A', '#FF9F1C'],
      ghost: Infinity, decoys: 0, peek: false,
      words: [
        { w: 'pear', say: 'a pear', fact: 'Pears ripen from the inside out!' },
        { w: 'kiwi', say: 'a kiwi', fact: 'A kiwi is fuzzy brown outside and bright green inside.' },
        { w: 'apple', say: 'an apple', fact: 'Apples float in water because they are full of air!' },
        { w: 'lemon', say: 'a lemon', fact: 'Lemons are so sour they make your face scrunch up!' },
        { w: 'mango', say: 'a mango', fact: 'Mangoes are called the king of fruits.' },
        { w: 'grape', say: 'a grape', fact: 'Grapes grow in bunches on long, twisty vines.' },
        { w: 'peach', say: 'a peach', fact: 'Peaches have soft, fuzzy skin like a teddy bear.' },
        { w: 'melon', say: 'a melon', fact: 'Melons grow on vines that crawl along the ground.' },
        { w: 'olive', say: 'an olive', fact: 'Olives grow on trees that can live for a thousand years!' },
      ],
    },
    {
      id: 'patch', name: 'Veggie Patch', guide: 'zuri', kind: 'Vegetables',
      blurb: 'Crunchy veggies from the garden', colors: ['#B8F28C', '#2BB673'],
      ghost: 1, decoys: 1, peek: false,
      words: [
        { w: 'corn', say: 'corn', fact: 'Every ear of corn has about 800 kernels!' },
        { w: 'peas', say: 'peas', fact: 'Peas grow in little green pods, like sleeping bags.' },
        { w: 'beans', say: 'beans', fact: 'Beans can climb up poles as they grow.' },
        { w: 'onion', say: 'an onion', fact: 'Cutting an onion can make grown-ups cry!' },
        { w: 'garlic', say: 'garlic', fact: 'One garlic bulb is made of lots of little cloves.' },
        { w: 'carrot', say: 'a carrot', fact: 'Carrots grow under the ground with leafy tops above.' },
        { w: 'potato', say: 'a potato', fact: 'Potatoes were the first vegetable grown in space!' },
        { w: 'ginger', say: 'ginger', fact: 'Ginger is a root that tastes warm and spicy.' },
        { w: 'pepper', say: 'a pepper', fact: 'Peppers can be green, red, yellow or orange.' },
      ],
    },
    {
      id: 'hills', name: 'Berry Hills', guide: 'leo', kind: 'Fruits',
      blurb: 'Longer fruit words — no peeking!', colors: ['#FFB3D1', '#E63E6D'],
      ghost: 0, decoys: 2, peek: true,
      words: [
        { w: 'banana', say: 'a banana', fact: 'Bananas grow in bunches called hands!' },
        { w: 'cherry', say: 'a cherry', fact: 'Cherries often grow in pairs, like twins.' },
        { w: 'orange', say: 'an orange', fact: 'An orange is both a fruit and a colour!' },
        { w: 'coconut', say: 'a coconut', fact: 'Coconuts can float across the sea to new islands.' },
        { w: 'blueberry', say: 'a blueberry', fact: 'Blueberries are one of the few blue foods in nature.' },
        { w: 'pineapple', say: 'a pineapple', fact: 'A pineapple takes about two years to grow!' },
        { w: 'strawberry', say: 'a strawberry', fact: 'Strawberries wear their seeds on the outside.' },
        { w: 'watermelon', say: 'a watermelon', fact: 'Watermelons are almost all water — so juicy!' },
      ],
    },
    {
      id: 'market', name: 'Market Master', guide: 'mira', kind: 'Fruits & Veggies',
      blurb: 'Tricky words for spelling champs', colors: ['#C7B8FF', '#6C4BF4'],
      ghost: 0, decoys: 3, peek: true,
      words: [
        { w: 'tomato', say: 'a tomato', fact: 'Surprise! A tomato is really a fruit.' },
        { w: 'lettuce', say: 'lettuce', fact: 'Lettuce is mostly water, so it is super crunchy.' },
        { w: 'avocado', say: 'an avocado', fact: 'Avocados have one big seed right in the middle.' },
        { w: 'mushroom', say: 'a mushroom', fact: 'Mushrooms are not plants — they are fungi!' },
        { w: 'broccoli', say: 'broccoli', fact: 'Broccoli looks like a tiny tree.' },
        { w: 'cucumber', say: 'a cucumber', fact: 'Cucumbers feel cool because they are full of water.' },
        { w: 'eggplant', say: 'an eggplant', fact: 'Some eggplants are white and look just like eggs!' },
      ],
    },
  ];

  // Phonics-style letter sounds, used when a parent picks "letter sounds" mode.
  const letterSounds = {
    a: 'ah', b: 'buh', c: 'kuh', d: 'duh', e: 'eh', f: 'fff', g: 'guh', h: 'huh', i: 'ih',
    j: 'juh', k: 'kuh', l: 'lll', m: 'mmm', n: 'nnn', o: 'oh', p: 'puh', q: 'kwuh', r: 'rrr',
    s: 'sss', t: 'tuh', u: 'uh', v: 'vvv', w: 'wuh', x: 'ks', y: 'yuh', z: 'zzz',
  };

  const badges = [
    { id: 'first', name: 'First Sprout', icon: 'seedling', desc: 'Spell your first word' },
    { id: 'orchard', name: 'Orchard Hero', icon: 'apple', desc: 'Finish Sunny Orchard' },
    { id: 'patch', name: 'Veggie Champ', icon: 'carrot', desc: 'Finish Veggie Patch' },
    { id: 'hills', name: 'Berry Boss', icon: 'strawberry', desc: 'Finish Berry Hills' },
    { id: 'market', name: 'Market Master', icon: 'basket', desc: 'Finish Market Master' },
    { id: 'perfect10', name: 'Perfect Speller', icon: 'star', desc: 'Get 3 stars on 10 words' },
    { id: 'streak3', name: 'Busy Bee', icon: 'trophy', desc: 'Play 3 days in a row' },
    { id: 'master', name: 'Fruit & Veggie Master', art: 'crown', desc: 'Finish every world' },
  ];

  // Daily play points. Each word costs wordCost when the child starts spelling it. When the free
  // points run out, a treasure chest (one rewarded ad) gives chestDiamonds; one diamond = one word.
  const economy = { dailyPoints: 1000, wordCost: 50, chestDiamonds: 3, maxChestsPerDay: 10, adSkipAfter: 5, adLength: 15 };

  const cheers = ['Amazing!', 'Super speller!', 'You did it!', 'Fantastic!', 'Hooray!', 'Brilliant!', 'Yummy work!'];
  const oops = ['Oops! Try again.', 'Not that one!', 'Almost! Try another.', 'Hmm, look again.'];

  const all = [];
  worlds.forEach((wd, wi) => wd.words.forEach((x, i) => { x.world = wd.id; x.wi = wi; x.i = i; all.push(x); }));

  return { worlds, letterSounds, badges, cheers, oops, all, economy };
})();
