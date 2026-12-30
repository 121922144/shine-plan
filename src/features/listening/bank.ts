// Original sample exercises for Guangzhou Success with English, Grade 1, semester 1.
// IDs and question order remain stable; increment version before changing a scored item.
export const textbook = {
  id: 'gz-success-with-english-g1-s1-2025', grade: 1, semester: 1,
  name: '英语口语 Success with English', edition: '2025年复审',
  units: [
    { id: 'u1', label: 'Unit 1', title: "Hello, I’m Andy", theme: '自我介绍', order: 1 },
    { id: 'u2', label: 'Unit 2', title: 'I Have a New Bag', theme: '学习用品', order: 2 },
    { id: 'u3', label: 'Unit 3', title: 'Count from One to Ten', theme: '数字与数量', order: 3 },
    { id: 'r1', label: 'Rev. I', title: 'Revision I', theme: 'Unit 1～3 综合', order: 4 },
    { id: 'u4', label: 'Unit 4', title: 'I Like Green', theme: '颜色与喜好', order: 5 },
    { id: 'u5', label: 'Unit 5', title: 'Here’s My Scooter', theme: '玩具与物品', order: 6 },
    { id: 'u6', label: 'Unit 6', title: 'I Can Jump', theme: '动物与运动', order: 7 },
    { id: 'r2', label: 'Rev. II', title: 'Revision II', theme: 'Unit 4～6 综合', order: 8 },
    { id: 'all', label: '综合', title: '全册综合', theme: '全册综合', order: 9 },
  ],
} as const
export type UnitId = typeof textbook.units[number]['id']
import type { WordSceneSpec } from './WordScene'
import type { WordPerson } from './word-bank'
export type MicroChoice = { kind: 'scene'; scene: WordSceneSpec; label: string } | { kind: 'toy'; object: WordSceneSpec['object']; label: string } | { kind: 'color'; color: string; label: string } | { kind: 'person'; person: WordPerson; label: string }
export type Question = { id: string; statement: string; meaning: string; choices: MicroChoice[]; answer: number; evidence: string; explanation: string }
export type Exercise = { id: string; version: number; textbookId: string; unitId: UnitId; title: string; minutes: number; icon: number; level: number; passage: string; translation: string; questions: Question[] }
// Latest releases go at the beginning of the list.
export const exercises: Exercise[] = [
  {
    "id": "micro-pencil",
    "version": 1,
    "textbookId": "gz-success-with-english-g1-s1-2025",
    "level": 1,
    "unitId": "u2",
    "title": "Where Is My Pencil?",
    "minutes": 2,
    "icon": 0,
    "passage": "Andy: Where is my pencil?\nAmy: It's under the table. It's green.\nAndy: Thank you!",
    "translation": "Andy：我的铅笔在哪里？\nAmy：它在桌子下面。它是绿色的。\nAndy：谢谢！",
    "questions": [
      {
        "id": "micro-pencil-q1",
        "statement": "Where is the pencil?",
        "meaning": "where = 在哪里",
        "choices": [
          {
            "kind": "scene",
            "scene": {
              "object": "pencil",
              "place": "table",
              "relation": "on",
              "label": "铅笔在桌子上"
            },
            "label": "铅笔在桌子上"
          },
          {
            "kind": "scene",
            "scene": {
              "object": "pencil",
              "place": "box",
              "relation": "in",
              "label": "铅笔在盒子里"
            },
            "label": "铅笔在盒子里"
          },
          {
            "kind": "scene",
            "scene": {
              "object": "pencil",
              "place": "table",
              "relation": "under",
              "label": "铅笔在桌子下面"
            },
            "label": "铅笔在桌子下面"
          }
        ],
        "answer": 2,
        "evidence": "It's under the table.",
        "explanation": "Where 问的是位置，under the table 是在桌子下面。"
      },
      {
        "id": "micro-pencil-q2",
        "statement": "What colour is the pencil?",
        "meaning": "what colour = 什么颜色",
        "choices": [
          {
            "kind": "color",
            "color": "#e77b70",
            "label": "红色"
          },
          {
            "kind": "color",
            "color": "#79b987",
            "label": "绿色"
          },
          {
            "kind": "color",
            "color": "#6bb6e3",
            "label": "蓝色"
          }
        ],
        "answer": 1,
        "evidence": "It's green.",
        "explanation": "What colour 问的是颜色，green 是绿色。"
      }
    ]
  },
  {
    "id": "micro-toy",
    "version": 1,
    "textbookId": "gz-success-with-english-g1-s1-2025",
    "level": 1,
    "unitId": "u5",
    "title": "A New Toy",
    "minutes": 2,
    "icon": 0,
    "passage": "Look! A new toy. It's a car. It's blue.",
    "translation": "看！一个新玩具。它是一辆小汽车。它是蓝色的。",
    "questions": [
      {
        "id": "micro-toy-q1",
        "statement": "What is it?",
        "meaning": "what = 什么",
        "choices": [
          {
            "kind": "toy",
            "object": "ball",
            "label": "球"
          },
          {
            "kind": "toy",
            "object": "car",
            "label": "小汽车"
          },
          {
            "kind": "toy",
            "object": "doll",
            "label": "洋娃娃"
          }
        ],
        "answer": 1,
        "evidence": "It's a car.",
        "explanation": "What 问的是什么东西，car 是小汽车。"
      },
      {
        "id": "micro-toy-q2",
        "statement": "What colour is it?",
        "meaning": "what colour = 什么颜色",
        "choices": [
          {
            "kind": "color",
            "color": "#6bb6e3",
            "label": "蓝色"
          },
          {
            "kind": "color",
            "color": "#e77b70",
            "label": "红色"
          },
          {
            "kind": "color",
            "color": "#79b987",
            "label": "绿色"
          }
        ],
        "answer": 0,
        "evidence": "It's blue.",
        "explanation": "Blue 是蓝色。"
      }
    ]
  },
  {
    "id": "micro-friends",
    "version": 1,
    "textbookId": "gz-success-with-english-g1-s1-2025",
    "level": 1,
    "unitId": "all",
    "title": "Andy and Amy",
    "minutes": 2,
    "icon": 0,
    "passage": "Amy has a doll. Andy has a ball.",
    "translation": "Amy 有一个洋娃娃。Andy 有一个球。",
    "questions": [
      {
        "id": "micro-friends-q1",
        "statement": "Who has a doll?",
        "meaning": "who = 谁",
        "choices": [
          {
            "kind": "person",
            "person": "Andy",
            "label": "Andy"
          },
          {
            "kind": "person",
            "person": "Amy",
            "label": "Amy"
          }
        ],
        "answer": 1,
        "evidence": "Amy has a doll.",
        "explanation": "Who 是问谁，有洋娃娃的是 Amy。"
      },
      {
        "id": "micro-friends-q2",
        "statement": "Who has a ball?",
        "meaning": "who = 谁",
        "choices": [
          {
            "kind": "person",
            "person": "Andy",
            "label": "Andy"
          },
          {
            "kind": "person",
            "person": "Amy",
            "label": "Amy"
          }
        ],
        "answer": 0,
        "evidence": "Andy has a ball.",
        "explanation": "有球的是 Andy。"
      }
    ]
  },
  {
    "id": "micro-box",
    "version": 1,
    "textbookId": "gz-success-with-english-g1-s1-2025",
    "level": 1,
    "unitId": "u5",
    "title": "The Toy Box",
    "minutes": 2,
    "icon": 0,
    "passage": "The teddy bear is on the chair. The doll is in the box.",
    "translation": "小熊在椅子上。洋娃娃在盒子里。",
    "questions": [
      {
        "id": "micro-box-q1",
        "statement": "Where is the teddy bear?",
        "meaning": "where = 在哪里",
        "choices": [
          {
            "kind": "scene",
            "scene": {
              "object": "bear",
              "place": "chair",
              "relation": "on",
              "label": "小熊在椅子上"
            },
            "label": "小熊在椅子上"
          },
          {
            "kind": "scene",
            "scene": {
              "object": "bear",
              "place": "chair",
              "relation": "under",
              "label": "小熊在椅子下"
            },
            "label": "小熊在椅子下"
          },
          {
            "kind": "scene",
            "scene": {
              "object": "bear",
              "place": "box",
              "relation": "in",
              "label": "小熊在盒子里"
            },
            "label": "小熊在盒子里"
          }
        ],
        "answer": 0,
        "evidence": "The teddy bear is on the chair.",
        "explanation": "On the chair 是在椅子上。"
      },
      {
        "id": "micro-box-q2",
        "statement": "What is in the box?",
        "meaning": "what = 什么",
        "choices": [
          {
            "kind": "toy",
            "object": "car",
            "label": "小汽车"
          },
          {
            "kind": "toy",
            "object": "bear",
            "label": "小熊"
          },
          {
            "kind": "toy",
            "object": "doll",
            "label": "洋娃娃"
          }
        ],
        "answer": 2,
        "evidence": "The doll is in the box.",
        "explanation": "盒子里是洋娃娃。"
      }
    ]
  },
  {
    "id": "micro-park",
    "version": 1,
    "textbookId": "gz-success-with-english-g1-s1-2025",
    "level": 1,
    "unitId": "u6",
    "title": "Let's Play",
    "minutes": 2,
    "icon": 0,
    "passage": "Andy can jump. Amy can swim. Let's play!",
    "translation": "Andy 会跳。Amy 会游泳。我们一起玩吧！",
    "questions": [
      {
        "id": "micro-park-q1",
        "statement": "Who can jump?",
        "meaning": "who = 谁",
        "choices": [
          {
            "kind": "person",
            "person": "Amy",
            "label": "Amy"
          },
          {
            "kind": "person",
            "person": "Andy",
            "label": "Andy"
          }
        ],
        "answer": 1,
        "evidence": "Andy can jump.",
        "explanation": "会跳的是 Andy。"
      },
      {
        "id": "micro-park-q2",
        "statement": "Who can swim?",
        "meaning": "who = 谁",
        "choices": [
          {
            "kind": "person",
            "person": "Amy",
            "label": "Amy"
          },
          {
            "kind": "person",
            "person": "Andy",
            "label": "Andy"
          }
        ],
        "answer": 0,
        "evidence": "Amy can swim.",
        "explanation": "会游泳的是 Amy。"
      }
    ]
  },
  {
    "id": "micro-apple",
    "version": 1,
    "textbookId": "gz-success-with-english-g1-s1-2025",
    "level": 1,
    "unitId": "u4",
    "title": "A Red Apple",
    "minutes": 2,
    "icon": 0,
    "passage": "Amy: Look at the apple!\nAndy: It's red.\nAmy: It's on the table.",
    "translation": "Amy：看这个苹果！Andy：它是红色的。Amy：它在桌子上。",
    "questions": [
      {
        "id": "micro-apple-q1",
        "statement": "What colour is the apple?",
        "meaning": "what colour = 什么颜色",
        "choices": [
          {
            "kind": "color",
            "color": "#79b987",
            "label": "绿色"
          },
          {
            "kind": "color",
            "color": "#6bb6e3",
            "label": "蓝色"
          },
          {
            "kind": "color",
            "color": "#e77b70",
            "label": "红色"
          }
        ],
        "answer": 2,
        "evidence": "It's red.",
        "explanation": "Red 是红色。"
      },
      {
        "id": "micro-apple-q2",
        "statement": "Where is the apple?",
        "meaning": "where = 在哪里",
        "choices": [
          {
            "kind": "scene",
            "scene": {
              "object": "apple",
              "place": "box",
              "relation": "in",
              "label": "苹果在盒子里"
            },
            "label": "苹果在盒子里"
          },
          {
            "kind": "scene",
            "scene": {
              "object": "apple",
              "place": "table",
              "relation": "on",
              "label": "苹果在桌上"
            },
            "label": "苹果在桌上"
          },
          {
            "kind": "scene",
            "scene": {
              "object": "apple",
              "place": "table",
              "relation": "under",
              "label": "苹果在桌下"
            },
            "label": "苹果在桌下"
          }
        ],
        "answer": 1,
        "evidence": "It's on the table.",
        "explanation": "On the table 是在桌子上。"
      }
    ]
  }
]
export const unitFor = (id: UnitId) => textbook.units.find(u => u.id === id)!
export const exerciseFor = (id: string) => exercises.find(e => e.id === id)
export const isRevision = (id: UnitId) => id === 'r1' || id === 'r2' || id === 'all'
