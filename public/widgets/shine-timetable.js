// 闪闪课表 · Scriptable 小号桌面组件
// 连接码从闪闪计划设置页生成。仅存入本机 Keychain，不写入脚本。
// icon-color: deep-green; icon-glyph: calendar-alt;
const KEY = "shine.timetable.widget.v1";
const CACHE_KEY = KEY + ".auto-cache";
const ORIGINS = ["https://shine-plan.vercel.app", "https://shine-plan-git-feat-dismissal-1f9542-121922144-qqcoms-projects.vercel.app"];
const C = { bg: "#FCF3E1", ink: "#6A4927", muted: "#977C54", done: "#AC9D85", line: "#E9D6B1", accent: "#F8E5AB", gold: "#99651C" };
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
// The approved star-hugging mascot, cropped from the confirmed cream design.
// Inline JPEG (120×92, 3 KB) avoids any external asset request.
const MASCOT_JPEG = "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";
function addMascot(stack, width) {
  try {
    const source = Image.fromData(Data.fromBase64String(MASCOT_JPEG));
    if (!source) return false;
    const art = stack.addImage(source);
    art.imageSize = new Size(width, width * 92 / 120);
    return true;
  } catch (_) { return false; }
}
function footerPill(parent,value,size,color,bold=false) {
  const pill = parent.addStack();
  pill.centerAlignContent();
  pill.setPadding(3,4,3,4);
  pill.cornerRadius = 10;
  pill.backgroundColor = new Color("#FFEAB9");
  text(pill,value,size,color,bold);
}
function build(data, now, origin, demo = false) {
  const widget = new ListWidget();
  widget.backgroundColor = new Color(C.bg);
  widget.setPadding(8,9,8,9); widget.spacing = 0;
  // Do not launch a browser on tap; leave interaction to Scriptable/iOS.
  widget.refreshAfterDate = new Date(now.getTime() + 15 * 60 * 1000);
  const tomorrow = data.view === "tomorrow";
  const target = targetFor(now, tomorrow ? "tomorrow" : "today");
  const head = widget.addStack(); head.centerAlignContent();
  text(head,tomorrow ? "明日课表" : "今日课表",12,C.ink,true);
  head.addSpacer(3);
  text(head,"✦",9,"#E5B54D",true);
  head.addSpacer();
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
  const rowHeight = width < 150 ? 20 : 23;
  for (let i=0;i<8;i+=2) {
    const row = widget.addStack(); row.layoutHorizontally(); row.spacing = gap;
    row.size = new Size(2 * columnWidth + gap, rowHeight);
    cell(row,courses[i],active,nowText,columnWidth,rowHeight);
    cell(row,courses[i+1],active,nowText,columnWidth,rowHeight);
    if (i<6) widget.addSpacer(1);
  }
  widget.addSpacer();
  const footer = widget.addStack(); footer.centerAlignContent();
  // Keep the art in its own footer column, never behind the eighth course.
  // Reserve extra label space when displaying an offline/demo notice.
  const prefix = demo ? "示例 · " : data.stale ? "离线 · " : "";
  const label = prefix + (tomorrow ? "明日放学" : "今日放学");
  footerPill(footer,label,prefix ? 8 : 9,C.ink);
  footer.addSpacer();
  const artWidth = Math.min(36, Math.max(22,width-18-(prefix ? 112 : 93)));
  addMascot(footer,artWidth);
  footer.addSpacer();
  footerPill(footer,data.dismissal||"未设置",width<150?12:13,C.gold,true);
  return widget;
}
function example(now) {
  const values = [["08:20","09:00","语文"],["09:10","09:50","数学"],["10:10","10:50","英语"],["11:00","11:40","美术"],["14:00","14:40","体育"],["14:50","15:30","基本活动课程"],["15:40","16:20","创意美术活动"]];
  return { day:now.getDay(), courses:values.map((c,i)=>({period:i+1,startTime:c[0],endTime:c[1],name:c[2]})), dismissal:"16:20" };
}
async function main() {
  let c = read(KEY);
  if (config.runsInApp) {
    const menu = new Alert(); menu.title="闪闪课表 v7"; menu.message="连接账号课表，或先查看小号组件示例。";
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
