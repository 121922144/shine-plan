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
export type Question = { id: string; statement: string; answer: boolean; evidence: string; explanation: string; notes?: { word: string; meaning: string }[] }
export type Exercise = { id: string; version: number; textbookId: string; unitId: UnitId; title: string; minutes: number; icon: number; passage: string; translation: string; questions: Question[] }
type QuestionInput = [statement: string, answer: boolean, evidence: string, explanation: string, notes?: Question['notes']]
function exercise(id: string, unitId: UnitId, title: string, icon: number, passage: string, translation: string, items: QuestionInput[], minutes = 3): Exercise {
  return { id, version: 1, textbookId: textbook.id, unitId, title, icon, minutes, passage, translation, questions: items.map(([statement, answer, evidence, explanation, notes], index) => ({ id: id+'-q'+(index+1), statement, answer, evidence, explanation, notes })) }
}
export const exercises: Exercise[] = [
  exercise('u1-01','u1','Good Morning',0,
    "Good morning! I’m Andy. What’s your name? Hello, Andy! My name is Amy. Good morning, Amy! I’m Mr Leo.",
    '早上好！我是Andy。你叫什么名字？你好，Andy！我叫Amy。早上好，Amy！我是Leo老师。',
    [
      ["Andy says, 'Good morning.'",true,'Good morning! I’m Andy.','Andy用早上好问候大家。',[{word:'says',meaning:'说'}]],
      ["Amy says, 'My name is Koto.'",false,'My name is Amy.','Amy介绍自己的名字是Amy，不是Koto。'],
      ["Amy says, 'Hello, Andy!'",true,'Hello, Andy! My name is Amy.','Amy向Andy打招呼。'],
      ["Mr Leo says, 'I’m Bobby.'",false,'I’m Mr Leo.','Leo老师介绍的是自己。'],
      ["Mr Leo says, 'Good morning, Amy!'",true,'Good morning, Amy! I’m Mr Leo.','Leo老师向Amy说早上好。'],
    ]),
  exercise('u2-01','u2','My School Bag',1,
    "Hello! My name is Amy. I have a new bag. I have a book and a pencil. I have a ruler. I have an eraser.",
    '你好！我叫Amy。我有一个新书包。我有一本书和一支铅笔。我有一把尺子。我有一块橡皮。',
    [
      ['Her name is Andy.',false,'My name is Amy.','她叫Amy，不是Andy。',[{word:'Her',meaning:'她的'}]],
      ['Amy has a new bag.',true,'I have a new bag.','Amy有一个新书包。',[{word:'has',meaning:'有'}]],
      ['Amy has a book.',true,'I have a book and a pencil.','Amy有一本书。'],
      ['Amy has no ruler.',false,'I have a ruler.','她说自己有尺子。',[{word:'no',meaning:'没有'}]],
      ['Amy has an eraser.',true,'I have an eraser.','她还有一块橡皮。'],
    ]),
  exercise('u3-01','u3','Let’s Count',2,
    "Hello! I’m Bobby. I have two dolls and one teddy bear. I have four pencils. I have three books. My teddy bear is little.",
    '你好！我是Bobby。我有两个娃娃和一只泰迪熊。我有四支铅笔、三本书。我的泰迪熊很小。',
    [
      ['Bobby has three dolls.',false,'I have two dolls and one teddy bear.','娃娃有两个，不是三个。',[{word:'has',meaning:'有'}]],
      ['Bobby has one teddy bear.',true,'I have two dolls and one teddy bear.','泰迪熊有一只。'],
      ['Bobby has four pencils.',true,'I have four pencils.','铅笔有四支。'],
      ['Bobby has five books.',false,'I have three books.','书有三本。'],
      ['The teddy bear is little.',true,'My teddy bear is little.','泰迪熊很小。'],
    ],4),
  exercise('r1-01','r1','Andy and Amy',3,
    "Hello, I’m Andy. I have a new bag and two books. Good morning, Andy! I’m Amy. I have three dolls and a little cat. My bag is new, too.",
    '你好，我是Andy。我有一个新书包和两本书。早上好，Andy！我是Amy。我有三个娃娃和一只小猫。我的书包也是新的。',
    [
      ['Andy has two books.',true,'I have a new bag and two books.','Andy有两本书。',[{word:'has',meaning:'有'}]],
      ['Amy has four dolls.',false,'I have three dolls and a little cat.','Amy有三个娃娃。'],
      ['Amy has a little cat.',true,'I have three dolls and a little cat.','Amy有一只小猫。'],
      ['Andy has an old bag.',false,'I have a new bag and two books.','Andy的书包是新的。',[{word:'old',meaning:'旧的'}]],
      ['Amy’s bag is new.',true,'My bag is new, too.','Amy的书包也是新的。'],
    ],4),
  exercise('u4-01','u4','My Favourite Colours',1,
    "Hello! I’m Koto. I have a new bag. My bag is green and yellow. I have two blue pencils and a pink eraser. I like purple.",
    '你好！我是Koto。我有一个新书包。我的书包是绿色和黄色的。我有两支蓝色铅笔和一块粉色橡皮。我喜欢紫色。',
    [
      ['Koto’s bag is green and yellow.',true,'My bag is green and yellow.','书包是绿黄两色。'],
      ['Koto has three blue pencils.',false,'I have two blue pencils and a pink eraser.','蓝色铅笔有两支。'],
      ['The eraser is pink.',true,'I have two blue pencils and a pink eraser.','橡皮是粉色的。'],
      ['Koto’s bag is red and yellow.',false,'My bag is green and yellow.','书包不是红黄两色。'],
      ['Koto likes purple.',true,'I like purple.','Koto喜欢紫色。',[{word:'likes',meaning:'喜欢'}]],
    ]),
  exercise('u5-01','u5','My Birthday',0,
    "Hello! My name is Ben. I’m seven years old. I have a new train. It’s red and yellow. I have two blue cars, too. I like my train.",
    '你好！我叫Ben。我七岁了。我有一辆新火车。它是红黄两色的。我还有两辆蓝色汽车。我喜欢我的火车。',
    [
      ['His name is Ben.',true,'My name is Ben.','他的名字是Ben。',[{word:'His',meaning:'他的'}]],
      ['Ben is eight years old.',false,'I’m seven years old.','Ben七岁，不是八岁。',[{word:'years old',meaning:'……岁'}]],
      ['Ben’s train is red and yellow.',true,'It’s red and yellow.','火车是红黄两色。'],
      ['Ben has three blue cars.',false,'I have two blue cars, too.','Ben有两辆蓝色汽车。'],
      ['Ben likes his train.',true,'I like my train.','Ben喜欢自己的火车。',[{word:'likes',meaning:'喜欢'}]],
    ],4),
  exercise('u5-amy-01','u5','My Toys',0,
    "Hello! My name is Amy. I’m seven years old. I have a new train. It’s red and yellow. I have two blue cars, too. I like my train.",
    '你好！我叫Amy。我七岁了。我有一辆新火车。它是红黄两色的。我还有两辆蓝色汽车。我喜欢我的火车。',
    [
      ['Her name is Amy.',true,'My name is Amy.','她的名字是Amy。',[{word:'Her',meaning:'她的'}]],
      ['Amy is eight years old.',false,'I’m seven years old.','Amy七岁，不是八岁。',[{word:'years old',meaning:'……岁'}]],
      ['Amy’s train is red and yellow.',true,'It’s red and yellow.','火车是红黄两色。'],
      ['Amy has three blue cars.',false,'I have two blue cars, too.','Amy有两辆蓝色汽车。'],
      ['Amy likes her train.',true,'I like my train.','Amy喜欢自己的火车。',[{word:'likes',meaning:'喜欢'}]],
    ],4),
  exercise('u6-01','u6','At the Animal Show',2,
    "Hello! I’m a little rabbit. I can jump and run. I have a friend. He is a monkey. He can swing. Look! A bird can fly.",
    '你好！我是一只小兔子。我会跳和跑。我有一个朋友。他是一只猴子。他会摆动。看！一只鸟会飞。',
    [
      ['The little animal is a rabbit.',true,'I’m a little rabbit.','小动物是一只兔子。',[{word:'animal',meaning:'动物'}]],
      ['The rabbit can jump.',true,'I can jump and run.','兔子会跳。'],
      ['The friend is a lion.',false,'I have a friend. He is a monkey.','朋友是猴子，不是狮子。',[{word:'friend',meaning:'朋友'}]],
      ['The monkey can swing.',true,'He can swing.','猴子会摆动。'],
      ['The rabbit is a bird.',false,'I’m a little rabbit.','它是兔子，不是鸟。'],
    ]),
  exercise('u6-02','u6','Who Am I?',0,
    "Good morning! I’m a fish. I can swim. I can’t walk. I like blue. I have a friend. She is a bird. She can fly.",
    '早上好！我是一条鱼。我会游泳。我不会走路。我喜欢蓝色。我有一个朋友。她是一只鸟。她会飞。',
    [
      ['The animal is a fish.',true,'I’m a fish.','自我介绍的小动物是鱼。',[{word:'animal',meaning:'动物'}]],
      ['The fish can walk.',false,'I can’t walk.','鱼说自己不会走路。'],
      ['The fish can swim.',true,'I can swim.','鱼会游泳。'],
      ['The fish likes red, not blue.',false,'I like blue.','鱼喜欢蓝色。'],
      ['The friend can fly.',true,'She is a bird. She can fly.','它的鸟朋友会飞。',[{word:'friend',meaning:'朋友'}]],
    ]),
  exercise('r2-01','r2','A Fun Day',3,
    "Hello, I’m Amy. Here’s my new scooter. It’s pink and purple. I have a red cap. I like orange. I can jump and run. My friend Andy can swing.",
    '你好，我是Amy。这是我的新滑板车。它是粉色和紫色的。我有一顶红色帽子。我喜欢橙色。我会跳和跑。我的朋友Andy会摆动。',
    [
      ['Amy’s scooter is pink and purple.',true,'It’s pink and purple.','滑板车是粉紫两色。'],
      ['Amy has a black cap.',false,'I have a red cap.','帽子是红色的。'],
      ['Amy likes orange.',true,'I like orange.','Amy喜欢橙色。'],
      ['Amy can jump.',true,'I can jump and run.','Amy会跳。'],
      ['Amy’s friend is Bobby.',false,'My friend Andy can swing.','朋友叫Andy。'],
    ],4),
  exercise('all-01','all','My Little World',3,
    "Good morning! My name is Leo. I have a green bag and three books. Here’s my toy car. It’s yellow. I have a little dog. It can run. I like my dog.",
    '早上好！我叫Leo。我有一个绿色书包和三本书。这是我的玩具汽车。它是黄色的。我有一只小狗。它会跑。我喜欢我的小狗。',
    [
      ['His name is Leo.',true,'My name is Leo.','他的名字是Leo。',[{word:'His',meaning:'他的'}]],
      ['Leo has four books.',false,'I have a green bag and three books.','Leo有三本书。'],
      ['The toy car is yellow.',true,'It’s yellow.','玩具汽车是黄色的。',[{word:'toy',meaning:'玩具'}]],
      ['Leo has a little cat.',false,'I have a little dog.','Leo介绍的是小狗，不是小猫。'],
      ['The dog can run.',true,'It can run.','小狗会跑。'],
    ],4),
]
export const unitFor = (id: UnitId) => textbook.units.find(u => u.id === id)!
export const exerciseFor = (id: string) => exercises.find(e => e.id === id)
export const isRevision = (id: UnitId) => id === 'r1' || id === 'r2' || id === 'all'
