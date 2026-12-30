import type { WordSceneSpec } from './WordScene'

export type WordPerson = 'Andy' | 'Amy'
export type WordObject = 'bag' | 'pencil' | 'car'
export type OwnerChoice = { person: WordPerson; object: WordObject }
export type DialogueTurn = { speaker: WordPerson; text: string }
export type WordContextArt = { kind:'scene'; scene:WordSceneSpec } | { kind:'person'; person:WordPerson } | { kind:'toy'; object:WordSceneSpec['object'] }
export type WordQuestion = { audioKey?: string; questionWord?: boolean; context?: boolean; contextArt?: WordContextArt; listenOnly?: boolean; ownerChoices?: OwnerChoice[]; speaker?: WordPerson; dialogue?: DialogueTurn[]; prompt: string; scene?: WordSceneSpec; imageChoices?: WordSceneSpec[]; choices: string[]; answer: number; explanation: string }
export type WordMatching = { words: string[]; scenes: WordSceneSpec[]; worksheet?: {image:string; labels:string[]; answers:number[]}; colouring?: boolean }
export function matchingComplete(q:WordMatching,m:number[]=[]){return q.colouring ? m.some(v=>v>0) : q.words.every((_,i)=>Number.isInteger(m[i])&&m[i]>=0&&m[i]<(q.worksheet?.labels.length??q.scenes.length)) && new Set(q.words.map((_,i)=>m[i])).size===q.words.length}
export function matchingPairs(q:WordMatching){return q.words.map((w,i)=>w+' — '+(q.worksheet?q.worksheet.labels[q.worksheet.answers[i]]:q.scenes.find(s=>s.relation===w)?.label)).join('；')}
export type WordPractice = { id: string; word: string; meaning: string; group: string; questions: WordQuestion[]; matching?: WordMatching }
export function wordQuestionCount(practice: WordPractice) { return practice.questions.length + (practice.matching ? 1 : 0) }
export function matchingCorrect(question: WordMatching, matches: number[] = []) {
  if(question.colouring) return colourPathCorrect(matches)
  return question.worksheet ? question.worksheet.answers.every((answer,i)=>matches[i]===answer) : question.words.every((word, i) => question.scenes[matches[i]]?.relation === word)
}
function position(prompt: string, scene: WordSceneSpec, choices: string[], explanation: string): WordQuestion {
  return { prompt, scene, choices, answer: choices.indexOf(scene.relation), explanation }
}
function picture(prompt: string, scenes: WordSceneSpec[], answer: number, explanation: string, audioKey?: string): WordQuestion {
  return { prompt, audioKey, imageChoices: scenes, choices: scenes.map((_, i) => String.fromCharCode(65 + i)), answer, explanation }
}
const positionListeningScenes: WordSceneSpec[] = [
  {object:'bear',place:'table',relation:'on',label:'小熊在桌子上面'},
  {object:'doll',place:'box',relation:'in',label:'洋娃娃在箱子里面'},
  {object:'car',place:'table',relation:'under',label:'小汽车在桌子下面'},
  {object:'bear',place:'box',relation:'in',label:'小熊在箱子里面'},
  {object:'doll',place:'chair',relation:'under',label:'洋娃娃在椅子下面'},
  {object:'car',place:'chair',relation:'on',label:'小汽车在椅子上面'},
  {object:'bear',place:'chair',relation:'under',label:'小熊在椅子下面'},
  {object:'doll',place:'table',relation:'on',label:'洋娃娃在桌子上面'},
  {object:'car',place:'box',relation:'in',label:'小汽车在箱子里面'},
]
function listenPicture(prompt: string, target: number, explanation: string, offset: number): WordQuestion {
  const scenes = [...positionListeningScenes.slice(offset), ...positionListeningScenes.slice(0, offset)]
  return { ...picture(prompt, scenes, (target - offset + scenes.length) % scenes.length, explanation), listenOnly: true }
}
function ownership(prompt: string, choices: string[], correct: string, explanation: string): WordQuestion {
  return { prompt, choices, answer: choices.indexOf(correct), explanation }
}
function findOwner(prompt: string, object: WordObject, people: WordPerson[], correct: WordPerson, explanation: string, speaker?: WordPerson): WordQuestion {
  return { prompt, speaker, ownerChoices: people.map(person=>({person,object})), choices: people, answer: people.indexOf(correct), explanation }
}
function dialogue(turns: DialogueTurn[], choices: string[], correct: string, explanation: string): WordQuestion {
  return { prompt: turns.map(t=>t.speaker+': '+t.text).join(' '), dialogue: turns, choices, answer: choices.indexOf(correct), explanation }
}
export const colourRows=[['can','an','can',"Here's",'like'],["Here's",'the','my','do','my',"I'm"],['my',"Here's",'have','can','and'],['one','can','little','you',"Here's",'my']]
export const colourCells=colourRows.flatMap((row,r)=>row.map((word,c)=>({word,r,c,x:(r%2===0?318:264)+c*109,y:773+r*80+(r>=2?10:0)})))
export function colourPathCorrect(m:number[]){
 const painted=colourCells.map((_,i)=>i).filter(i=>m[i]>0)
 const order=['can',"Here's",'my']
 if(!painted.includes(0)||!painted.includes(21)||painted.length<3)return false
 function walk(i:number,seen:Set<number>):boolean{
  if(i===21)return seen.size===painted.length
  const a=colourCells[i]
  for(const j of painted){if(seen.has(j))continue;const z=colourCells[j];if(z.word!==order[seen.size%3])continue
   if(!((a.r===z.r&&Math.abs(a.c-z.c)===1)||(Math.abs(a.r-z.r)===1&&Math.abs(a.x-z.x)<60)))continue
   const next=new Set(seen);next.add(j);if(walk(j,next))return true
  }return false
 }
 return painted.every(i=>order.includes(colourCells[i].word))&&walk(0,new Set([0]))
}
export const HOMEWORK_PRACTICES: WordPractice[] = [
  {id:'day8-colour',word:'Day 8 · Read and colour',group:'教材涂色',meaning:'第90页 · 单词迷宫',questions:[],matching:{words:colourCells.map(c=>c.word),scenes:[],colouring:true}},
  {id:'animals-unit6',word:'Animals · I can jump',group:'教材连线',meaning:'Unit 6 · 第85页',questions:[],matching:{words:['It is a lion. It can run.','It is a rabbit. It can run and jump.','It is a dog. It can run.','It is a kangaroo. It can jump.','It is an elephant. It can walk.'],scenes:[],worksheet:{image:'/assets/listening/worksheets/unit6-page85.jpeg',labels:['elephant','rabbit','dog','lion','kangaroo'],answers:[3,1,2,4,0]}}},
 ]
export const WORD_PRACTICES: WordPractice[] = [
  {
  "id": "question-words",
  "word": "where / who / what",
  "meaning": "听懂提问",
  "group": "疑问词",
  "questions": [
    {
      "prompt": "Where",
      "choices": [
        "谁",
        "在哪里",
        "什么"
      ],
      "answer": 1,
      "explanation": "Where 问地点或位置：在哪里？",
      "questionWord": true
    },
    {
      "prompt": "Who",
      "choices": [
        "谁",
        "什么",
        "在哪里"
      ],
      "answer": 0,
      "explanation": "Who 问人物：谁？",
      "questionWord": true
    },
    {
      "prompt": "What",
      "choices": [
        "在哪里",
        "谁",
        "什么"
      ],
      "answer": 2,
      "explanation": "What 问事物：什么？",
      "questionWord": true
    },
    {
      "prompt": "Where is my bag?",
      "choices": [
        "我的书包是什么？",
        "我的书包在哪里？",
        "谁有书包？"
      ],
      "answer": 1,
      "explanation": "Where is my bag? 是在问书包的位置。",
      "questionWord": true
    },
    {
      "prompt": "Who is she?",
      "choices": [
        "她在哪里？",
        "这是什么？",
        "她是谁？"
      ],
      "answer": 2,
      "explanation": "Who is she? 她是谁？",
      "questionWord": true
    },
    {
      "prompt": "What is this?",
      "choices": [
        "这是什么？",
        "这在哪里？",
        "这是谁？"
      ],
      "answer": 0,
      "explanation": "What is this? 这是什么？",
      "questionWord": true
    },
    {
      "prompt": "___ is the ball?\nIt's in the box.",
      "choices": [
        "Who",
        "What",
        "Where"
      ],
      "answer": 2,
      "explanation": "回答是 in the box（在盒子里），所以问位置用 Where。",
      "questionWord": true,
      "context": true,
      "contextArt": {"kind":"scene","scene":{"object":"ball","place":"box","relation":"in","label":"球在盒子里面"}}
    },
    {
      "prompt": "___ is he?\nHe's Andy.",
      "choices": [
        "Who",
        "Where",
        "What"
      ],
      "answer": 0,
      "explanation": "回答是 Andy（人名），所以问谁用 Who。",
      "questionWord": true,
      "context": true,
      "contextArt": {"kind":"person","person":"Andy"}
    },
    {
      "prompt": "___ is it?\nIt's a car.",
      "choices": [
        "Where",
        "What",
        "Who"
      ],
      "answer": 1,
      "explanation": "回答是 a car（一辆小汽车），所以问是什么用 What。",
      "questionWord": true,
      "context": true,
      "contextArt": {"kind":"toy","object":"car"}
    }
  ]
},
  { id:'position', word:'in / on / under', meaning:'看图辨别位置', group:'位置词', matching:{
    words:['in','on','under'],
    scenes:[
      {object:'ball',place:'table',relation:'under',label:'球在桌子下面'},
      {object:'bear',place:'box',relation:'in',label:'小熊在盒子里面'},
      {object:'apple',place:'book',relation:'on',label:'苹果在书本上面'},
    ],
  }, questions:[
    picture('The ball is on the table.', [
      {object:'ball',place:'table',relation:'under',label:'球在桌子下面'},
      {object:'ball',place:'table',relation:'on',label:'球在桌子上面'},
      {object:'ball',place:'box',relation:'in',label:'球在盒子里面'},
    ], 1, 'on 表示在物体上面，球在桌面上。', 'word-position-picture-ball-on-table'),
    picture('The teddy bear is in the box.', [
      {object:'bear',place:'chair',relation:'on',label:'小熊在椅子上面'},
      {object:'bear',place:'table',relation:'under',label:'小熊在桌子下面'},
      {object:'bear',place:'box',relation:'in',label:'小熊在盒子里面'},
    ], 2, 'in 表示在物体里面，小熊在盒子里。', 'word-position-picture-bear-in-box'),
    picture('The apple is under the chair.', [
      {object:'apple',place:'chair',relation:'under',label:'苹果在椅子下面'},
      {object:'apple',place:'chair',relation:'on',label:'苹果在椅子上面'},
      {object:'apple',place:'basket',relation:'in',label:'苹果在篮子里面'},
    ], 0, 'under 表示在物体下面，苹果在椅子下面。', 'word-position-picture-apple-under-chair'),
    position('The ball is ___ the table.', {object:'ball',place:'table',relation:'under',label:'球在桌子下面的地面上'}, ['in','on','under'], '球在桌子下面，用 under。'),
    position('The apple is ___ the book.', {object:'apple',place:'book',relation:'on',label:'苹果放在书本上面'}, ['on','under','in'], '苹果在书本上面，用 on。'),
    position('The ball is ___ the box.', {object:'ball',place:'box',relation:'in',label:'球在打开的盒子里面'}, ['under','on','in'], '球在盒子里面，用 in。'),
    position('The teddy bear is ___ the chair.', {object:'bear',place:'chair',relation:'on',label:'小熊坐在椅子座面上'}, ['under','on','in'], '小熊坐在椅子上，用 on。'),
    position('The teddy bear is ___ the table.', {object:'bear',place:'table',relation:'under',label:'小熊坐在桌子下面的地面上'}, ['on','under','in'], '小熊在桌子下面，用 under。'),
    position('The apple is ___ the basket.', {object:'apple',place:'basket',relation:'in',label:'苹果放在篮子里面'}, ['in','under','on'], '苹果在篮子里面，用 in。'),
    listenPicture('The teddy bear is under the chair.', 6, 'under 表示在物体下面，小熊在椅子下面。', 0),
    listenPicture('The doll is on the table.', 7, 'on 表示在物体上面，洋娃娃在桌子上面。', 6),
    listenPicture('The car is in the box.', 8, 'in 表示在物体里面，小汽车在箱子里。', 4),
  ]},
  { id:'ownership', word:'my / your / her / his / its', meaning:'看图找主人 · 情景对话', group:'物主词', questions:[
    ownership('I am Amy. I have a bag. This is ___ bag.', ['your','his','my','her'], 'my', 'I 是“我”，自己的书包用 my bag。'),
    ownership('Amy has a doll. It is ___ doll.', ['my','his','her','your'], 'her', 'Amy 是女孩，她的玩偶用 her doll。'),
    ownership('Ben has a ball. It is ___ ball.', ['her','his','your','my'], 'his', 'Ben 是男孩，他的球用 his ball。'),
    ownership('You have a new book. I like ___ book.', ['my','her','his','your'], 'your', 'You 是“你”，你的书用 your book。'),
    ownership('Look at the cat. ___ tail is long.', ['his','its','her','my'], 'its', '这里说的是小猫的尾巴，不区分公母，用 its tail（它的尾巴）。'),
    ownership('This is a dog. ___ ears are big.', ['its','your','his','her'], 'its', '这里说的是小狗的耳朵，不区分公母，用 its ears（它的耳朵）。'),
    findOwner('This is her bag.', 'bag', ['Andy','Amy'], 'Amy', 'her 是“她的”，Amy 是女孩，所以选 Amy 的书包。'),
    findOwner('This is his pencil.', 'pencil', ['Amy','Andy'], 'Andy', 'his 是“他的”，Andy 是男孩，所以选 Andy 的铅笔。'),
    findOwner('This is my toy car.', 'car', ['Andy','Amy'], 'Andy', 'Andy 正在说话，my 是“我的”，所以选 Andy 自己的玩具车。', 'Andy'),
    dialogue([{speaker:'Andy',text:'This is my pencil.'},{speaker:'Amy',text:'Yes, it is ___ pencil.'}], ['my','your','her','his'], 'your', 'Amy 正在对 Andy 说话，Andy 的铅笔对 Amy 来说是 your pencil。'),
    dialogue([{speaker:'Andy',text:'Is this your bag, Amy?'},{speaker:'Amy',text:'Yes, it is ___ bag.'}], ['his','her','my','your'], 'my', 'Amy 在说自己的书包，所以用 my bag。'),
    dialogue([{speaker:'Andy',text:'Look at the rabbit!'},{speaker:'Amy',text:'___ nose is pink.'}], ['my','her','its','your'], 'its', '这里说的是兔子的鼻子，不区分公母，用 its nose（它的鼻子）。'),
    dialogue([{speaker:'Amy',text:'Ben has a blue ball.'},{speaker:'Andy',text:'I like ___ ball.'}], ['her','my','your','his'], 'his', 'Andy 在谈论男孩 Ben 的球，所以用 his ball。'),
  ]},
]
