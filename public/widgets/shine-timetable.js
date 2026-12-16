// 闪闪课表 · Scriptable 小号桌面组件
// 连接码从闪闪计划设置页生成。仅存入本机 Keychain，不写入脚本。
// icon-color: deep-green; icon-glyph: calendar-alt;
const KEY = "shine.timetable.widget.v1";
const CACHE_KEY = KEY + ".auto-cache";
const ORIGINS = ["https://shine-plan.vercel.app", "https://shine-plan-git-feat-dismissal-1f9542-121922144-qqcoms-projects.vercel.app"];
const C = { bg: "#FFF5DF", ink: "#6A4927", muted: "#977C54", done: "#AC9D85", line: "#E9D6B1", accent: "#F8E5AB", gold: "#99651C" };
const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
const weekdays = ["周日","周一","周二","周三","周四","周五","周六"];
function read(key) { try { return Keychain.contains(key) ? JSON.parse(Keychain.get(key)) : null; } catch (_) { return null; } }
function save(key, value) { try { Keychain.set(key, JSON.stringify(value)); } catch (_) {} }
function remove(key) { if (Keychain.contains(key)) Keychain.remove(key); }
function validConnection(c) { return c && ORIGINS.includes(c.origin) && /^[A-Za-z0-9_-]{43}$/.test(c.token); }
function localKey(now) { return now.getFullYear() + "-" + String(now.getMonth()+1).padStart(2,"0") + "-" + String(now.getDate()).padStart(2,"0"); }
function targetFor(now, view) {
  const date = new Date(now.getTime());
  if (view === "tomorrow") date.setDate(date.getDate()+1);
  return date;
}
function validAutoPayload(p, now) {
  if (!p || (p.view !== "today" && p.view !== "tomorrow")) return false;
  const target = targetFor(now,p.view);
  return p.date === localKey(target) && validPayload(p,target.getDay());
}
function hhmm(now) { return String(now.getHours()).padStart(2,"0") + ":" + String(now.getMinutes()).padStart(2,"0"); }
function validPayload(p, day) {
  return p && p.day === day && Array.isArray(p.courses) && p.courses.length <= 8 &&
    p.courses.every(c => Number.isInteger(c.period) && c.period >= 1 && c.period <= 8 && typeof c.name === "string" &&
      ((c.startTime === null && c.endTime === null) || (clock.test(c.startTime) && clock.test(c.endTime) && c.startTime < c.endTime))) &&
    (p.dismissal === null || clock.test(p.dismissal));
}
async function load(c, now) {
  if (!validConnection(c)) return { error: "请先连接课表" };
  const today = localKey(now);
  try {
    const req = new Request(c.origin + "/api/widget/schedule?day=" + now.getDay() + "&date=" + today);
    req.headers = { "Authorization": "Bearer " + c.token, "Accept": "application/json" };
    req.timeoutInterval = 10;
    const raw = await req.loadString();
    const status = req.response.statusCode;
    if (status === 401 || status === 403) { remove(CACHE_KEY); return { error: "连接失效或站点受保护" }; }
    if (status !== 200) throw new Error("invalid");
    let p = JSON.parse(raw);
    // A v5 script can still show today's courses against the previous API version.
    if (p.view === undefined && p.date === undefined && validPayload(p, now.getDay())) p = { ...p, view: "today", date: today };
    if (!validAutoPayload(p, now)) throw new Error("invalid");
    const result = { ...p, fetchedOn: today };
    save(CACHE_KEY, result);
    return result;
  } catch (_) {
    const cache = read(CACHE_KEY);
    if (cache && cache.fetchedOn === today && validAutoPayload(cache, now)) return { ...cache, stale: true };
    // At midnight yesterday's preview is today's schedule, but mark it offline.
    if (cache && cache.view === "tomorrow" && cache.date === today && validPayload(cache, now.getDay())) return { ...cache, view: "today", stale: true };
    return { error: "暂时无法读取课表" };
  }
}
function text(stack, value, size, color, bold = false) {
  const t = stack.addText(String(value));
  t.font = bold ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  t.textColor = new Color(color);
  t.lineLimit = 1; t.minimumScaleFactor = .68;
  return t;
}
// Use a fixed grid calculated from the iPhone's portrait screen dimensions.
// Unknown display modes fall back to a conservative width.
function smallWidgetWidth() {
  const screen = Device.screenSize();
  const width = Math.round(Math.min(screen.width, screen.height));
  const height = Math.round(Math.max(screen.width, screen.height));
  const sizes = { "320x568":141, "375x667":148, "414x736":159, "375x812":155,
    "360x780":155, "390x844":158, "393x852":158, "402x874":162,
    "414x896":169, "428x926":170, "430x932":170, "440x956":174,
    "414x900":169, "420x912":170 };
  return sizes[width+"x"+height] || (width >= 428 ? 170 : width >= 414 ? 169 : width >= 390 ? 158 : width >= 375 ? 148 : 141);
}
function cell(row, course, active, nowText, columnWidth, rowHeight) {
  const box = row.addStack();
  box.layoutVertically(); box.topAlignContent();
  box.size = new Size(columnWidth, rowHeight); box.cornerRadius = 5; box.setPadding(1,3,1,3); box.spacing = 0;
  const timeRow = box.addStack(); timeRow.layoutHorizontally(); timeRow.size = new Size(columnWidth - 6, 0);
  if (!course) { timeRow.addSpacer(); return box; }
  const ended = nowText !== null && course.endTime && course.endTime <= nowText;
  if (course.period === active) box.backgroundColor = new Color(C.accent);
  text(timeRow, course.startTime || "--:--", 8, ended ? C.done : C.muted);
  timeRow.addSpacer();
  const name = String(course.name).trim();
  const length = Array.from(name).length;
  const nameRow = box.addStack(); nameRow.layoutHorizontally(); nameRow.size = new Size(columnWidth - 6, 0);
  const label = text(nameRow, name, length <= 6 ? 10 : length <= 9 ? 9 : 8, ended ? C.done : C.ink, course.period === active);
  label.minimumScaleFactor = .55;
  nameRow.addSpacer();
  return box;
}
// A small, locally drawn storybook illustration: no extra network request,
// no large embedded image, and a quiet cream area behind the course text.
function forestBackground() {
  const d = new DrawContext();
  d.size = new Size(320,320);
  d.opaque = true;
  d.respectScreenScale = false;
  const fill = (color,alpha=1) => d.setFillColor(new Color(color,alpha));
  const rect = (x,y,w,h,color,alpha=1) => {
    fill(color,alpha); d.fillRect(new Rect(x,y,w,h));
  };
  const oval = (x,y,w,h,color,alpha=1) => {
    fill(color,alpha); d.fillEllipse(new Rect(x,y,w,h));
  };
  const polygon = (points,color,alpha=1) => {
    const path = new Path();
    path.move(new Point(points[0][0],points[0][1]));
    for (const p of points.slice(1)) path.addLine(new Point(p[0],p[1]));
    path.closeSubpath();
    fill(color,alpha); d.addPath(path); d.fillPath();
  };
  // Pastel blue sky gradually dissolves into the original warm ivory.
  const sky=[226,240,241], cream=[255,245,223];
  for(let y=0;y<320;y+=2) {
    const t=Math.min(1,y/108), mix=t*t*(3-2*t);
    const rgb=sky.map((v,i)=>Math.round(v+(cream[i]-v)*mix));
    rect(0,y,320,2,rgb.map(v=>v.toString(16).padStart(2,"0")).join(""));
  }
  const cloud=(x,y,k)=>{
    oval(x,y+5*k,36*k,13*k,"#FFFFFF",.64);
    oval(x+8*k,y,17*k,18*k,"#FFFFFF",.64);
    oval(x+20*k,y+3*k,19*k,14*k,"#FFFFFF",.64);
  };
  const star=(x,y,r,color,alpha=1)=>{
    const points=[];
    for(let i=0;i<8;i++){
      const a=-Math.PI/2+i*Math.PI/4, l=i%2?r*.34:r;
      points.push([x+Math.cos(a)*l,y+Math.sin(a)*l]);
    }
    polygon(points,color,alpha);
  };
  cloud(-11,6,.95); cloud(265,29,1.15); cloud(144,1,.68);
  star(135,30,4,"#C6A464",.38);
  star(304,10,5,"#D5B16A",.6);
  star(15,83,3,"#D5B16A",.30);
  // Very pale distant hills; the central schedule area stays almost plain.
  oval(-94,260,275,112,"#C9DABB",.32);
  oval(147,269,256,107,"#BDD4BC",.30);
  oval(-66,285,280,88,"#B6CFA9",.23);
  oval(188,295,202,76,"#AFC6A1",.20);
  const pine=(x,y,h,color,alpha)=>{
    rect(x-h*.035,y-h*.14,h*.07,h*.17,"#AE9A77",alpha*.7);
    for(let i=0;i<3;i++){
      const top=y-h+i*h*.20, bottom=top+h*.58, w=h*(.21+i*.075);
      polygon([[x,top],[x-w,bottom],[x+w,bottom]],color,alpha);
    }
  };
  pine(4,289,62,"#A6C2A5",.22);
  pine(22,296,40,"#B3CAA4",.24);
  pine(312,286,68,"#A6C2A5",.22);
  pine(292,293,40,"#B3CAA4",.24);
  // Tiny squirrel holding a star. Place it in the gap above the footer,
  // between the columns, not over a course or the dismissal time.
  const x=167,y=262,k=.82;
  const e=(a,b,w,h,color,alpha=1)=>oval(x+a*k,y+b*k,w*k,h*k,color,alpha);
  const p=(points,color,alpha=1)=>polygon(points.map(([a,b])=>[x+a*k,y+b*k]),color,alpha);
  e(-13,12,30,6,"#B6C7A5",.27);
  e(3,-17,23,28,"#CDAA7E",.82);
  e(8,-12,12,16,"#E8CAA1",.86);
  e(-9,-4,17,20,"#D4AD7E",.95);
  e(-6,1,12,13,"#F5DEB5",.95);
  p([[-12,-15],[-10,-24],[-3,-17]],"#C89D73",.94);
  p([[1,-17],[7,-23],[8,-13]],"#C89D73",.94);
  p([[-10,-17],[-9,-21],[-6,-17]],"#F5D8AD",.95);
  e(-13,-18,23,19,"#D9B68B",.98);
  e(-10,-9,17,10,"#F7E3C1",.98);
  e(-7,-11,2.5,3,"#795A3B",.95);
  e(3,-11,2.5,3,"#795A3B",.95);
  e(-2,-7,3.4,2.5,"#8A6544",.95);
  e(-12,1,7,6,"#D5AE80",.98);
  e(5,1,7,6,"#D5AE80",.98);
  const points=[];
  for(let i=0;i<10;i++){
    const a=-Math.PI/2+i*Math.PI/5,r=i%2?3.3:7.4;
    points.push([Math.cos(a)*r,4+Math.sin(a)*r]);
  }
  p(points,"#E5B95D",.98);
  star(193,248,3,"#D3B16F",.55);
  star(145,269,2.5,"#D3B16F",.42);
  return d.getImage();
}

function build(data, now, origin, demo = false) {
  const widget = new ListWidget();
  widget.backgroundColor = new Color(C.bg);
  // A rendering failure must never prevent the timetable from displaying.
  try { widget.backgroundImage = forestBackground(); } catch (_) {}
  widget.setPadding(8,9,8,9); widget.spacing = 0;
  // Do not launch a browser on tap; leave interaction to Scriptable/iOS.
  widget.refreshAfterDate = new Date(now.getTime() + 15 * 60 * 1000);
  const tomorrow = data.view === "tomorrow";
  const target = targetFor(now, tomorrow ? "tomorrow" : "today");
  const head = widget.addStack(); head.centerAlignContent();
  text(head,tomorrow ? "明日课表" : "今日课表",12,C.ink,true); head.addSpacer();
  text(head, (target.getMonth()+1)+"."+target.getDate()+" "+weekdays[target.getDay()],9,C.muted,true);
  widget.addSpacer(3);
  if (data.error || !data.courses || !data.courses.length) {
    widget.addSpacer();
    const empty = widget.addStack(); empty.layoutVertically(); empty.centerAlignContent();
    text(empty,data.error ? "闪闪计划" : "✦",16,C.gold,true);
    empty.addSpacer(6);
    text(empty,data.error || (tomorrow ? "明天没有课程" : "今天没有课程"),11,C.ink,true);
    empty.addSpacer(4);
    text(empty,data.error ? "打开 Scriptable 检查连接" : "好好休息一下吧",10,C.muted);
    widget.addSpacer();
    return widget;
  }
  const courses = data.courses.slice().sort((a,b) => a.period-b.period);
  const nowText = tomorrow ? null : hhmm(now);
  const current = tomorrow ? null : courses.find(c => c.startTime && c.endTime && c.startTime <= nowText && c.endTime > nowText);
  const next = tomorrow ? null : courses.find(c => c.startTime && c.startTime > nowText);
  const active = (current || next || {}).period;
  const width = smallWidgetWidth();
  const gap = 6;
  const columnWidth = Math.floor((width - 18 - gap) / 2);
  const rowHeight = width < 150 ? 21 : 23;
  for (let i=0;i<8;i+=2) {
    const row = widget.addStack(); row.layoutHorizontally(); row.spacing = gap;
    row.size = new Size(2 * columnWidth + gap, rowHeight);
    cell(row,courses[i],active,nowText,columnWidth,rowHeight);
    cell(row,courses[i+1],active,nowText,columnWidth,rowHeight);
    if (i<6) widget.addSpacer(1);
  }
  widget.addSpacer();
  const footer = widget.addStack(); footer.centerAlignContent();
  text(footer,(demo?"示例 · ":data.stale?"离线 · ":"")+(tomorrow?"明日放学":"今日放学"),10,C.muted);
  footer.addSpacer(); text(footer,data.dismissal||"未设置",13,C.gold,true);
  return widget;
}
function example(now) {
  const values = [["08:20","09:00","语文"],["09:10","09:50","数学"],["10:10","10:50","英语"],["11:00","11:40","美术"],["14:00","14:40","体育"],["14:50","15:30","基本活动课程"],["15:40","16:20","创意美术活动"]];
  return { day:now.getDay(), courses:values.map((c,i)=>({period:i+1,startTime:c[0],endTime:c[1],name:c[2]})), dismissal:"16:20" };
}
async function main() {
  let c = read(KEY);
  if (config.runsInApp) {
    const menu = new Alert(); menu.title="闪闪课表 v6"; menu.message="连接账号课表，或先查看小号组件示例。";
    menu.addAction("连接课表"); menu.addAction("预览已连接课表"); menu.addAction("查看示例"); menu.addAction("明日课表示例"); menu.addCancelAction("取消");
    const action = await menu.presentSheet();
    if (action < 0) return;
    if (action === 2 || action === 3) { const now=new Date(); const sample=example(now); await build({...sample,view:action===3?"tomorrow":"today"},now,ORIGINS[0],true).presentSmall(); return; }
    if (action === 0) {
      const input = new Alert(); input.title="连接课表"; input.message="粘贴闪闪计划设置页生成的完整连接码。";
      input.addTextField("连接码"); input.addAction("连接"); input.addCancelAction("取消");
      if (await input.presentAlert() < 0) return;
      let value; try { value = JSON.parse(input.textFieldValue(0).trim()); } catch (_) {}
      if (!validConnection(value)) { const a=new Alert(); a.title="连接码格式不正确"; a.addAction("好"); await a.presentAlert(); return; }
      remove(CACHE_KEY); remove(KEY + ".cache"); c=value; save(KEY,c);
    }
    const now=new Date(), data=await load(c,now); await build(data,now,c&&c.origin).presentSmall();
    return;
  }
  const now=new Date(), data=await load(c,now);
  Script.setWidget(build(data,now,c&&c.origin));
}
await main();
Script.complete();
