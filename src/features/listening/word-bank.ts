import type { WordSceneSpec } from './WordScene'

export type WordQuestion = { prompt: string; scene?: WordSceneSpec; imageChoices?: WordSceneSpec[]; choices: string[]; answer: number; explanation: string }
export type WordMatching = { words: string[]; scenes: WordSceneSpec[] }
export type WordPractice = { id: string; word: string; meaning: string; group: string; questions: WordQuestion[]; matching?: WordMatching }
export function wordQuestionCount(practice: WordPractice) { return practice.questions.length + (practice.matching ? 1 : 0) }
export function matchingCorrect(question: WordMatching, matches: number[] = []) {
  return question.words.every((word, i) => question.scenes[matches[i]]?.relation === word)
}
function position(prompt: string, scene: WordSceneSpec, choices: string[], explanation: string): WordQuestion {
  return { prompt, scene, choices, answer: choices.indexOf(scene.relation), explanation }
}
function picture(prompt: string, scenes: WordSceneSpec[], answer: number, explanation: string): WordQuestion {
  return { prompt, imageChoices: scenes, choices: scenes.map((_, i) => String.fromCharCode(65 + i)), answer, explanation }
}
function ownership(prompt: string, choices: string[], correct: string, explanation: string): WordQuestion {
  return { prompt, choices, answer: choices.indexOf(correct), explanation }
}
export const WORD_PRACTICES: WordPractice[] = [
  { id:'position', word:'in / on / under', meaning:'看图辨别位置', group:'位置词', matching:{
    words:['in','on','under'],
    scenes:[
      {object:'ball',place:'table',relation:'under',label:'球在桌子下面'},
      {object:'bear',place:'box',relation:'in',label:'小熊在盒子里面'},
      {object:'apple',place:'book',relation:'on',label:'苹果在书本上面'},
    ],
  }, questions:[
    position('The teddy bear is ___ the box.', {object:'bear',place:'box',relation:'in',label:'小熊坐在打开的盒子里面'}, ['on','in','under'], '小熊在盒子里面，用 in。'),
    position('The ball is ___ the table.', {object:'ball',place:'table',relation:'under',label:'球在桌子下面的地面上'}, ['in','on','under'], '球在桌子下面，用 under。'),
    position('The apple is ___ the book.', {object:'apple',place:'book',relation:'on',label:'苹果放在书本上面'}, ['on','under','in'], '苹果在书本上面，用 on。'),
    position('The ball is ___ the box.', {object:'ball',place:'box',relation:'in',label:'球在打开的盒子里面'}, ['under','on','in'], '球在盒子里面，用 in。'),
    position('The teddy bear is ___ the chair.', {object:'bear',place:'chair',relation:'on',label:'小熊坐在椅子座面上'}, ['under','on','in'], '小熊坐在椅子上，用 on。'),
    position('The apple is ___ the chair.', {object:'apple',place:'chair',relation:'under',label:'苹果在椅子座面下面的地面上'}, ['under','in','on'], '苹果在椅子下面，用 under。'),
    position('The teddy bear is ___ the table.', {object:'bear',place:'table',relation:'under',label:'小熊坐在桌子下面的地面上'}, ['on','under','in'], '小熊在桌子下面，用 under。'),
    position('The ball is ___ the table.', {object:'ball',place:'table',relation:'on',label:'球放在桌面上'}, ['in','under','on'], '球在桌面上，用 on。'),
    position('The apple is ___ the basket.', {object:'apple',place:'basket',relation:'in',label:'苹果放在篮子里面'}, ['in','under','on'], '苹果在篮子里面，用 in。'),
    picture('The ball is on the table.', [
      {object:'ball',place:'table',relation:'under',label:'球在桌子下面'},
      {object:'ball',place:'table',relation:'on',label:'球在桌子上面'},
      {object:'ball',place:'box',relation:'in',label:'球在盒子里面'},
    ], 1, 'on 表示在物体上面，球在桌面上。'),
    picture('The teddy bear is in the box.', [
      {object:'bear',place:'chair',relation:'on',label:'小熊在椅子上面'},
      {object:'bear',place:'table',relation:'under',label:'小熊在桌子下面'},
      {object:'bear',place:'box',relation:'in',label:'小熊在盒子里面'},
    ], 2, 'in 表示在物体里面，小熊在盒子里。'),
    picture('The apple is under the chair.', [
      {object:'apple',place:'chair',relation:'under',label:'苹果在椅子下面'},
      {object:'apple',place:'chair',relation:'on',label:'苹果在椅子上面'},
      {object:'apple',place:'basket',relation:'in',label:'苹果在篮子里面'},
    ], 0, 'under 表示在物体下面，苹果在椅子下面。'),
  ]},
  { id:'ownership', word:'my / your / her / his', meaning:'读句子，辨别物品属于谁', group:'物主词', questions:[
    ownership('I am Amy. I have a bag. This is ___ bag.', ['your','his','my','her'], 'my', 'I 是“我”，自己的书包用 my bag。'),
    ownership('Andy: Amy, you have a red pen. Is this ___ pen?', ['your','my','her','his'], 'your', 'Andy 正在问 Amy，面对“你”说 your pen。'),
    ownership('Amy has a doll. It is ___ doll.', ['my','his','her','your'], 'her', 'Amy 是女孩，她的玩偶用 her doll。'),
    ownership('Ben has a ball. It is ___ ball.', ['her','his','your','my'], 'his', 'Ben 是男孩，他的球用 his ball。'),
    ownership('You have a new book. I like ___ book.', ['my','her','his','your'], 'your', 'You 是“你”，你的书用 your book。'),
    ownership('Lily is a girl. ___ bag is pink.', ['Her','His','My','Your'], 'Her', 'Lily 是女孩，她的书包用 her bag。'),
    ownership('I have a toy car. It is ___ car.', ['his','my','your','her'], 'my', 'I have 表示“我有”，我的车用 my car。'),
    ownership('Tom is a boy. ___ pencil is blue.', ['Your','My','His','Her'], 'His', 'Tom 是男孩，他的铅笔用 his pencil。'),
  ]},
]
