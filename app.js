const screen = document.querySelector("#screen");
const dashboard = document.querySelector("#dashboard");
const periodTools = document.querySelector("#lite-period");
const periodsNav = document.querySelector("#lite-periods");
const filters = document.querySelector("#lite-filters");
const dialog = document.querySelector("#dialog");
const dialogTitle = document.querySelector("#dialog-title");
const dialogContent = document.querySelector("#dialog-content");
const fullscreen = document.querySelector("#fullscreen");
if (location.hostname === "127.0.0.1" && location.port === "8768") {
  document.querySelector("#other-version").href = "http://127.0.0.1:8767/";
}
const beijingClock = new Intl.DateTimeFormat("sv-SE",{
  timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit",
  hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"
});
const calendarDate = beijingClock.format(new Date()).slice(0,10);
const state = {
  calendarDate, period:"today", date:calendarDate, custom:null,
  profileSource:"lbs", origin:"inside", region:"south", heat:true, cameras:true, zoom:1, booking:"hours", forecastView:"values"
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
const cameraAvailable = (zone) => zone.state === "sample" && state.scenario !== "restricted";

function rank(items, unit, color = "cyan", ceiling = Math.max(1,...items.map(([,value]) => value))) {
  return '<div class="rank-list">' + items.map(([name,value]) =>
    '<div class="rank-row tone-' + color + '"><span>' + name + '</span><i><span style="--bar:' +
    Math.min(value/ceiling*100,100) + '%"></span></i><b class="num">' + number(value) + unit + '</b></div>').join("") + "</div>";
}

function cameraVisual(zone, inline = false) {
  if (state.scenario === "restricted" && zone.camera) return '<div class="camera-visual">当前演示角色无监控访问权限</div>';
  if (!zone.camera) return '<div class="camera-visual">该区域暂无监控覆盖</div>';
  if (zone.state === "offline") return '<div class="camera-visual">点位离线<br>建议联系现场值班人员</div>';
  return '<div class="camera-visual"><img src="assets/camera-south.jpg" alt="南大门出口2监控样帧"><span class="camera-overlay">脱敏样帧</span>' +
    (inline ? button("查看大图 ↗","camera",zone.id,"camera-open small-btn") : "") + "</div>";
}

function mapPanel(zone) {
  const heatEnabled = state.heat && state.scenario !== "heat";
  const mapTools = '<div class="map-tools">' + button("客流热力","layer","heat","small-btn",state.heat) +
    button("监控点位","layer","cameras","small-btn",state.cameras) + button("重置","zoom","reset") + "</div>";
  const pins = zones.map((item) =>
    '<button class="map-pin" style="--left:' + item.x + '%;--top:' + item.y + '%" data-action="region" data-value="' + item.id +
    '" aria-pressed="' + (item.id === zone.id) + '"><i aria-hidden="true">◆</i><span>' + item.name + '</span></button>' +
    (state.cameras && item.camera ?
      '<button class="map-pin camera-pin ' + item.state + '" style="--left:' + item.px + '%;--top:' + item.py +
      '%" data-action="camera" data-value="' + item.id + '" aria-label="查看' + item.camera + '"><i aria-hidden="true">▣</i></button>' : "")
  ).join("");
  const focus = '<div class="map-float map-focus"><span class="subtle">当前选中区域</span><strong>' + zone.name + '</strong><p class="subtle">' +
    zone.detail + (heatEnabled ? ' · 热度' + zone.heat : "") + '</p>' + button(zone.camera ? "查看监控点位 ↗" : "查看区域详情 ↗",zone.camera ? "camera" : "detail",zone.camera ? zone.id : "region") + '</div>';
  return '<section class="panel map-panel"><div class="panel-head"><h2>景区客流热力图</h2>' + mapTools +
    '</div><div class="map-stage"><div class="map-content" style="--zoom:' + state.zoom + ';--origin-x:' + zone.x + '%;--origin-y:' + zone.y +
    '%"><canvas id="map-canvas" aria-label="黔灵山公园示意底图"></canvas><canvas id="heat-canvas" aria-hidden="true"' +
    (heatEnabled ? "" : " hidden") + '></canvas>' + pins +
    '</div>' + focus + '<div class="map-compass" aria-hidden="true">N<i></i></div><div class="map-float map-zoom">' +
    '<button aria-label="放大地图" data-action="zoom" data-value="in">+</button><button aria-label="缩小地图" data-action="zoom" data-value="out">−</button></div></div>' +
    '<div class="map-footer"><span>示意底图 · 分区位置供演示</span>' +
    (heatEnabled ? '<span class="heat-legend">相对热度　低<i></i>高</span>' : '<span>' + (state.scenario === "heat" ? "热力暂不可用" : "热力图层已关闭") + '</span>') +
    '<span>百度LBS样例 · <span class="num">' + watch.heatTime + "</span></span></div></section>";
}

function selectedProfile(report, start, end) {
  if (state.profileSource === "ticket") return {name:"票务", basis:"票务游客画像示例", data:ticketProfileFor(report), reference:false};
  const matching = !report.upcoming.length && [profile,referenceProfile].find((sample) =>
    start === sample.period[0] && end === sample.period[1]);
  const data = matching || (referenceProfile.period[1] <= state.calendarDate ? referenceProfile : null);
  return {name:"百度 LBS", basis:"统计区域内可识别的到访样本", data, reference:!matching && Boolean(data)};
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

function showCamera(id) {
  const zone = zones.find((item) => item.id === id);
  if (!zone) return;
  const restricted = state.scenario === "restricted" && zone.camera;
  openDialog(zone.camera ?? zone.name, cameraVisual(zone) +
    '<p>' + (restricted ? "请通过有权限的值班人员调看，或联系现场核实。" :
      zone.state === "sample" ? "画面为经脱敏处理的监控样帧。联调后此处展示已授权的视频流。" : zone.action) + "</p>" +
    (cameraAvailable(zone) ? '<div>' + button("放大监控画面","camera-full",zone.id) + "</div>" : ""), true);
}

function currentPeriod() {
  if (state.period === "custom") return state.custom;
  const date = state.period === "today" ? state.calendarDate : state.period === "yesterday" ? addDay(state.calendarDate,-1) : state.date;
  return statsRange(state.period === "today" || state.period === "yesterday" ? "day" : state.period,date);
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
  filters.innerHTML = controls + button("自定义区间","detail","range","small-btn",state.period === "custom");
}

function profileCards(selection) {
  const {name,data,reference} = selection;
  const date = data ? dateRange(...data.period) : "";
  const source = name + (reference ? " · 近期参考" : "");
  const tabs = '<div class="lite-profile-tabs" role="group" aria-label="游客画像来源">' +
    button("票务","profile","ticket","small-btn",state.profileSource === "ticket") +
    button("百度 LBS","profile","lbs","small-btn",state.profileSource === "lbs") + "</div>";
  const noProfile = empty("暂无画像数据");
  const origins = data ? '<div class="rank-switch">' +
    button("省内城市","origin","inside","small-btn",state.origin === "inside") +
    button("省外省份","origin","outside","small-btn",state.origin === "outside") + '</div>' +
    rank(data[state.origin],"%","cyan") + '<p class="section-note num">' + date + '</p>' : noProfile;
  const age = data ? chartMarkup(data.age.map(([label]) => label),[
    {name:"占比",values:data.age.map(([,value]) => value),type:"bar",color:"cyan"}
  ],{percent:true,values:true,max:40,label:name + "游客年龄结构"}) +
    '<div class="chart-caption"><span>' + source + '</span><span>' + data.sex + '</span></div>' : noProfile;
  const distribution = data ? '<div class="ring-wrap"><div class="ring" style="--split:' + data.local +
    '%"><span><b class="num">' + data.local + '%</b>省内游客</span></div><div class="ring-list">' +
    '<div><span><i style="--key:#52dcef"></i>省内</span><b class="num">' + data.local + '%</b></div>' +
    '<div><span><i style="--key:#559dff"></i>省外</span><b class="num">' + (100-data.local).toFixed(1) + '%</b></div></div></div>' +
    '<p class="section-note num">' + date + '</p>' : noProfile;
  return {
    origins:panel("地区来源排行榜",source,origins,"rank-panel lite-origin"),
    age:panel("游客画像",tabs,age,"","chart-body"),
    distribution:panel("游客分布",source,distribution,"lite-ring")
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

function forecastPanel(observationIndex) {
  const showTrend = state.forecastView === "trend";
  const tabs = '<div class="forecast-tabs" role="group" aria-label="客流预测视图">' +
    button("数值","forecast-view","values","small-btn",!showTrend) +
    button("趋势","forecast-view","trend","small-btn",showTrend) + "</div>";
  if (showTrend) {
    const legend = '<div class="chart-legend forecast-legend"><span><i></i>在园估算</span><span><i></i>在园预测</span></div>';
    const chart = chartMarkup(watch.hours.map((hour) => hour.slice(0,2) + "时"),[
      {name:"在园估算",values:watch.observed,color:"cyan",fill:true},
      {name:"在园预测",values:watch.forecast,color:"gold",dashed:true}
    ],{label:"今日在园客流预测趋势",max:8000,divider:observationIndex,unit:"人",left:37,labelWidth:38});
    return panel("后续客流预测",tabs,legend + chart +
      '<div class="chart-caption"><span>百度 LBS · 人</span><span>预测发布 ' + watch.forecastTime + '</span></div>',
      "lite-forecast","chart-body");
  }
  const peak = Math.max(...watch.forecast.slice(observationIndex+1).filter((value) => value != null));
  const peakTime = watch.hours[watch.forecast.indexOf(peak)];
  return panel("后续客流预测",tabs,
    '<div class="forecast-main"><strong>' + number(peak) + '<small>人</small></strong><span>' + peakTime + ' 预计在园峰值</span></div>' +
    rows([["预计全天累计到访",number(watch.estimatedVisits) + " 人次"]]) +
    '<span class="lite-summary-note">百度 LBS · 预测发布 ' + watch.forecastTime + '</span>',"lite-forecast");
}

function drawVisible() {
  drawCharts(dashboard);
  drawMap(document.querySelector("#map-canvas"));
  const heat = document.querySelector("#heat-canvas");
  if (!heat.hidden) drawHeat(heat);
}

function render() {
  const focus = document.activeElement;
  const {start,end} = currentPeriod();
  const annual = state.period === "year" && start.startsWith(annualTicketSnapshot.year) && state.calendarDate >= ticketSnapshotDate;
  const report = reportFor(start,end,annual ? ticketSnapshotDate : state.calendarDate);
  const todaySelected = start === state.calendarDate && end === state.calendarDate;
  const reservationTotal = report.reservationDays.length && report.reservationDays.length === report.dates.length - report.upcoming.length ?
    report.reservations : null;
  graphDefinitions.length = 0;
  const activeProfile = profileCards(selectedProfile(report,start,end));
  const zone = currentZone();
  renderPeriod(start,end);

  const metrics = '<div class="metric-grid">' +
    metric("累计入园数",annual ? annualTicketSnapshot.entries : report.available.length ? report.total : null,
      "人次",annual ? "票务闸机 · 原屏全年" : "票务闸机 · 演示","cyan","tickets") +
    metric("预约入园数",annual ? annualTicketSnapshot.reservations : reservationTotal,
      "人次",annual ? "票务系统 · 原屏全年" : reservationTotal != null ? "票务系统 · 演示" : "暂无预约数据","mint","tickets") +
    capacityStrip() + '</div>';
  const lbstime = watch.hours.indexOf(watch.time);
  const overview = panel("值守概况",todaySelected ? watch.time : "当日监测",
    rows(todaySelected ? [
      ["当前估算在园",'<span class="observation-value num">' + number(watch.observed[lbstime]) + '</span> 人'],
      ["热力更新时间",watch.heatTime],["监控样例","南大门出口2"]
    ] : [["热力更新时间",watch.heatTime],["监控样例","南大门出口2"]]),"lite-overview");
  const monitor = panel("重点区域监控",button("点位列表","detail","camera-list"),
    cameraVisual(zone,true) + '<div class="camera-meta"><span>' + (zone.camera ?? zone.name) + '</span><span class="state">' +
    (zone.state === "sample" ? "样帧" : zone.state === "offline" ? "离线" : "暂无点位") + '</span></div>',"camera-panel");
  const forecast = todaySelected ? forecastPanel(lbstime) :
    panel("入园概览","票务闸机",rows([["统计周期",start === end ? shortDate(start) : shortDate(start) + "–" + shortDate(end)],
        ["数据截至",report.latestDate || "—"],["入园趋势",report.available.length ? report.available.length + " 日记录" : "—"]]),"lite-forecast");
  dashboard.innerHTML = '<div class="left">' + metrics + overview + '<div class="left-lower">' + activeProfile.origins + monitor +
    '</div></div><div class="center">' + mapPanel(zone) + '<div class="lower">' + activeProfile.age + entryChart(report,start,end) +
    '</div></div><div class="right">' + forecast + activeProfile.distribution + bookingPanel(state.booking) + '</div>';
  if (focus?.id) document.getElementById(focus.id)?.focus({preventScroll:true});
  else if (focus?.dataset.action) {
    [...screen.querySelectorAll("[data-action]")].find((item) =>
      item.dataset.action === focus.dataset.action && item.dataset.value === focus.dataset.value && item.className === focus.className)?.focus({preventScroll:true});
  }
  requestAnimationFrame(drawVisible);
}

function detail(key) {
  if (key === "range") {
    const current = currentPeriod();
    const end = current.end > state.calendarDate ? state.calendarDate : current.end;
    openDialog("选择统计区间",'<form class="date-form" id="range-form"><label>开始日期 <input type="date" name="start" value="' +
      current.start + '" max="' + state.calendarDate + '" required></label><label>结束日期 <input type="date" name="end" value="' + end +
      '" max="' + state.calendarDate + '" required></label><p class="form-message" role="status"></p><div><button class="small-btn" type="submit">应用日期</button></div></form>');
  } else if (key === "region") {
    const zone = currentZone();
    openDialog(zone.name,"<p>" + zone.detail + " · 相对热度" + zone.heat + "</p><p>" + zone.action + "</p>");
  } else if (key === "camera-list") {
    openDialog("监控点位列表",table(["点位","状态","操作"],zones.filter((zone) => zone.camera).map((zone) => [
      zone.camera,zone.state === "sample" ? "脱敏样帧" : "离线示例",button("查看点位","camera",zone.id)
    ])));
  } else if (key === "tickets") {
    const {start,end} = currentPeriod();
    const stats = reportFor(start,end,state.calendarDate);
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
    case "profile": state.profileSource = value; break;
    case "origin": state.origin = value; break;
    case "region": state.region = value; break;
    case "layer": state[value] = !state[value]; break;
    case "zoom": state.zoom = value === "reset" ? 1 : Math.max(1,Math.min(1.8,Math.round((state.zoom + (value === "in" ? .2 : -.2)) * 10)/10)); break;
    case "detail": detail(value); return;
    case "camera": showCamera(value); return;
    case "camera-full": {
      const visual = dialogContent.querySelector(".camera-visual");
      if (visual?.requestFullscreen) visual.requestFullscreen().catch(() => dialog.classList.add("frame-expanded"));
      else dialog.classList.add("frame-expanded");
      return;
    }
    default: return;
  }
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
dialog.addEventListener("submit",(event) => {
  if (event.target.id !== "range-form") return;
  event.preventDefault();
  const values = new FormData(event.target);
  const start = values.get("start");
  const end = values.get("end");
  if (!start || !end || start > end || end > state.calendarDate || end > addDay(start,365)) {
    event.target.querySelector(".form-message").textContent = "请选择顺序有效的日期区间，最多 366 天。";
    return;
  }
  state.custom = {start,end};
  state.period = "custom";
  dialog.close();
  render();
});
dialog.addEventListener("click",(event) => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener("close",() => dialog.classList.remove("frame-expanded"));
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
