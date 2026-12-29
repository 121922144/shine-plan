export type WordSceneSpec = {
  object: 'bear' | 'ball' | 'apple'
  place: 'box' | 'table' | 'chair' | 'book' | 'basket'
  relation: 'in' | 'on' | 'under'
  label: string
}

function Toy({object,x,y,scale=1}:{object:WordSceneSpec['object'];x:number;y:number;scale?:number}) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    {object === 'bear' ? <>
      <ellipse cy="-23" rx="22" ry="24" fill="#cf8d50"/>
      <ellipse cy="-20" rx="13" ry="16" fill="#f5c891"/>
      <ellipse cx="-21" cy="-22" rx="10" ry="17" transform="rotate(24 -21 -22)" fill="#d9985a"/>
      <ellipse cx="21" cy="-22" rx="10" ry="17" transform="rotate(-24 21 -22)" fill="#d9985a"/>
      <ellipse cx="-16" cy="-8" rx="13" ry="9" fill="#e3a468"/>
      <ellipse cx="16" cy="-8" rx="13" ry="9" fill="#e3a468"/>
      <ellipse cx="-16" cy="-8" rx="7" ry="5" fill="#f5c891"/>
      <ellipse cx="16" cy="-8" rx="7" ry="5" fill="#f5c891"/>
      <circle cx="-19" cy="-58" r="12" fill="#d9985a"/><circle cx="19" cy="-58" r="12" fill="#d9985a"/>
      <circle cx="-19" cy="-58" r="7" fill="#f5c891"/><circle cx="19" cy="-58" r="7" fill="#f5c891"/>
      <ellipse cy="-46" rx="28" ry="25" fill="#e3a468"/>
      <ellipse cx="-8" cy="-57" rx="11" ry="5" fill="#f4c48c" opacity=".65"/>
      <ellipse cy="-37" rx="14" ry="10" fill="#f9d7a7"/>
      <circle cx="-10" cy="-47" r="3.5" fill="#593a2d"/><circle cx="10" cy="-47" r="3.5" fill="#593a2d"/>
      <circle cx="-11" cy="-48" r="1.1" fill="white"/><circle cx="9" cy="-48" r="1.1" fill="white"/>
      <ellipse cy="-39" rx="5" ry="3.6" fill="#674235"/>
      <path d="M0 -36 Q-4 -31 -7 -35 M0 -36 Q4 -31 7 -35" fill="none" stroke="#674235" strokeWidth="1.5" strokeLinecap="round"/>
      <ellipse cx="-19" cy="-39" rx="4.5" ry="3" fill="#efad91"/><ellipse cx="19" cy="-39" rx="4.5" ry="3" fill="#efad91"/>
    </> : object === 'ball' ? <>
      <circle cy="-26" r="26" fill="#f3c44e"/>
      <path d="M-21 -41 Q5 -49 22 -39 A26 26 0 0 1 24 -17 Q2 -31 -24 -14 A26 26 0 0 1 -21 -41" fill="#79bde2"/>
      <path d="M-9 -50 Q-22 -26 -7 -1" fill="none" stroke="#fff0b1" strokeWidth="3"/>
      <ellipse cx="-11" cy="-39" rx="8" ry="4" fill="#fff" opacity=".5" transform="rotate(-35 -11 -39)"/>
    </> : <>
      <path d="M0 -41 C-25 -57 -38 -30 -23 -10 Q-13 5 0 -3 Q14 5 24 -10 C38 -31 24 -57 0 -41Z" fill="#e8796a"/>
      <path d="M0 -42 Q-3 -54 3 -60" stroke="#88613c" strokeWidth="4" fill="none" strokeLinecap="round"/>
      <path d="M3 -52 Q12 -68 27 -58 Q17 -46 3 -52" fill="#8ebd71"/>
      <ellipse cx="-15" cy="-34" rx="6" ry="10" fill="#ffb5a0" opacity=".7" transform="rotate(28 -15 -34)"/>
    </>}
  </g>
}

export function WordScene({scene}:{scene:WordSceneSpec}) {
  const {object,place,relation,label}=scene
  const toyY = relation==='under' ? 154 : place==='table' ? 72 : place==='chair' ? 100 : place==='book' ? 131 : 137
  const toyScale = place==='table' && relation==='on' ? .86 : place==='table' && relation==='under' ? .9 : place==='basket' ? 1.12 : 1
  return <svg className="word-scene-art" viewBox="0 0 320 180" role="img" aria-label={label}>
    <ellipse cx="160" cy="158" rx="112" ry="12" fill="#d9e7e9" opacity=".75"/>
    {place==='box' ? <>
      <path d="M89 91 L113 72 H207 L231 91 V140 H89Z" fill="#c78f58" stroke="#b47b48" strokeWidth="2" strokeLinejoin="round"/>
      <path d="M89 91 L66 70 L113 72 L132 91Z M231 91 L254 70 L207 72 L188 91Z" fill="#e9b982" stroke="#c78f58" strokeWidth="2" strokeLinejoin="round"/>
      <path d="M94 91 L116 77 H204 L226 91 L207 114 H113Z" fill="#9f7047"/>
      <Toy object={object} x={160} y={toyY} scale={1.16}/>
      <path d="M89 99 Q160 109 231 99 L224 153 Q160 163 96 153Z" fill="#e3b17a" stroke="#c58e56" strokeWidth="2" strokeLinejoin="round"/>
      <path d="M89 99 Q160 109 231 99" stroke="#f5d2a1" strokeWidth="4" fill="none" strokeLinecap="round"/>
      <rect x="147" y="123" width="26" height="16" rx="4" fill="#f7d5a7" opacity=".85"/>
    </> : place==='basket' ? <>
      <ellipse cx="160" cy="100" rx="70" ry="24" fill="#bd8a55"/>
      <path d="M99 100 Q96 34 160 34 Q224 34 221 100" fill="none" stroke="#c69a68" strokeWidth="10" strokeLinecap="round"/>
      <Toy object={object} x={160} y={toyY} scale={toyScale}/>
      <path d="M90 101 Q160 120 230 101 L215 149 Q160 166 105 149Z" fill="#e6b67d" stroke="#c3945d" strokeWidth="2"/>
      {[118,131,144].map(y=><path key={y} d={`M103 ${y} Q160 ${y+12} 217 ${y}`} fill="none" stroke="#c99863" strokeWidth="2" opacity=".8"/>)}
      {[122,141,160,179,198].map(x=><path key={x} d={`M${x} 113 L${x} 152`} stroke="#f2d2a6" strokeWidth="3" opacity=".7"/>)}
      <path d="M90 101 Q160 120 230 101" fill="none" stroke="#f1d0a0" strokeWidth="7" strokeLinecap="round"/>
    </> : place==='table' ? <>
      <rect x="93" y="80" width="13" height="74" rx="5" fill="#bf8b5c"/><rect x="214" y="80" width="13" height="74" rx="5" fill="#bf8b5c"/>
      <rect x="107" y="84" width="10" height="58" rx="4" fill="#d5aa7b"/><rect x="203" y="84" width="10" height="58" rx="4" fill="#d5aa7b"/>
      {relation==='under' && <Toy object={object} x={160} y={toyY} scale={toyScale}/>}
      <rect x="76" y="72" width="168" height="17" rx="7" fill="#d7a36c" stroke="#bf8b5c" strokeWidth="1.5"/>
      <path d="M84 75 H236" stroke="#f2d0a2" strokeWidth="4" strokeLinecap="round"/>
      {relation==='on' && <Toy object={object} x={160} y={toyY} scale={toyScale}/>}
    </> : place==='chair' ? <>
      <rect x="116" y="49" width="12" height="105" rx="5" fill="#bc8a5c"/><rect x="192" y="49" width="12" height="105" rx="5" fill="#bc8a5c"/>
      <rect x="116" y="32" width="88" height="47" rx="12" fill="#dfb17e" stroke="#c38e5d" strokeWidth="2"/>
      <rect x="126" y="41" width="68" height="26" rx="8" fill="#efcca1"/>
      {relation==='under' && <Toy object={object} x={160} y={toyY} scale={.8}/>}
      <rect x="110" y="100" width="100" height="14" rx="6" fill="#e5b886" stroke="#c38e5d" strokeWidth="2"/>
      <rect x="112" y="111" width="11" height="43" rx="4" fill="#c38e5d"/><rect x="197" y="111" width="11" height="43" rx="4" fill="#c38e5d"/>
      {relation==='on' && <Toy object={object} x={160} y={toyY} scale={.9}/>}
    </> : <>
      <rect x="94" y="132" width="132" height="22" rx="5" fill="#77a9d5"/>
      <rect x="103" y="137" width="120" height="12" rx="3" fill="#fff5df"/>
      <path d="M105 141 H218 M105 145 H218" stroke="#e4d9c4"/>
      <rect x="94" y="130" width="132" height="7" rx="3" fill="#86bde8"/>
      <Toy object={object} x={160} y={toyY} scale={1.05}/>
    </>}
  </svg>
}
