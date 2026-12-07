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
  sources:{...initialSources}, center:"heat", reportCenter:"trend", flightScope:"all", forecastView:"values",
  flightMotion:!matchMedia("(prefers-reduced-motion: reduce)").matches,
  mode:"watch", region:"south", heat:true, zoom:1, scenario:"normal",
  calendarDate:beijingClock.format(new Date()).slice(0,10), year:currentYear,
  preset:null, start:null, end:null, day:null, origin:"inside",booking:"hours",week:null,interestMonth:"2026-08",
  periods:{}, weeks:{}, statsGrain:"day", statsDates:{},
  statsPeriods:{day:{},month:{},quarter:{},year:{}}, statsSources:{}
};
const statsPresets = {
  today:["今日","day",0],yesterday:["昨日","day",-1],
  week:["近 7 天","range",-6],recent:["近 30 天","range",-29],
  month:["本月","month",0],quarter:["本季","quarter",0],year:["本年","year",0]
};
const moduleNames = {
  entries:"累计入园数",reservations:"预约入园数",hours:"预约时段",lead:"提前预约天数",
  flight:"客源飞线",trend:"累计客流趋势",age:"游客年龄结构",sex:"性别占比",stay:"游客停留时长",
  distribution:"游客分布",profile:"游客画像分析"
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
  return '<div class="left">' + metrics + bookingPanel("hours",true,report) + bookingPanel("lead",true,report) +
    '</div><div class="center">' + main + lower + '</div><div class="right">' + primary +
    arrivalPanel(selectedProfile(report,start,end,"origins"),"",false) + distributionPanel(report) + '</div>';
}

function statsPage() {
  const {start,end,grain} = modulePeriod("flight");
  const distribution = distributionPanel(moduleReport("distribution"),true);
  const main = flightPanel(reportFor(start,end,state.calendarDate),start,end,grain,distribution);
  const trendPeriod = modulePeriod("trend");
  const trend = cumulativeTrend(reportFor(trendPeriod.start,trendPeriod.end,state.calendarDate),
    trendPeriod.start,trendPeriod.end,{embedded:true,periodControl:modulePeriodButton("trend")});
  const lower = '<div class="lower">' + trend + agePanel(moduleReport("age")) + '</div>';
  const metrics = '<div class="metric-grid stats-metric-grid">' +
    statsMetric("entries") + statsMetric("reservations") + capacityStrip() + '</div>';
  return '<div class="left">' + metrics +
    bookingPanel("hours",true,moduleReport("hours"),modulePeriodButton("hours")) +
    bookingPanel("lead",true,moduleReport("lead"),modulePeriodButton("lead")) +
    '</div><div class="center">' + main + lower + '</div><div class="right">' +
    statsProfilePanel("sex") + statsProfilePanel("stay") + '</div>';
}

function statsMetric(key) {
  const report = moduleReport(key);
  const entry = key === "entries";
  const available = entry ? report.available : report.reservationDays;
  const value = available.length ? entry ? report.total : report.reservations : null;
  const renderMetric = entry ? entryMetric : reservationMetric;
  return '<div class="stats-metric-control">' + renderMetric(value,"票务 · " + available.length + " 天样例","stats-" + key) +
    modulePeriodButton(key) + '</div>';
}

function reportCutoff() {
  if (state.mode === "report" && state.preset in holidayNames) return addDay(state.calendarDate,-1);
  return state.calendarDate;
}

function currentPeriod() {
  return {start:state.start,end:state.end};
}

function agePanel(report,start,end) {
  const ageSelection = selectedProfile(report,start,end,"age");
  const {name,data} = ageSelection;
  const dates = data ? dateRange(...data.period) : "";
  const chart = data ?
    chartMarkup(data.age.map(([label]) => label),[{name:"占比",values:data.age.map(([,value]) => value),type:"bar",color:"cyan"}],
      {max:Math.max(40,Math.ceil(Math.max(...data.age.map(([,value])=>value))/10)*10),percent:true,values:true,label:name + "游客年龄结构"}) +
    '<div class="chart-caption profile-caption"><span>' + dates + ' · 演示</span><span>' + data.sex + '</span></div>' :
      empty("该来源暂无所选时段画像");
  return panel("游客年龄结构",sourceControl("age","游客年龄结构",ageSelection),
    (state.mode === "stats" ? modulePeriodButton("age") : "") + chart,"","chart-body");
}

function statsProfilePanel(key) {
  const title = moduleNames[key];
  const selection = selectedProfile(moduleReport(key),null,null,key);
  const data = selection.data;
  const stay = key === "stay";
  const shares = stay ? data?.stay : data?.sexShares;
  const chart = shares ?
    (stay ? rank(shares,"%","mint",100) : sharePie(shares,title)) +
    '<div class="chart-caption profile-caption"><span>' + dateRange(...data.period) + ' · 演示</span></div>' :
    empty("该来源暂无所选时段数据");
  return panel(title,sourceControl(key,title,selection),modulePeriodButton(key) + chart,
    stay ? "distribution-panel profile-bars" : "distribution-panel profile-pie");
}

function profileDialog() {
  const {start,end} = modulePeriod("profile");
  const data = lbsProfileFor(reportFor(start,end,state.calendarDate));
  const selected = modulePeriodButton("profile") + '<p>所选周期 ' + dateRange(start,end) + ' · 百度 LBS 画像演示</p>';
  if (!data) {
    openDialog("游客画像分析 · 百度 LBS",selected + empty("暂无所选周期的日级画像"),true);
    return;
  }
  const groups = [...new Set(data.dimensions.map(dimension=>dimension.group))];
  const cards = groups.map(group=>
    '<section class="profile-group"><h3>' + group + '</h3><div class="dialog-grid">' +
    data.dimensions.filter(dimension=>dimension.group===group).map(dimension=>panel(dimension.title,"有效样本 " + number(dimension.valid),
      rank(dimension.values,"%","cyan",100) + (dimension.multiple ? '<p class="section-note">多标签占比可重叠</p>' : ''))).join("") +
    '</div></section>').join("");
  openDialog("游客画像分析 · 百度 LBS",selected +
    '<p>有数据日期 ' + dateRange(...data.period) + ' · ' + data.days + ' 天 · 累计样本 ' + number(data.size) + '</p>' + cards,true);
}

function interestsDialog() {
  const month = state.interestMonth;
  const filter = '<label class="interest-filter">独立统计月份 <input type="month" id="interest-month" class="dialog-select" value="' +
    attr(month) + '" max="' + state.calendarDate.slice(0,7) + '"></label>';
  const content = month !== "2026-08" ? empty("所选月份暂无兴趣偏好样例") :
    '<p>更新至 2026 年 8 月 · 数据来自百度 LBS 偏好标签</p>' +
    sourceFigure("interest-web-cuisine","旅游网站与菜系","八月旅游网站与菜系偏好") +
    sourceFigure("interest-food","休闲小食、菜品与口味","八月休闲小食、菜品及口味偏好") +
    sourceFigure("interest-travel","出行、景点类型、旅游方式与餐饮消费","八月旅游行为及消费偏好");
  openDialog("月度兴趣偏好 · 百度 LBS",filter + content,true);
}

function sourceFigure(file,caption,description) {
  return '<figure class="topic-figure"><figcaption>' + caption + '</figcaption><img src="assets/' +
    file + '.png" alt="' + description + '" loading="lazy"></figure>';
}

function reportPage() {
  const {start,end} = currentPeriod();
  if (!start) return '<section class="panel holiday-empty"><div class="empty-state"><div><h3>' + state.year + ' 年' +
    (holidayCalendar[state.year] ? '的法定节假日尚未开始' : '的法定节假日日程待更新') +
    '</h3><p>可切换年份查看已开始的假期。</p></div></div></section>';
  const report = reportFor(start,end,reportCutoff());
  const dailyRecord = start === end ? records[start] : null;
  const hasReservations = report.reservationDays.length > 0;
  const coverage = !report.available.length ? badge("暂无数据","off") :
    report.upcoming.length || report.asOf ? badge("统计进行中","warn") : badge("演示样例");
  const lead = '<div class="metric-grid">' +
    entryMetric(report.available.length ? report.total : null,
      dailyRecord?.source ? "票务闸机 · 原屏截图" :
        dailyRecord?.asOf ? "票务闸机 · " + dailyRecord.asOf : "票务闸机 · 区间演示","report-ticket") +
    reservationMetric(hasReservations ? report.reservations : null,
      hasReservations ? "票务 · " + report.reservationDays.length + " 天样例" :
        "票务系统 · 暂无数据","report-ticket") + capacityStrip() + "</div>";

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
    ["预约入园数据",hasReservations ? report.reservationDays.length + " 天样例" : "暂无预约数据"]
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
  const right = '<div class="right report-right">' + stayPanel(selectedProfile(report,start,end,"stay")) + bookingPanel(state.booking,false,report) + '</div>';
  return '<div class="left">' + lead + summary + arrivalPanel(origins,originDetails) +
    '</div><div class="center">' + main + lower + '</div>' + right;
}

function renderPeriodTools() {
  holidayTools.hidden = state.mode === "watch";
  if (state.mode === "watch") {
    periodTools.innerHTML = '<span class="scene-label">今日</span><time datetime="' + state.calendarDate + '">' + state.calendarDate + '</time>';
    return;
  }
  if (state.mode === "stats") {
    periodTools.innerHTML = "";
    renderStatsPeriods();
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

function statsDate(grain) {
  return state.statsDates[grain] ?? addDay(state.calendarDate,grain === "day" ? -1 : 0);
}

function renderStatsPeriods() {
  const grain = state.statsGrain;
  const date = statsDate(grain);
  const latest = state.calendarDate;
  const year = Number(date.slice(0,4));
  const currentYear = Number(latest.slice(0,4));
  const quickLabel = {day:"昨日",month:"本月",quarter:"本季",year:"本年"}[grain];
  const tabs = Object.entries(statsGrains).map(([value,label]) =>
    button(label,"stats-grain",value,"stats-tab",grain === value)).join("");
  const option = (value,label,selected) =>
    '<option value="' + value + '"' + (value === selected ? " selected" : "") + '>' + label + '</option>';
  const years = Array.from({length:currentYear - Math.min(2025,year,currentYear) + 1},(_,index) => currentYear - index);
  const yearPicker = '<select id="stats-year" aria-label="统计年份">' +
    years.map(value => option(value,value + " 年",year)).join("") + '</select>';
  const months = year === currentYear ? Number(latest.slice(5,7)) : 12;
  const activeMonth = Number(date.slice(5,7));
  const subperiod = grain === "month" ?
    '<select id="stats-month" aria-label="统计月份">' + Array.from({length:months},(_,index) =>
      option(index + 1,index + 1 + " 月",activeMonth)).join("") + '</select>' :
    grain === "quarter" ? '<select id="stats-quarter" aria-label="统计季度">' +
      Array.from({length:Math.ceil(months / 3)},(_,index) =>
        option(index + 1,"第 " + (index + 1) + " 季度",quarterOf(date))).join("") + '</select>' : "";
  const controls = grain === "day" ? '<input id="stats-date" type="date" aria-label="统计日期" value="' +
    date + '" max="' + latest + '" required>' : yearPicker + subperiod;
  holidayTools.innerHTML = '<div class="stats-toolbar"><div class="stats-tabs" role="group" aria-label="统计周期">' + tabs +
    '</div><div class="stats-controls">' + button(quickLabel,"stats-current",grain) + controls + '</div></div>';
}

function selectStatsDate(id,value) {
  const grain = state.statsGrain;
  const date = statsDate(grain);
  let next = value;
  if (id === "stats-year") {
    const month = Number(date.slice(5,7));
    next = monthDate(value,grain === "year" ? 1 : grain === "quarter" ? quarterOf(date) * 3 - 2 : month);
    if (next > state.calendarDate) next = state.calendarDate;
  } else if (id === "stats-month" || id === "stats-quarter") {
    const month = id === "stats-month" ? Number(value) : Number(value) * 3 - 2;
    next = monthDate(date.slice(0,4),month);
  }
  if (statsRange(grain,next).start !== statsRange(grain,date).start) state.statsPeriods[grain] = {};
  state.statsDates[grain] = next;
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
  dashboard.innerHTML = state.mode === "watch" ? watchPage() : state.mode === "stats" ? statsPage() : reportPage();
  document.querySelectorAll('[data-action="mode"]').forEach((item) => {
    item.setAttribute("aria-pressed",item.dataset.value === state.mode);
  });
  const status = document.querySelector("#status-control");
  status.classList.toggle("warning",state.scenario !== "normal");
  status.textContent = state.scenario === "normal" ? "数据状态 · 样例可用" : "数据状态 · " + disposition[state.scenario];
  if (localFocus && oldFocus.dataset.week) {
    dashboard.querySelector('[data-week="' + oldFocus.dataset.week + '"]')?.focus({preventScroll:true});
  } else if (localFocus && oldFocus.dataset.action) {
    const restore = screen.querySelector('[data-action="' + oldFocus.dataset.action + '"][data-value="' + oldFocus.dataset.value + '"]');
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
function moduleSelections() {
  return state.mode === "stats" ? state.statsPeriods[state.statsGrain] : state.periods;
}

function activeSources() {
  if (state.mode !== "stats") return state.sources;
  return state.statsSources[state.statsGrain] ??= {...initialSources};
}

function modulePeriod(key) {
  const selection = moduleSelections()[key];
  if (!selection && state.mode === "stats") {
    const grain = state.statsGrain;
    const {start,end} = statsRange(grain,statsDate(grain));
    return {grain,start,end:end > state.calendarDate ? state.calendarDate : end};
  }
  if (!selection) return {grain:"day",start:state.calendarDate,end:state.calendarDate};
  const preset = statsPresets[selection.preset];
  if (!preset) return {...selection,end:selection.end > state.calendarDate ? state.calendarDate : selection.end};
  const [,grain,offset] = preset;
  const date = addDay(state.calendarDate,offset);
  const period = grain === "range" ? {start:date,end:state.calendarDate} : statsRange(grain,date);
  return {grain,start:period.start,end:period.end > state.calendarDate ? state.calendarDate : period.end};
}

function moduleReport(key) {
  const {start,end} = modulePeriod(key);
  return reportFor(start,end,state.calendarDate);
}

function modulePeriodButton(key) {
  const {start,end} = modulePeriod(key);
  const range = dateRange(start,end);
  const compact = start !== end && start.slice(0,4) === end.slice(0,4) &&
    (key === "entries" || key === "reservations");
  return '<button type="button" class="module-period-button" data-action="module-period" data-value="' + key +
    '" aria-haspopup="dialog" aria-label="' + moduleNames[key] + '时间筛选" title="' + range + '">' +
    '<span class="period-icon" aria-hidden="true"></span><span>' +
    (compact ? dateRange(shortDate(start),shortDate(end)) : range) + '</span><span aria-hidden="true">⌄</span></button>';
}

function showModulePeriod(key) {
  const {start,end} = modulePeriod(key);
  const selection = moduleSelections()[key];
  const inherited = state.mode === "stats";
  const presets = Object.entries(statsPresets).map(([id,[label]]) =>
    button(label,"module-preset",key + ":" + id,"small-btn",selection?.preset === id ||
      (!inherited && !selection && id === "today"))).join("");
  const follow = inherited ? button("使用页签周期","module-follow",key,"small-btn",!selection) : "";
  const holidays = Object.keys(holidayCalendar).reverse().flatMap(year=>holidaysFor(year).filter(holiday=>holiday.start)
    .map(holiday=>'<option value="' + year + ':' + holiday.id + '"' +
      (holiday.start > state.calendarDate ? " disabled" : "") + '>' + year + ' 年 · ' + holiday.label + '</option>')).join("");
  openDialog(moduleNames[key] + " · 时间筛选",
    '<div class="module-presets" role="group" aria-label="时间预设">' + follow + presets + '</div>' +
    '<label class="module-holiday">节假日 <select class="dialog-select" data-module-holiday="' + key +
    '" aria-label="节假日预设"><option value="">选择节假日</option>' + holidays + '</select></label>' +
    '<form class="date-form" data-module-range="' + key + '"><label>开始日期 <input type="date" name="start" value="' +
    start + '" max="' + state.calendarDate + '" required></label><label>结束日期 <input type="date" name="end" value="' +
    end + '" max="' + state.calendarDate + '" required></label><p class="form-message" role="status"></p>' +
    '<div><button class="small-btn" type="submit">应用自定义区间</button></div></form>');
}

function applyModulePeriod(key,selection) {
  const periods = moduleSelections();
  if (selection) periods[key] = selection;
  else delete periods[key];
  dialog.close();
  update();
  if (key === "profile") profileDialog();
  document.querySelector('[data-action="module-period"][data-value="' + key + '"]')?.focus({preventScroll:true});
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
    case "stats-entries":
    case "stats-reservations": {
      const module = key === "stats-entries" ? "entries" : "reservations";
      const {start,end} = modulePeriod(module);
      const report = moduleReport(module);
      const recordsForMetric = module === "entries" ? report.available : report.reservationDays;
      openDialog(moduleNames[module] + " · 明细",'<p>' + dateRange(start,end) + ' · 票务演示</p>' +
        (recordsForMetric.length ? table(["日期",moduleNames[module] + "（人次）"],recordsForMetric.map(date =>
          [date,number(records[date][module === "entries" ? "count" : "reservations"])])) : empty("暂无该周期数据")));
      break;
    }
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
    case "profile-daily":
      profileDialog();
      break;
    case "profile-interests":
      interestsDialog();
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
  const key = event.target.dataset.moduleRange;
  if (key) {
    event.preventDefault();
    const values = new FormData(event.target);
    const start = values.get("start");
    const end = values.get("end");
    if (!start || !end || start > end || end > state.calendarDate || end > addDay(start,365)) {
      event.target.querySelector(".form-message").textContent = "请选择有效日期，区间最长 366 天。";
      return;
    }
    applyModulePeriod(key,{start,end,grain:start === end ? "day" : "range"});
    return;
  }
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
  const {week,moduleHoliday} = event.target.dataset;
  if (moduleHoliday) {
    const [year,holidayId] = event.target.value.split(":");
    const holiday = year && holidaysFor(year).find(item=>item.id === holidayId);
    if (holiday?.start && holiday.start <= state.calendarDate) {
      applyModulePeriod(moduleHoliday,{start:holiday.start,end:holiday.end,grain:"range"});
    }
    return;
  }
  if (week) {
    const start = event.target.value;
    if (!weeklyProfiles(state.calendarDate).some(item => item.period[0] === start)) return;
    if (state.mode === "stats") state.weeks[week] = start;
    else state.week = start;
    update();
    return;
  }
  const {id,value} = event.target;
  if (id === "interest-month") {
    if (!/^\d{4}-\d{2}$/.test(value) || !event.target.validity.valid) return;
    state.interestMonth = value;
    update();
    interestsDialog();
    document.querySelector("#interest-month")?.focus({preventScroll:true});
    return;
  } else if (id === "report-year") {
    setYear(value);
  } else if (["stats-date","stats-year","stats-month","stats-quarter"].includes(id)) {
    if (!value || !event.target.validity.valid) return;
    selectStatsDate(id,value);
  } else if (id === "day-select") {
    state.day = value;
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
    case "stats-grain": state.statsGrain = value; break;
    case "stats-current":
      delete state.statsDates[value];
      state.statsPeriods[value] = {};
      break;
    case "source": {
      const [key,source] = value.split(":");
      activeSources()[key] = source;
      break;
    }
    case "module-period": showModulePeriod(value); return;
    case "module-follow": applyModulePeriod(value,null); return;
    case "module-preset": {
      const [key,preset] = value.split(":");
      applyModulePeriod(key,{preset});
      return;
    }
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
      else if (state.mode === "report") state.reportCenter = value;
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
