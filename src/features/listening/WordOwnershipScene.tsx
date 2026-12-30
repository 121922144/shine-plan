import type { WordPerson, OwnerChoice, DialogueTurn } from './word-bank'

function Person({person}:{person:WordPerson}) {
  const girl=person==='Amy'
  return <>
    <circle cx="50" cy="48" r="45" fill={girl?'#fff0cc':'#e1f2fc'}/>
    {girl && <path d="M21 42 Q18 9 50 10 Q82 10 81 44 L85 71 Q72 80 65 64 H35 Q25 80 15 71Z" fill="#8c573d"/>}
    <path d="M19 95 Q18 75 41 70 H59 Q82 75 81 95Z" fill={girl?'#e9ad4b':'#67a9d9'}/>
    <rect x="43" y="62" width="14" height="15" rx="6" fill="#efb891"/>
    <circle cx="24" cy="48" r="7" fill="#f1bd99"/><circle cx="76" cy="48" r="7" fill="#f1bd99"/>
    <ellipse cx="50" cy="45" rx="28" ry="28" fill="#ffd8b5"/>
    <path d="M22 39 Q17 12 45 11 Q78 6 80 39 Q67 37 59 24 Q42 41 22 39Z" fill="#986043"/>
    {girl ? <g fill="#f5c64f"><path d="M66 12 Q56 1 51 7 Q47 17 63 19 Q74 29 80 20 Q85 9 66 12Z"/><circle cx="65" cy="15" r="4" fill="#e5a940"/></g> : <g><path d="M18 29 Q16 4 46 4 Q74 3 80 29 Q50 21 18 29Z" fill="#4995d4"/><path d="M18 29 Q49 19 83 30 Q87 35 77 35 H24 Q14 35 18 29Z" fill="#347bb8"/><path d="M49 8 L52 14 L59 15 L54 20 L55 26 L49 23 L43 26 L44 20 L39 15 L46 14Z" fill="#ffde6e"/></g>}
    <ellipse cx="39" cy="46" rx="3.8" ry="5" fill="#503c33"/><ellipse cx="61" cy="46" rx="3.8" ry="5" fill="#503c33"/>
    <circle cx="38" cy="44.5" r="1.3" fill="white"/><circle cx="60" cy="44.5" r="1.3" fill="white"/>
    <ellipse cx="31" cy="55" rx="5" ry="3" fill="#f3a4a0"/><ellipse cx="69" cy="55" rx="5" ry="3" fill="#f3a4a0"/>
    <path d="M44 57 Q50 65 56 57" fill="#a35343" stroke="#a35343" strokeWidth="1.5" strokeLinecap="round"/>
  </>
}
export function PersonPortrait({person}:{person:WordPerson}) {
  return <svg className="word-person-portrait" viewBox="0 0 100 100" aria-hidden="true"><Person person={person}/></svg>
}
export function OwnerPicture({choice}:{choice:OwnerChoice}) {
  const girl=choice.person==='Amy'
  const fill=girl?'#e58d9e':'#62a9da', dark=girl?'#c36b80':'#387fb4', light=girl?'#f8c2ca':'#a8daf2'
  return <span className="word-owner-picture">
    <svg viewBox="0 0 150 142" aria-hidden="true">
      <g transform="translate(37 0) scale(.76)"><Person person={choice.person}/></g>
      <ellipse cx="75" cy="133" rx="43" ry="6" fill="#dbe7eb"/>
      {choice.object==='bag' ? <g>
        <path d="M65 85 V80 Q75 70 85 80 V85" stroke={dark} strokeWidth="6" strokeLinecap="round" fill="none"/>
        <rect x="42" y="85" width="66" height="46" rx="14" fill={fill} stroke={dark} strokeWidth="2"/>
        <rect x="49" y="108" width="52" height="19" rx="7" fill={light}/>
        <path d="M53 98 H97 M58 113 H91" fill="none" stroke={dark} strokeWidth="2.5" strokeLinecap="round"/>
        <rect x="71" y="98" width="8" height="7" rx="2" fill="#ffe092"/>
      </g> : choice.object==='pencil' ? <g transform="translate(75 110) rotate(-26)">
        <rect x="-40" y="-8" width="73" height="16" rx="3" fill={fill} stroke={dark} strokeWidth="1.4"/>
        <rect x="-42" y="-8" width="13" height="16" rx="3" fill="#f0a5ac"/>
        <rect x="-30" y="-8" width="6" height="16" fill="#d2d9dc"/>
        <path d="M33 -8 L48 0 L33 8Z" fill="#f3d3a3"/><path d="M43 -3 L48 0 L43 3Z" fill="#66554d"/>
        <path d="M-20 -4 H30" stroke={light} strokeWidth="3" strokeLinecap="round"/>
      </g> : <g>
        <path d="M44 109 L54 91 Q58 86 64 86 H87 Q93 86 99 93 L108 109Z" fill={fill} stroke={dark} strokeWidth="2"/>
        <path d="M60 93 H73 V105 H53Z M78 93 H87 L99 105 H78Z" fill="#e1f4ff"/>
        <rect x="34" y="105" width="82" height="23" rx="10" fill={fill} stroke={dark} strokeWidth="2"/>
        <circle cx="52" cy="126" r="9" fill="#52606b"/><circle cx="98" cy="126" r="9" fill="#52606b"/>
        <circle cx="52" cy="126" r="3.5" fill="#cdd8de"/><circle cx="98" cy="126" r="3.5" fill="#cdd8de"/>
        <rect x="106" y="111" width="7" height="6" rx="3" fill="#fff0ad"/>
      </g>}
    </svg>
    <strong lang="en">{choice.person}</strong>
  </span>
}
export function DialogueBubbles({turns}:{turns:DialogueTurn[]}) {
  return <div className="word-dialogue">{turns.map((turn,i)=>
    <div className="word-dialogue-turn" data-person={turn.speaker} key={i}>
      <div className="word-dialogue-person"><PersonPortrait person={turn.speaker}/><span lang="en">{turn.speaker}</span></div>
      <div className="word-dialogue-bubble" lang="en">{turn.text}</div>
    </div>
  )}</div>
}
