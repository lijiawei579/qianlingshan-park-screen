const screen = document.querySelector("#screen");
const dashboard = document.querySelector("#dashboard");
const periodTools = document.querySelector("#lite-period");
const periodsNav = document.querySelector("#lite-periods");
const filters = document.querySelector("#lite-filters");
const dialog = document.querySelector("#dialog");
const dialogTitle = document.querySelector("#dialog-title");
const dialogContent = document.querySelector("#dialog-content");
const fullscreen = document.querySelector("#fullscreen");
if (location.hostname === "127.0.0.1" && location.port === "8769") {
  document.querySelector("#other-version").href = "http://127.0.0.1:8770/";
}
const beijingClock = new Intl.DateTimeFormat("sv-SE",{
  timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit",
  hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"
});
const calendarDate = beijingClock.format(new Date()).slice(0,10);
const state = {
  sources:{...initialSources,origins:"ticket"}, center:"video", flightScope:"all",
  flightMotion:!matchMedia("(prefers-reduced-motion: reduce)").matches,
  calendarDate, period:"today", date:calendarDate,
  origin:"inside", region:"south", heat:true, zoom:1, booking:"hours", forecastView:"values"
};
const periodNames = {today:"今日",yesterday:"昨日",month:"月",quarter:"季",year:"全年"};

const attr = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
})[character]);
const button = (label, action, value, classes = "small-btn", pressed = null) =>
  '<button class="' + classes + '" data-action="' + action + '" data-value="' + attr(value) + '"' +
  (pressed == null ? "" : ' aria-pressed="' + pressed + '"') + ">" + label + "</button>";
const panel = (title, meta, content, classes = "", body = "") =>
  '<section class="panel ' + classes + '"><div class="panel-head"><h2>' + title + '</h2>' +
  (meta ? '<div class="panel-meta">' + meta + '</div>' : "") +
  '</div><div class="panel-body ' + body + '">' + content + '</div></section>';
const metric = (name, value, unit, note, color, key) =>
  '<button class="metric tone-' + color + (number(value).length >= 9 ? ' metric-compact' : '') +
  '" data-action="detail" data-value="' + key + '"><span>' + name +
  '</span><strong>' + number(value) + (value == null ? "" : '<small>' + unit + '</small>') +
  '</strong><em>' + note + '</em></button>';
const rows = (items) => items.map(([label,value]) =>
  '<div class="status-row"><span>' + label + '</span><b>' + value + '</b></div>').join("");

const empty = (message) => '<div class="empty-state">' + message + '</div>';
const dateRange = (start,end) => start === end ? start : start + " 至 " + end;

const currentZone = () => zones.find((zone) => zone.id === state.region);

function rank(items, unit, color = "cyan", ceiling = Math.max(1,...items.map(([,value]) => value))) {
  return '<div class="rank-list">' + items.map(([name,value]) =>
    '<div class="rank-row tone-' + color + '"><span>' + name + '</span><i><span style="--bar:' +
    Math.min(value/ceiling*100,100) + '%"></span></i><b class="num">' + number(value) + unit + '</b></div>').join("") + "</div>";
}

function mapPanel(zone,grain) {
  const heatEnabled = state.heat && state.scenario !== "heat";
  const mapTools = centerTools("heat",grain);
  const pins = zones.map((item) =>
    '<button class="map-pin" style="--left:' + item.x + '%;--top:' + item.y + '%" data-action="region" data-value="' + item.id +
    '" aria-pressed="' + (item.id === zone.id) + '"><i aria-hidden="true">◆</i><span>' + item.name + '</span></button>'
  ).join("");
  const focus = '<div class="map-float map-focus"><span class="subtle">当前选中区域</span><strong>' + zone.name + '</strong><p class="subtle">' +
    zone.detail + (heatEnabled ? ' · 热度' + zone.heat : "") + '</p>' + button("查看区域详情 ↗","detail","region") + '</div>';
  return '<section class="panel map-panel"><div class="panel-head"><h2>景区客流热力图</h2>' + mapTools +
    '</div><div class="map-stage"><div class="map-content" style="--zoom:' + state.zoom + ';--origin-x:' + zone.x + '%;--origin-y:' + zone.y +
    '%"><canvas id="map-canvas" aria-label="黔灵山公园示意底图"></canvas><canvas id="heat-canvas" aria-hidden="true"' +
    (heatEnabled ? "" : " hidden") + '></canvas>' + pins +
    '</div>' + focus + '<div class="map-layers">' +
    button("热力图层","layer","heat","small-btn",state.heat) +
    button("重置","zoom","reset") +
    '</div><div class="map-compass" aria-hidden="true">N<i></i></div><div class="map-float map-zoom">' +
    '<button aria-label="放大地图" data-action="zoom" data-value="in">+</button><button aria-label="缩小地图" data-action="zoom" data-value="out">−</button></div></div>' +
    '<div class="map-footer"><span>示意底图 · 分区位置供演示</span>' +
    (heatEnabled ? '<span class="heat-legend">相对热度　低<i></i>高</span>' : '<span>' + (state.scenario === "heat" ? "热力暂不可用" : "热力图层已关闭") + '</span>') +
    '<span>百度LBS样例 · <span class="num">' + watch.heatTime + "</span></span></div></section>";
}

function table(headers,items) {
  return '<table class="detail-table"><thead><tr>' + headers.map((label) => "<th scope=\"col\">" + label + "</th>").join("") +
    '</tr></thead><tbody>' + items.map((record) => '<tr>' + record.map((value) => '<td>' + value + '</td>').join("") + '</tr>').join("") + '</tbody></table>';
}
function openDialog(title,html,wide = false) {
  dialogTitle.textContent = title;
  dialogContent.innerHTML = html;
  dialog.classList.toggle("wide",wide);
  if (!dialog.open) dialog.showModal();
  requestAnimationFrame(() => drawCharts(dialogContent));
}

function currentPeriod() {
  const date = state.period === "today" ? state.calendarDate : state.period === "yesterday" ? addDay(state.calendarDate,-1) : state.date;
  return statsRange(state.period === "today" || state.period === "yesterday" ? "day" : state.period,date);
}

function periodCutoff() {
  const annual = state.period === "year" && state.date.startsWith(annualTicketSnapshot.year);
  return annual && state.calendarDate >= ticketSnapshotDate ? ticketSnapshotDate : state.calendarDate;
}

function renderPeriod(start,end) {
  periodTools.innerHTML = '<span class="scene-label">统计周期</span><time class="lite-range">' + dateRange(start,end) + '</time>';
  periodsNav.innerHTML = Object.entries(periodNames).map(([id,label]) => button(label,"period",id,"period-key",state.period === id)).join("");
  const year = Number(state.date.slice(0,4));
  const currentYear = Number(state.calendarDate.slice(0,4));
  const option = (value,selected,label) => '<option value="' + value + '"' + (value === selected ? " selected" : "") + '>' + label + '</option>';
  const years = [...new Set([currentYear,2026,2025])].filter((value) => value <= currentYear).sort((first,second) => second-first);
  const yearSelect = '<select class="report-daily-select" id="lite-year" aria-label="选择年份">' +
    years.map((value) => option(value,year,value + " 年")).join("") + '</select>';
  let controls = ["month","quarter","year"].includes(state.period) ? yearSelect : "";
  if (state.period === "month") {
    const limit = year === currentYear ? Number(state.calendarDate.slice(5,7)) : 12;
    controls += '<select class="report-daily-select" id="lite-month" aria-label="选择月份">' +
      Array.from({length:limit},(_,index) => option(index+1,Number(state.date.slice(5,7)),index+1 + " 月")).join("") + '</select>';
  }
  if (state.period === "quarter") {
    const limit = year === currentYear ? quarterOf(state.calendarDate) : 4;
    controls += '<select class="report-daily-select" id="lite-quarter" aria-label="选择季度">' +
      Array.from({length:limit},(_,index) => option(index+1,quarterOf(state.date),"第 " + (index+1) + " 季度")).join("") + '</select>';
  }
  filters.innerHTML = controls;
}

function profileCards(report,start,end) {
  const selection = selectedProfile(report,start,end,"age");
  const {name,data,reference} = selection;
  const source = name + (reference ? " · 近期参考" : "");
  const age = data ? chartMarkup(data.age.map(([label]) => label),[
    {name:"占比",values:data.age.map(([,value]) => value),type:"bar",color:"cyan"}
  ],{percent:true,values:true,max:40,label:name + "游客年龄结构"}) +
    '<div class="chart-caption"><span>' + source + ' · ' + dateRange(...data.period) + '</span><span>' + data.sex + '</span></div>' : empty("暂无画像数据");
  return {
    origins:arrivalPanel(selectedProfile(report,start,end,"origins")),
    age:panel("游客画像",sourceControl("age","游客年龄结构",selection),age,"","chart-body"),
    stay:stayPanel(selectedProfile(report,start,end,"stay"))
  };
}

function entryChart(report,start,end) {
  if (!report.available.length) return panel("入园趋势","票务闸机",empty("暂无入园数据"));
  const hours = start === end;
  const monthly = state.period === "year" || state.period === "quarter" || report.dates.length > 31;
  let labels = watch.hours;
  let values = hourlyCounts(records[start],start);
  if (monthly) {
    const months = monthlyTotals(report);
    labels = months.map(({month}) => Number(month.slice(5)) + "月");
    values = months.map(({value}) => value);
  } else if (!hours) {
    labels = report.dates.map(shortDate);
    values = report.dates.map((date) => date <= report.cutoff ? records[date]?.count ?? null : null);
  }
  const title = hours ? "分时入园统计" : monthly ? "月度入园统计" : "逐日入园统计";
  return panel(title,"票务闸机 · 人次",
    chartMarkup(labels,[{name:"入园",values,type:"bar",color:"blue"}],{label:title,unit:"人次"}) +
    '<div class="chart-caption"><span>趋势演示</span><span>截至 ' + report.latestDate + (report.asOf ? " " + report.asOf : "") + '</span></div>',
    "","chart-body");
}

function drawVisible() {
  drawCharts(dashboard);
  const map = document.querySelector("#map-canvas");
  const heat = document.querySelector("#heat-canvas");
  const flight = document.querySelector("#flight-canvas");
  if (map) drawMap(map);
  if (heat && !heat.hidden) drawHeat(heat);
  if (flight) drawFlight(flight);
}

function render() {
  const focus = document.activeElement;
  const {start,end} = currentPeriod();
  const annual = state.period === "year" && start.startsWith(annualTicketSnapshot.year) && state.calendarDate >= ticketSnapshotDate;
  const report = reportFor(start,end,periodCutoff());
  const todaySelected = start === state.calendarDate && end === state.calendarDate;
  const grain = state.period;
  if (state.center === "flight" && !flightTitles[grain]) state.center = "trend";
  const reservationTotal = report.reservationDays.length && report.reservationDays.length === report.dates.length - report.upcoming.length ?
    report.reservations : null;
  graphDefinitions.length = 0;
  const activeProfile = profileCards(report,start,end);
  const zone = currentZone();
  renderPeriod(start,end);

  const observationIndex = watch.hours.indexOf(watch.time);
  const metrics = '<div class="metric-grid' + (todaySelected ? ' has-observation' : '') + '">' +
    entryMetric(annual ? annualTicketSnapshot.entries : report.available.length ? report.total : null,
      annual ? "票务闸机 · 原屏全年" : "票务闸机 · 演示","tickets") +
    reservationMetric(annual ? annualTicketSnapshot.reservations : reservationTotal,
      annual ? "票务系统 · 原屏全年" : reservationTotal != null ? "票务系统 · 演示" : "票务系统 · 暂无数据","tickets") +
    capacityStrip() + (todaySelected ? observationStrip(watch.observed[observationIndex],watch.time) : "") + '</div>';
  const forecast = todaySelected ? forecastPanel(watch.observed,watch.forecast,watch.time) :
    panel("入园概览","票务闸机",rows([["统计周期",start === end ? shortDate(start) : shortDate(start) + "–" + shortDate(end)],
        ["数据截至",report.latestDate || "—"],["入园趋势",report.available.length ? report.available.length + " 日记录" : "—"]]),"lite-forecast");
  const main = state.center === "video" ? videoPanel(grain) : state.center === "flight" ?
    flightPanel(report,start,end,grain) : state.center === "trend" ?
    cumulativeTrend(report,start,end,{grain,grouped:grain === "quarter" || grain === "year" || report.dates.length > 31}) : mapPanel(zone,grain);
  dashboard.innerHTML = '<div class="left">' + metrics + '<div class="left-lower">' + activeProfile.origins + distributionPanel() +
    '</div></div><div class="center">' + main + '<div class="lower">' + activeProfile.age + entryChart(report,start,end) +
    '</div></div><div class="right">' + forecast + activeProfile.stay + bookingPanel(state.booking) + '</div>';
  if (focus?.dataset.source) dashboard.querySelector('[data-source="' + focus.dataset.source + '"]')?.focus({preventScroll:true});
  else if (focus?.id) document.getElementById(focus.id)?.focus({preventScroll:true});
  else if (focus?.dataset.action) {
    [...screen.querySelectorAll("[data-action]")].find((item) =>
      item.dataset.action === focus.dataset.action && item.dataset.value === focus.dataset.value && item.className === focus.className)?.focus({preventScroll:true});
  }
  requestAnimationFrame(drawVisible);
}

function detail(key) {
  if (key === "region") {
    const zone = currentZone();
    openDialog(zone.name,"<p>" + zone.detail + (state.heat ? " · 相对热度" + zone.heat : "") + "</p>");
  } else if (key === "tickets") {
    const {start,end} = currentPeriod();
    const stats = reportFor(start,end,periodCutoff());
    openDialog("票务数据",table(["日期","入园人次","预约人次"],stats.available.map((date) =>
      [date,number(records[date].count),number(records[date].reservations)])) + (stats.available.length ? "" : "<p>暂无记录</p>"));
  }
}

document.addEventListener("click",(event) => {
  const node = event.target.closest("[data-action]");
  if (!node) return;
  const {action,value} = node.dataset;
  switch (action) {
    case "period": state.period = value; break;
    case "booking": state.booking = value; break;
    case "forecast-view": state.forecastView = value; break;
    case "center": state.center = value; break;
    case "flight-scope": state.flightScope = value; break;
    case "flight-motion": state.flightMotion = !state.flightMotion; break;
    case "origin": state.origin = value; break;
    case "region": state.region = value; break;
    case "layer": state.heat = !state.heat; break;
    case "zoom": state.zoom = value === "reset" ? 1 : Math.max(1,Math.min(1.8,Math.round((state.zoom + (value === "in" ? .2 : -.2)) * 10)/10)); break;
    case "detail": detail(value); return;
    default: return;
  }
  render();
});
dashboard.addEventListener("change",(event) => {
  const {dataset,value} = event.target;
  if (!(dataset.source in state.sources)) return;
  state.sources[dataset.source] = value;
  render();
});
filters.addEventListener("change",(event) => {
  const {id,value} = event.target;
  const year = state.date.slice(0,4);
  if (id === "lite-year") {
    const next = value + state.date.slice(4);
    state.date = next > state.calendarDate ? state.calendarDate : next;
  } else if (id === "lite-month") state.date = monthDate(year,Number(value));
  else if (id === "lite-quarter") state.date = monthDate(year,Number(value)*3-2);
  else return;
  render();
});
dialog.addEventListener("click",(event) => { if (event.target === dialog) dialog.close(); });
fullscreen.addEventListener("click",async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    openDialog("全屏展示","<p>可使用浏览器的全屏功能。</p>");
  }
});
function updateClock() {
  const time = beijingClock.format(new Date());
  document.querySelector("#wall-clock").textContent = time;
  const date = time.slice(0,10);
  if (date !== state.calendarDate) {
    state.calendarDate = date;
    activateDailySample(date);
    render();
  }
}
function resize() {
  screen.style.setProperty("--scale",Math.min(innerWidth / 1680,innerHeight / 945));
  requestAnimationFrame(drawVisible);
}
window.addEventListener("resize",resize);
activateDailySample(state.calendarDate);
updateClock();
setInterval(updateClock,1000);
render();
resize();
