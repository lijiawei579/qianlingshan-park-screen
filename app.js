const screen = document.querySelector("#screen");
const dashboard = document.querySelector("#dashboard");
const periodTools = document.querySelector("#period-tools");
const holidayTools = document.querySelector("#holiday-tools");
const dialog = document.querySelector("#dialog");
const dialogTitle = document.querySelector("#dialog-title");
const dialogContent = document.querySelector("#dialog-content");
const fullscreen = document.querySelector("#fullscreen");
const otherVersion = document.querySelector("#other-version");
if (otherVersion && location.hostname === "127.0.0.1" && location.port === "8770") {
  otherVersion.href = "http://127.0.0.1:8769/";
}
const beijingClock = new Intl.DateTimeFormat("sv-SE",{
  timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit",
  hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"
});
const currentYear = beijingClock.format(new Date()).slice(0,4);
const state = {
  sources:{...initialSources}, center:"heat", statsCenter:"trend", reportCenter:"trend", flightScope:"all", forecastView:"values",
  flightMotion:!matchMedia("(prefers-reduced-motion: reduce)").matches,
  mode:"watch", region:"south", heat:true, zoom:1, scenario:"normal",
  calendarDate:beijingClock.format(new Date()).slice(0,10), year:currentYear,
  preset:null, start:null, end:null, day:null, origin:"inside",booking:"hours",
  stats:{grain:"day",date:beijingClock.format(new Date()).slice(0,10),quick:"today"}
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
const empty = (message) => '<div class="empty-state">' + message + '</div>';
const dateRange = (start,end) => start === end ? start : start + " 至 " + end;
const dateShortRange = ([start,end]) => shortDate(start) + " 至 " + shortDate(end);
const currentZone = () => zones.find((zone) => zone.id === state.region);
const cameraPoint = {name:"南大门出口 2", zone:"south"};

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
  const pins = zones.map((item) => {
    const position = ' style="--left:' + item.x + '%;--top:' + item.y + '%"';
    if (state.mode === "watch" && item.id === cameraPoint.zone) {
      return '<button type="button" class="map-pin camera-pin"' + position +
        ' data-action="detail" data-value="camera" aria-haspopup="dialog" aria-label="查看' + cameraPoint.name + '监控">' +
        '<span class="camera-label"><i class="camera-logo" aria-hidden="true"></i>' + item.name + '</span></button>';
    }
    return '<button class="map-pin"' + position + ' data-action="region" data-value="' + item.id +
      '" aria-pressed="' + (item.id === zone.id) + '"><i aria-hidden="true">◆</i><span>' + item.name + '</span></button>';
  }).join("");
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

function todayObservation() {
  const observationMissing = state.scenario === "missing";
  const observationDelayed = state.scenario === "delayed";
  const predictionMissing = state.scenario === "forecast";
  const observationIndex = watch.hours.indexOf(watch.time);
  const delayedTime = watch.hours[observationIndex - 1];
  const observed = observationMissing ? watch.observed.map(() => null) : observationDelayed ?
    watch.observed.map((value,index) => index >= observationIndex ? null : value) : watch.observed;
  return {
    observed,
    observedTime:observationMissing ? "" : observationDelayed ? delayedTime + " 延迟" : watch.time,
    forecast:predictionMissing ? watch.forecast.map(() => null) : watch.forecast
  };
}

function watchPage() {
  const {observed,observedTime,forecast} = todayObservation();
  const observation = observed.filter((value) => value != null).at(-1);
  const zero = state.scenario === "zero";
  const first = '<div class="metric-grid has-observation">' +
    entryMetric(zero ? 0 : watch.entries,"票务闸机 · " + watch.time,"ticket") +
    reservationMetric(watch.reservations,"票务系统 · " + watch.time,"ticket") + capacityStrip() +
    observationStrip(observation,observedTime) + "</div>";
  const date = state.calendarDate;
  const report = reportFor(date,date,date);
  const lower = '<div class="lower">' + cumulativeTrend(report,date,date,{zero,embedded:true}) +
    agePanel(report,date,date) + '</div>';
  const main = state.center === "flight" ? flightPanel(report,date,date,"day") : mapPanel(currentZone());
  return dashboardColumns(first,main,lower,forecastPanel(observed,forecast,observedTime),report,date,date);
}

function dashboardColumns(metrics,main,lower,primary,report,start,end) {
  return '<div class="left">' + metrics + bookingPanel("hours",true) + bookingPanel("lead",true) +
    '</div><div class="center">' + main + lower + '</div><div class="right">' + primary +
    arrivalPanel(selectedProfile(report,start,end,"origins"),"",false) + distributionPanel() + '</div>';
}

function statsPage(report,start,end,metrics) {
  const {grain} = state.stats;
  const grouped = ["quarter","year"].includes(grain);
  const months = grouped ? monthlyTotals(report) : [];
  const choosePeriod = start === end ? undefined : (index) => {
    const date = grouped ? months[index].month + "-01" : report.dates[index];
    if (date > report.cutoff) return;
    setStats(grouped ? "month" : "day",date);
    update();
  };
  const drill = grouped ? '<select id="stats-drill-month" class="report-daily-select" aria-label="下钻月份"><option value="">下钻月份</option>' +
    months.filter(({month}) => month + "-01" <= report.cutoff).map(({month}) =>
      '<option value="' + month + '">' + Number(month.slice(5)) + ' 月</option>').join("") + "</select>" : "";
  const flight = state.statsCenter === "flight" && flightTitles[grain];
  const main = flight ? flightPanel(report,start,end,grain) :
    cumulativeTrend(report,start,end,{grain,grouped,onClick:choosePeriod,drill});
  const lower = '<div class="lower' + (flight ? '' : ' stats-age-row') + '">' +
    (flight ? cumulativeTrend(report,start,end,{grain,grouped,onClick:choosePeriod,drill,embedded:true}) : '') +
    agePanel(report,start,end) + "</div>";
  return dashboardColumns(metrics,main,lower,analysisTopics(),report,start,end);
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

function agePanel(report,start,end) {
  const ageSelection = selectedProfile(report,start,end,"age");
  const {name,data,reference} = ageSelection;
  const meta = reference ? name + " · 近期参考" : name;
  const dates = data ? dateRange(...data.period) : "";
  return panel("游客年龄结构",sourceControl("age","游客年龄结构",ageSelection),data ?
    chartMarkup(data.age.map(([label]) => label),[{name:"占比",values:data.age.map(([,value]) => value),type:"bar",color:"cyan"}],
      {max:40,percent:true,values:true,label:name + "游客年龄结构"}) +
    '<div class="chart-caption"><span>' + meta + ' · ' + dates + '</span><span>' + data.sex + '</span></div>' :
      empty("该来源暂无所选时段画像"),"","chart-body");
}

function topicButton(title,caption,key) {
  return '<button type="button" class="topic-entry" data-action="detail" data-value="' + key +
    '" aria-haspopup="dialog"><strong>' + title + '</strong><span>' + caption +
    '</span><i aria-hidden="true">↗</i></button>';
}

function analysisTopics() {
  return panel("数据专题","",
    topicButton("月度兴趣偏好","2026 年 8 月","profile-interests") +
    topicButton("周游客画像",dateShortRange(referenceProfile.period),"profile-week"),"topic-panel");
}

function sourceFigure(file,caption,description) {
  return '<figure class="topic-figure"><figcaption>' + caption + '</figcaption><img src="assets/' +
    file + '.png" alt="' + description + '" loading="lazy"></figure>';
}

function reportPage() {
  const stats = state.mode === "stats";
  const {start,end} = currentPeriod();
  if (!start) return '<section class="panel holiday-empty"><div class="empty-state"><div><h3>' + state.year + ' 年' +
    (holidayCalendar[state.year] ? '的法定节假日尚未开始' : '的法定节假日日程待更新') +
    '</h3><p>可切换年份查看已开始的假期。</p></div></div></section>';
  const annualSnapshot = stats && state.stats.grain === "year" && start.startsWith(annualTicketSnapshot.year) && state.calendarDate >= ticketSnapshotDate;
  const report = reportFor(start,end,reportCutoff());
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
  if (stats) return statsPage(report,start,end,lead);

  const origins = selectedProfile(report,start,end,"origins");
  const originDetails = '<div class="region-panel-footer">' +
    button(origins.source === "lbs" ? "画像与兴趣偏好" : "查看票务画像","detail","profile") + '</div>';
  const selectedDay = state.day && report.dates.includes(state.day) && state.day <= report.cutoff ?
    state.day : (report.available.at(-1) ?? start);
  const dayRecord = selectedDay <= report.cutoff ? records[selectedDay] : null;
  const values = hourlyCounts(dayRecord,selectedDay);
  const summary = panel("汇报摘要",coverage,rows([
    ["入园数据截至",report.latestDate ? report.latestDate + (report.asOf ? " " + report.asOf : "") : "暂无数据"],
    ["入园趋势",report.available.length ? report.available.length + " 日记录" : "暂无数据"],
    ["预约入园数据",annualSnapshot ? "原屏全年截图" : enoughReservations ? "演示样例" : "暂无预约数据"]
  ]) + button("查看日期明细","detail","report-ticket"),"report-summary");
  const selectDay = '<select id="day-select" class="report-daily-select" aria-label="分时入园日期">' + report.dates.map((date) =>
    '<option value="' + date + '"' + (date === selectedDay ? " selected" : "") +
    (date > report.cutoff ? " disabled" : "") + ">" + shortDate(date) +
    (date > report.cutoff ? " · 超出统计期" : "") + "</option>").join("") + "</select>";
  const hourly = (color) => chartMarkup(watch.hours,[{name:"入园",values,type:"bar",color}],
    {unit:"人次",label:"单日分时入园演示"});
  const onClick = start === end ? undefined : (index) => {
    const date = report.dates[index];
    if (date > report.cutoff) return;
    state.day = date;
    update();
  };
  const view = state.reportCenter;
  const main = view === "video" ? videoPanel() : view === "heat" ? mapPanel(currentZone()) :
    cumulativeTrend(report,start,end,{onClick});
  const lower = '<div class="lower">' + panel("单日分时入园",selectDay,
    (dayRecord ? hourly("mint") : empty("此日暂无分时入园数据")) +
    '<div class="chart-caption"><span>票务闸机 · 人次</span><span>分时演示</span></div>',"","chart-body") + agePanel(report,start,end) + "</div>";
  const right = '<div class="right report-right">' + stayPanel(selectedProfile(report,start,end,"stay")) + bookingPanel(state.booking) + '</div>';
  return '<div class="left">' + lead + summary + arrivalPanel(origins,originDetails) +
    '</div><div class="center">' + main + lower + '</div>' + right;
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
    periodTools.innerHTML = '<span class="scene-label">今日</span><time datetime="' + state.calendarDate + '">' + state.calendarDate + '</time>';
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
  state.preset = preset;
  state.start = start;
  state.end = end;
  state.day = null;
}
function setStats(grain,date,quick = null) {
  if (!date || date > state.calendarDate) return;
  if (!flightTitles[grain]) state.statsCenter = "trend";
  state.stats = {grain,date,quick};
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
  dialogContent.scrollTop = 0;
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
        '</select><p>选择后返回今日实况。可以检查对应模块的零值、延迟或缺失提示。</p>');
      break;
    case "camera":
      openDialog(cameraPoint.name + " · 监控样例",
        '<img class="camera-sample" src="assets/camera-preview.jpg" alt="南大门出口 2 脱敏监控样帧">' +
        '<p>脱敏静态样帧 · 2026-12-01</p>',true);
      break;
    case "region":
      openDialog(zone.name + " · 分区详情",table(["观察项","演示状态"],[
        ["区域",zone.detail],["相对热度",state.scenario === "heat" || !state.heat ? "未展示" : zone.heat]
      ]));
      break;
    case "report-ticket": {
      const {start,end} = state.mode === "watch" ? {start:state.calendarDate,end:state.calendarDate} : currentPeriod();
      const report = reportFor(start,end,reportCutoff());
      openDialog("入园日期明细","<p>" + dateRange(start,end) + " · 票务闸机趋势演示</p>" +
        table(["日期","入园人次","数据状态"],report.dates.map((date) => {
          const future = date > report.cutoff;
          const record = future ? null : records[date];
          return [date,number(record?.count),future ? "未纳入统计" : record ? record.source ?? "演示" : "—"];
        })));
      break;
    }
    case "profile-week":
      openDialog("周游客画像 · 百度 LBS",
        '<p>上周客源 2026-11-23 至 2026-11-29 · 画像截图更新于 2026-12-01 16:00</p>' +
        sourceFigure("profile-weekly-origins","上周客源 TOP 5","原图中的省内城市和省外省份 TOP 5") +
        sourceFigure("profile-stay-structure","游客停留时长","按停留时长分组的游客数量") +
        sourceFigure("profile-demographics","性别年龄、职业、有车、消费水平、收入与教育","百度 LBS 画像的六项结构图") +
        sourceFigure("profile-life-industry","人生阶段与行业","百度 LBS 人生阶段与行业的标签占比"),true);
      break;
    case "profile-interests":
      openDialog("月度兴趣偏好 · 百度 LBS",
        '<p>更新至 2026 年 8 月 · 数据来自百度 LBS 偏好标签</p>' +
        sourceFigure("interest-web-cuisine","旅游网站与菜系","八月旅游网站与菜系偏好") +
        sourceFigure("interest-food","休闲小食、菜品与口味","八月休闲小食、菜品及口味偏好") +
        sourceFigure("interest-travel","出行、景点类型、旅游方式与餐饮消费","八月旅游行为及消费偏好"),true);
      break;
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
    state.day = value;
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
      else if (state.mode === "stats") state.statsCenter = value;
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
