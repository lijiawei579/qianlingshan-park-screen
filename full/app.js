const screen = document.querySelector("#screen");
const dashboard = document.querySelector("#dashboard");
const periodTools = document.querySelector("#period-tools");
const holidayTools = document.querySelector("#holiday-tools");
const dialog = document.querySelector("#dialog");
const dialogTitle = document.querySelector("#dialog-title");
const dialogContent = document.querySelector("#dialog-content");
const fullscreen = document.querySelector("#fullscreen");
if (location.hostname === "127.0.0.1" && location.port === "8770") {
  document.querySelector("#other-version").href = "http://127.0.0.1:8769/";
}
const beijingClock = new Intl.DateTimeFormat("sv-SE",{
  timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit",
  hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"
});
const currentYear = beijingClock.format(new Date()).slice(0,4);
const state = {
  sources:{...initialSources}, center:"heat", reportCenter:"trend", flightScope:"all", forecastView:"values",
  flightMotion:!matchMedia("(prefers-reduced-motion: reduce)").matches,
  mode:"watch", region:"south", heat:true, zoom:1, scenario:"normal",
  calendarDate:beijingClock.format(new Date()).slice(0,10), year:currentYear,
  preset:null, start:null, end:null, day:null, origin:"inside",booking:"hours",
  stats:{grain:"day",date:beijingClock.format(new Date()).slice(0,10),quick:"today",day:null}
};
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
const badge = (label, color = "") => '<span class="state ' + color + '"><i class="light"></i>' + label + '</span>';
const legend = (items) => '<div class="chart-legend">' + items.map(([color,label]) =>
  '<span><i style="--key:' + palette[color] + '"></i>' + label + '</span>').join("") + "</div>";
const empty = (message) => '<div class="empty-state">' + message + '</div>';
const dateRange = (start,end) => start === end ? start : start + " 至 " + end;
const dateShortRange = ([start,end]) => shortDate(start) + " 至 " + shortDate(end);
const currentZone = () => zones.find((zone) => zone.id === state.region);

function updateClock() {
  const now = new Date();
  const localTime = beijingClock.format(now);
  const clock = document.querySelector("#wall-clock");
  clock.textContent = localTime;
  clock.dateTime = now.toISOString();
  const calendarDate = localTime.slice(0,10);
  if (state.calendarDate !== calendarDate) {
    state.calendarDate = calendarDate;
    activateDailySample(calendarDate);
    if (!state.preset) setYear(state.year);
    if (state.preset === "today") selectToday();
    if (state.stats.quick === "today") setStats("day",calendarDate,"today");
    if (state.stats.quick === "yesterday") setStats("day",addDay(calendarDate,-1),"yesterday");
    update();
  }
}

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

function watchPage() {
  const zone = currentZone();
  const observationMissing = state.scenario === "missing";
  const observationDelayed = state.scenario === "delayed";
  const predictionMissing = state.scenario === "forecast";
  const zero = state.scenario === "zero";
  const observationIndex = watch.hours.indexOf(watch.time);
  const delayedTime = watch.hours[observationIndex - 1];
  const observed = observationMissing ? watch.observed.map(() => null) : observationDelayed ?
    watch.observed.map((value,index) => index >= observationIndex ? null : value) : watch.observed;
  const observedTime = observationDelayed ? delayedTime : watch.time;
  const observation = observed.filter((value) => value != null).at(-1);
  const forecast = predictionMissing ? watch.forecast.map(() => null) : watch.forecast;
  const hourlyEntries = zero ? watch.hourlyEntries.map((value) => value == null ? null : 0) : watch.hourlyEntries;
  const heatAvailable = state.scenario !== "heat";

  const regionList = '<div class="region-rows">' + zones.map((item) =>
    '<button class="region-row" data-action="region" data-value="' + item.id + '" aria-pressed="' + (item.id === zone.id) +
    '"><span class="region-icon" aria-hidden="true">◇</span><span><b>' + item.name + '</b><small>' +
    item.detail + '</small></span><em class="' + item.tone + '">' +
    (heatAvailable ? item.heat : "热度暂无") + '</em></button>').join("") + '</div><div class="region-panel-footer">' +
    button("查看分区","detail","region") + "</div>";
  const first = '<div class="metric-grid has-observation">' +
    entryMetric(zero ? 0 : watch.entries,"票务闸机 · " + watch.time,"ticket") +
    reservationMetric(watch.reservations,"票务系统 · " + watch.time,"ticket") + capacityStrip() +
    observationStrip(observation,observationMissing ? "" : observedTime + (observationDelayed ? " 延迟" : "")) + "</div>";
  const lower = '<div class="lower watch-lower">' +
    panel("分时入园","票务闸机 · 人次",
      legend([["mint","入园人次"]]) +
      chartMarkup(watch.hours,[{name:"入园",values:hourlyEntries,color:"mint",type:"bar"}],
        {max:3000,unit:"人次",label:"今日分时入园演示"}) +
      '<div class="chart-caption"><span>今日截至 ' + watch.time + '</span><span>' + (zero ? "有效零值" : "分时演示") + '</span></div>',"", "chart-body") + "</div>";
  const date = state.calendarDate;
  const main = state.center === "video" ? videoPanel() : state.center === "trend" ?
    cumulativeTrend(reportFor(date,date,date),date,date,{zero}) : mapPanel(zone);
  return '<div class="left">' + first + panel("重点区域", "百度LBS相对热度",regionList,"region-list") +
    '</div><div class="center">' + main + lower + '</div><div class="right">' +
    forecastPanel(observed,forecast,observationMissing ? "" : observedTime) + distributionPanel() + bookingPanel(state.booking) + "</div>";
}

function reportCutoff() {
  if (state.mode === "report" && state.preset in holidayNames) return addDay(state.calendarDate,-1);
  const annual = state.mode === "stats" && state.stats.grain === "year" && state.stats.date.startsWith(annualTicketSnapshot.year);
  return annual && state.calendarDate >= ticketSnapshotDate ? ticketSnapshotDate : state.calendarDate;
}

function currentPeriod() {
  if (state.mode === "stats") return statsRange(state.stats.grain,state.stats.date);
  return {start:state.start,end:state.end};
}

function profilePanels(report,start,end) {
  const ageSelection = selectedProfile(report,start,end,"age");
  const {name,data,reference} = ageSelection;
  const meta = reference ? name + " · 近期参考" : name;
  const dates = data ? dateRange(...data.period) : "";
  const age = panel("游客年龄结构",sourceControl("age","游客年龄结构",ageSelection),data ?
    chartMarkup(data.age.map(([label]) => label),[{name:"占比",values:data.age.map(([,value]) => value),type:"bar",color:"cyan"}],
      {max:40,percent:true,values:true,label:name + "游客年龄结构"}) +
    '<div class="chart-caption"><span>' + meta + ' · ' + dates + '</span><span>' + data.sex + '</span></div>' :
      empty("该来源暂无所选时段画像"),"","chart-body");
  const origins = selectedProfile(report,start,end,"origins");
  const right = '<div class="right report-right">' + stayPanel(selectedProfile(report,start,end,"stay")) +
    bookingPanel(state.booking) + '</div>';
  const detail = '<div class="region-panel-footer">' +
    button(origins.source === "lbs" ? "画像与兴趣偏好" : "查看票务画像","detail","profile") + '</div>';
  return {origin:arrivalPanel(origins,detail),age,right};
}

function reportPage() {
  const stats = state.mode === "stats";
  const {start,end} = currentPeriod();
  if (!start) return '<section class="panel holiday-empty"><div class="empty-state"><div><h3>' + state.year + ' 年' +
    (holidayCalendar[state.year] ? '的法定节假日尚未开始' : '的法定节假日日程待更新') +
    '</h3><p>可切换年份查看已开始的假期。</p></div></div></section>';
  const annualSnapshot = stats && state.stats.grain === "year" && start.startsWith(annualTicketSnapshot.year) && state.calendarDate >= ticketSnapshotDate;
  const report = reportFor(start,end,reportCutoff());
  const selection = profilePanels(report,start,end);
  const previousDay = stats ? state.stats.day : state.day;
  const selectedDay = previousDay && report.dates.includes(previousDay) && previousDay <= report.cutoff ?
    previousDay : (report.available.at(-1) ?? start);
  const dayRecord = selectedDay <= report.cutoff ? records[selectedDay] : null;
  const values = hourlyCounts(dayRecord,selectedDay);
  const dailyRecord = start === end ? records[start] : null;
  const enoughReservations = report.reservationDays.length > 0 && report.reservationDays.length === report.dates.length - report.upcoming.length;
  const coverage = annualSnapshot ? badge("全年截图") : !report.available.length ? badge("暂无数据","off") :
    report.upcoming.length || report.asOf ? badge("统计进行中","warn") : badge("演示样例");
  const lead = '<div class="metric-grid">' +
    entryMetric(annualSnapshot ? annualTicketSnapshot.entries : report.available.length ? report.total : null,
      annualSnapshot ? "票务闸机 · 原屏全年" : dailyRecord?.source ? "票务闸机 · 原屏截图" :
        dailyRecord?.asOf ? "票务闸机 · " + dailyRecord.asOf : "票务闸机 · 区间演示","report-ticket") +
    reservationMetric(annualSnapshot ? annualTicketSnapshot.reservations : enoughReservations ? report.reservations : null,
      annualSnapshot ? "票务系统 · 原屏全年" : enoughReservations ? "票务系统 · 演示" : "票务系统 · 暂无数据","report-ticket") + capacityStrip() + "</div>";
  const summary = panel(stats ? "统计摘要" : "汇报摘要",coverage,rows([
    ["入园数据截至",report.latestDate ? report.latestDate + (report.asOf ? " " + report.asOf : "") : "暂无数据"],
    ["入园趋势",report.available.length ? report.available.length + " 日记录" : "暂无数据"],
    ["预约入园数据",annualSnapshot ? "原屏全年截图" : enoughReservations ? "演示样例" : "暂无预约数据"]
  ]) + button("查看日期明细","detail","report-ticket"),"report-summary");
  const grain = stats ? state.stats.grain : null;
  const grouped = ["quarter","year"].includes(grain);
  const months = grouped ? monthlyTotals(report) : [];
  const selectDay = '<select id="day-select" class="report-daily-select" aria-label="分时入园日期">' + report.dates.map((date) =>
    '<option value="' + date + '"' + (date === selectedDay ? " selected" : "") +
    (date > report.cutoff ? " disabled" : "") + ">" + shortDate(date) +
    (date > report.cutoff ? " · 超出统计期" : "") + "</option>").join("") + "</select>";
  const hourly = (color) => chartMarkup(watch.hours,[{name:"入园",values,type:"bar",color}],
    {unit:"人次",label:"单日分时入园演示"});
  const onClick = start === end ? undefined : (index) => {
    if (grouped) {
      const date = months[index].month + "-01";
      if (date > state.calendarDate) return;
      setStats("month",date);
    } else {
      const date = report.dates[index];
      if (date > report.cutoff) return;
      if (stats) state.stats.day = date;
      else state.day = date;
    }
    update();
  };
  const drill = grouped ? '<select id="stats-drill-month" class="report-daily-select" aria-label="下钻月份"><option value="">下钻月份</option>' +
    months.filter(({month}) => month + "-01" <= state.calendarDate).map(({month}) =>
      '<option value="' + month + '">' + Number(month.slice(5)) + ' 月</option>').join("") + "</select>" : "";
  const view = state.reportCenter;
  const main = view === "video" ? videoPanel(grain) : view === "heat" ? mapPanel(currentZone(),grain) :
    view === "flight" && flightTitles[grain] ? flightPanel(report,start,end,grain) :
      cumulativeTrend(report,start,end,{grain,grouped,onClick,drill});
  const lower = '<div class="lower">' + panel("单日分时入园",selectDay,
    (dayRecord ? hourly("mint") : empty("此日暂无分时入园数据")) +
    '<div class="chart-caption"><span>票务闸机 · 人次</span><span>分时演示</span></div>',"","chart-body") + selection.age + "</div>";
  return '<div class="left">' + lead + summary + selection.origin + '</div><div class="center">' + main + lower + '</div>' + selection.right;
}

function statsTools() {
  const {grain,date,quick} = state.stats;
  const calendarDate = state.calendarDate;
  const year = date.slice(0,4);
  const yearNow = Number(calendarDate.slice(0,4));
  const years = [...new Set([2025,2026,yearNow,Number(year)])].filter((value) => value <= yearNow).sort((a,b) => b-a);
  const options = (values,selected,label) => values.map((value) => '<option value="' + value + '"' +
    (String(value) === String(selected) ? " selected" : "") + ">" + label(value) + "</option>").join("");
  const selectYear = '<select id="stats-year" aria-label="客流统计年份">' + options(years,year,(value) => value + " 年") + "</select>";
  let controls;
  if (grain === "day") {
    controls = button("今日","stats-quick","today","small-btn",quick === "today") +
      button("昨日","stats-quick","yesterday","small-btn",quick === "yesterday") +
      '<label>选日期 <input type="date" id="stats-date" value="' + date + '" max="' + calendarDate + '"></label>';
  } else if (grain === "month") {
    const lastMonth = Number(year) === yearNow ? Number(calendarDate.slice(5,7)) : 12;
    controls = button("本月","stats-quick","current","small-btn",date.slice(0,7) === calendarDate.slice(0,7)) + selectYear +
      '<select id="stats-month" aria-label="选择月份">' + options(Array.from({length:lastMonth},(_,index) => index+1),
        Number(date.slice(5,7)),(value) => value + " 月") + '</select>';
  } else if (grain === "quarter") {
    const lastQuarter = Number(year) === yearNow ? quarterOf(calendarDate) : 4;
    controls = button("本季","stats-quick","current","small-btn",year === calendarDate.slice(0,4) && quarterOf(date) === quarterOf(calendarDate)) +
      selectYear + '<select id="stats-quarter" aria-label="选择季度">' +
      options(Array.from({length:lastQuarter},(_,index) => index+1),quarterOf(date),(value) => "第 " + value + " 季度") + "</select>";
  } else controls = '<span class="scene-label">全年</span>' + selectYear;
  const tabs = Object.entries(statsGrains).map(([id,label]) =>
    button(label,"stats-grain",id,"small-btn stats-tab",grain === id)).join("");
  return '<div class="stats-toolbar"><nav class="stats-tabs" aria-label="统计粒度">' + tabs +
    '</nav><div class="stats-controls">' + controls + "</div></div>";
}

function renderPeriodTools() {
  holidayTools.hidden = state.mode === "watch";
  if (state.mode === "watch") {
    periodTools.innerHTML = '<span class="scene-label">今日值守</span><time datetime="' + state.calendarDate + '">' + state.calendarDate +
      '</time>' + button("今日","mode","watch","small-btn",true) +
      button("昨日","stats-quick","yesterday") + button("全年","watch-annual","year");
    return;
  }
  if (state.mode === "stats") {
    const {label} = currentPeriod();
    periodTools.innerHTML = '<span class="scene-label">统计区间</span><span class="num">' + label + "</span>";
    holidayTools.innerHTML = statsTools();
    return;
  }
  const yearNow = state.calendarDate.slice(0,4);
  const years = [...new Set([...Object.keys(holidayCalendar), yearNow, state.year])].sort().reverse();
  periodTools.innerHTML = '<label class="scene-label" for="report-year">统计年份</label><select id="report-year" aria-controls="holiday-tools dashboard">' +
    years.map((year) => '<option value="' + year + '"' + (state.year === year ? " selected" : "") + ">" + year + " 年</option>").join("") +
    '</select>' + (state.start && !(state.preset in holidayNames) ? '<span class="num">' + dateRange(state.start,state.end) + '</span>' : "");
  const tabs = holidaysFor(state.year).map(({id,label,start,end}) => {
    const disabled = !start || start > state.calendarDate;
    const dates = start ? dateRange(shortDate(start),shortDate(end)).replace(" 至 ","–") : "日期待更新";
    const status = start && disabled ? "未开始" : "";
    return '<button type="button" class="holiday-tab" data-action="holiday" data-value="' + id +
      '" aria-controls="dashboard" aria-pressed="' + (state.preset === id) + '"' + (disabled ? " disabled" : "") +
      '><b>' + label + '</b><small>' + dates + (status ? ' · ' + status : "") + '</small></button>';
  }).join("");
  holidayTools.innerHTML = '<nav class="holiday-tabs" aria-label="法定节假日">' + tabs + '</nav><div class="holiday-actions">' +
    button("今日快报","holiday","today","small-btn",state.preset === "today") +
    button("自定义日期","detail","custom-range","small-btn",state.preset === "custom") + '</div>';
}

function drawVisible() {
  drawCharts(dashboard);
  if (dialog.open) drawCharts(dialogContent);
  const map = document.querySelector("#map-canvas");
  const heat = document.querySelector("#heat-canvas");
  const flight = document.querySelector("#flight-canvas");
  if (flight) drawFlight(flight);
  if (map) drawMap(map);
  if (heat && !heat.hidden) drawHeat(heat);
}
function update() {
  const oldFocus = document.activeElement;
  const localFocus = dashboard.contains(oldFocus) || periodTools.contains(oldFocus) || holidayTools.contains(oldFocus);
  graphDefinitions.length = 0;
  renderPeriodTools();
  screen.dataset.mode = dashboard.dataset.mode = state.mode;
  dashboard.innerHTML = state.mode === "watch" ? watchPage() : reportPage();
  document.querySelectorAll('[data-action="mode"]').forEach((item) => {
    item.setAttribute("aria-pressed",item.dataset.value === state.mode);
  });
  const status = document.querySelector("#status-control");
  status.classList.toggle("warning",state.scenario !== "normal");
  status.textContent = state.scenario === "normal" ? "数据状态 · 样例可用" : "数据状态 · " + disposition[state.scenario];
  if (localFocus && oldFocus.dataset.source) {
    dashboard.querySelector('[data-source="' + oldFocus.dataset.source + '"]')?.focus({preventScroll:true});
  } else if (localFocus && oldFocus.dataset.action) {
    const restore = screen.querySelector('[data-action="' + oldFocus.dataset.action + '"][data-value="' + oldFocus.dataset.value + '"].' + oldFocus.classList[0]);
    restore?.focus({preventScroll:true});
  } else if (localFocus && oldFocus.id) {
    document.getElementById(oldFocus.id)?.focus({preventScroll:true});
  }
  requestAnimationFrame(drawVisible);
}

function setDates(preset,start,end) {
  if (state.reportCenter === "flight") state.reportCenter = "trend";
  state.preset = preset;
  state.start = start;
  state.end = end;
  state.day = null;
}
function setStats(grain,date,quick = null) {
  if (!date || date > state.calendarDate) return;
  if (!flightTitles[grain] && state.reportCenter === "flight") state.reportCenter = "trend";
  state.stats = {grain,date,quick,day:null};
}
function setYear(year) {
  state.year = year;
  const started = holidaysFor(year).filter(({start}) => start && start <= state.calendarDate);
  const holiday = started.find(({id}) => id === state.preset) ?? started.at(-1);
  setDates(holiday?.id ?? null,holiday?.start ?? null,holiday?.end ?? null);
}
function selectToday() {
  state.year = state.calendarDate.slice(0,4);
  setDates("today",state.calendarDate,state.calendarDate);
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

function detail(key) {
  const zone = currentZone();
  switch(key) {
    case "custom-range":
      chooseCustom();
      break;
    case "ticket": {
      const total = state.scenario === "zero" ? 0 : watch.entries;
      openDialog("票务分析",table(["统计区间","累计入园数","预约入园数"],[
        [state.calendarDate + " 今日演示",number(total) + " 人次",number(watch.reservations) + " 人次"],
        ["2026 年原屏全年",number(annualTicketSnapshot.entries) + " 人次",number(annualTicketSnapshot.reservations) + " 人次"]
      ]));
      break;
    }
    case "info":
      openDialog("黔灵山公园 · 基础信息",'<img class="info-photo" src="assets/park.jpg" alt="黔灵山公园风景与贵阳市区">' +
        '<dl class="info-list"><dt>地址</dt><dd>贵州省贵阳市云岩区枣山路187号</dd><dt>开放时间</dt><dd>07:00–20:00（参考资料）</dd><dt>景区等级</dt><dd>AAAA（参考资料）</dd><dt>建议游览</dt><dd>约2小时（参考资料）</dd></dl>',true);
      break;
    case "status":
      openDialog("数据状态 · 演示切换",
        '<label for="scenario-select">选择演示状态</label><select class="dialog-select" id="scenario-select">' +
        Object.entries(disposition).map(([id,label]) => '<option value="' + id + '"' + (state.scenario === id ? " selected" : "") + ">" + label + "</option>").join("") +
        '</select><p>选择后返回日常值守。可以检查对应模块的零值、延迟或缺失提示。</p>');
      break;
    case "region":
      openDialog(zone.name + " · 分区详情",table(["观察项","演示状态"],[
        ["区域",zone.detail],["相对热度",state.scenario === "heat" || !state.heat ? "未展示" : zone.heat]
      ]));
      break;
    case "report-ticket": {
      const {start,end} = currentPeriod();
      const report = reportFor(start,end,reportCutoff());
      openDialog("入园日期明细","<p>" + dateRange(start,end) + " · 票务闸机趋势演示</p>" +
        table(["日期","入园人次","数据状态"],report.dates.map((date) => {
          const future = date > report.cutoff;
          const record = future ? null : records[date];
          return [date,number(record?.count),future ? "未纳入统计" : record ? record.source ?? "演示" : "—"];
        })));
      break;
    }
    case "profile": {
      const {start,end} = currentPeriod();
      const {name,basis,data:active,reference,source} = selectedProfile(reportFor(start,end,reportCutoff()),start,end,"origins");
      if (!active) break;
      const description = '<p>' + name + ' · ' + basis + '。画像周期 ' + dateRange(...active.period) + (reference ? ' · 近期参考' : '') + '</p>';
      const cities = '<div class="dialog-grid">' +
        panel("省内客源城市","占省内已识别客源",rank(active.inside,"%","cyan")) +
        panel("省外来源省份","占省外已识别客源",rank(active.outside,"%","blue")) + "</div>";
      if (source === "ticket") {
        openDialog("票务游客画像",description + cities +
          '<p>有效画像样本 ' + number(active.size) + ' · ' + active.sex + '。票务暂无停留时长和兴趣偏好指标。</p>',true);
        break;
      }
      openDialog("游客画像与兴趣偏好",description + cities + '<div class="dialog-grid">' +
        panel("出行方式偏好","偏好样例 · 2026年8月",rank([["火车",29.8],["飞机",26.3],["公交",20.9],["自驾",10.4]],"%","mint")) +
        panel("景点类型偏好","偏好样例 · 2026年8月",rank([["现代都市",27.3],["山川峡谷",23.5],["江河湖泊",17.7],["名胜古迹",12.9]],"%","gold")) +
        panel("旅游方式偏好","偏好样例 · 2026年8月",rank([["自由行",48.7],["自驾游",29.5],["跟团游",18.0],["自助游",3.8]],"%","cyan")) +
        panel("餐饮消费偏好","偏好样例 · 2026年8月",rank([["低",56.7],["高",23.5],["中",19.8]],"%","gold")) +
        '</div><p>偏好按独立周期展示。上图出行方式为标签偏好，实际入园交通方式以专项统计为准。</p>',true);
      break;
    }
  }
}

function chooseCustom() {
  openDialog("选择自定义统计区间",'<form class="date-form" id="custom-range"><label>开始日期 <input type="date" name="start" value="' +
    (state.start && state.start <= state.calendarDate ? state.start : state.calendarDate) + '" required></label><label>结束日期 <input type="date" name="end" value="' +
    (state.end && state.end <= state.calendarDate ? state.end : state.calendarDate) +
    '" required></label><p class="form-message" role="status"></p><div><button class="small-btn" type="submit">应用日期</button></div></form>');
}
document.addEventListener("submit",(event) => {
  if (event.target.id !== "custom-range") return;
  event.preventDefault();
  const form = new FormData(event.target);
  const start = form.get("start");
  const end = form.get("end");
  if (start > end || end > state.calendarDate || (Date.parse(end) - Date.parse(start)) / 86400000 > 91) {
    event.target.querySelector(".form-message").textContent = "请选择有效日期。开始日期不得晚于结束日期，区间最长92天，结束日期最晚为 " + state.calendarDate + "。";
    return;
  }
  state.year = start.slice(0,4);
  setDates("custom",start,end);
  dialog.close();
  update();
});
document.addEventListener("change",(event) => {
  const key = event.target.dataset.source;
  if (key in state.sources) {
    state.sources[key] = event.target.value;
    update();
    return;
  }
  const {id,value} = event.target;
  if (id === "report-year") {
    setYear(value);
  } else if (id === "day-select") {
    if (state.mode === "stats") state.stats.day = value;
    else state.day = value;
  } else if (id === "stats-date") {
    if (value && !event.target.validity.valid) return;
    setStats("day",value);
  } else if (id === "stats-year") {
    const {grain,date} = state.stats;
    const desired = value + date.slice(4);
    setStats(grain,desired > state.calendarDate ? state.calendarDate : desired);
  } else if (id === "stats-month") {
    setStats("month",monthDate(state.stats.date.slice(0,4),Number(value)));
  } else if (id === "stats-quarter") {
    setStats("quarter",monthDate(state.stats.date.slice(0,4),Number(value)*3-2));
  } else if (id === "stats-drill-month") {
    if (!value) return;
    setStats("month",value + "-01");
  } else if (id === "scenario-select") {
    state.scenario = value;
    state.mode = "watch";
    dialog.close();
  } else return;
  update();
});
document.addEventListener("click",(event) => {
  const node = event.target.closest("[data-action]");
  if (!node) return;
  const {action,value} = node.dataset;
  switch(action) {
    case "mode": state.mode = value; break;
    case "watch-annual":
      state.mode = "stats";
      setStats("year",state.calendarDate);
      break;
    case "stats-grain":
      if (value !== state.stats.grain) setStats(value,state.stats.date);
      break;
    case "stats-quick":
      state.mode = "stats";
      if (value === "current") setStats(state.stats.grain,state.calendarDate);
      else setStats("day",value === "yesterday" ? addDay(state.calendarDate,-1) : state.calendarDate,value);
      break;
    case "holiday": {
      if (value === "today") {
        selectToday();
        break;
      }
      const holiday = holidaysFor(state.year).find(({id}) => id === value);
      if (!holiday?.start || holiday.start > state.calendarDate) return;
      setDates(holiday.id,holiday.start,holiday.end);
      break;
    }
    case "region": state.region = value; break;
    case "origin": state.origin = value; break;
    case "center":
      if (state.mode === "watch") state.center = value;
      else state.reportCenter = value;
      break;
    case "forecast-view": state.forecastView = value; break;
    case "flight-scope": state.flightScope = value; break;
    case "flight-motion": state.flightMotion = !state.flightMotion; break;
    case "booking": state.booking = value; break;
    case "layer": state.heat = !state.heat; break;
    case "zoom": state.zoom = value === "reset" ? 1 : Math.max(1,Math.min(1.8,Math.round((state.zoom + (value === "in" ? .2 : -.2)) * 10)/10)); break;
    case "detail": detail(value); return;
    default: return;
  }
  update();
});
dialog.addEventListener("click",(event) => {
  if (event.target === dialog) dialog.close();
});
fullscreen.addEventListener("click",async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    else openDialog("全屏展示","<p>请使用浏览器的全屏功能。</p>");
  } catch {
    openDialog("全屏展示","<p>当前容器暂时无法进入系统全屏，可在独立浏览器中打开原型使用全屏。</p>");
  }
});
document.addEventListener("fullscreenchange",() => {
  const label = document.fullscreenElement ? "退出全屏" : "全屏展示";
  fullscreen.title = label;
  fullscreen.setAttribute("aria-label",label);
});
function resize() {
  screen.style.setProperty("--scale",Math.min(innerWidth / 1680,innerHeight / 945));
  requestAnimationFrame(drawVisible);
}
window.addEventListener("resize",resize);
updateClock();
activateDailySample(state.calendarDate);
setInterval(updateClock,1000);
setYear(state.year);
update();
resize();
