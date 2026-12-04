const sourceNames = {ticket:"票务",lbs:"百度 LBS"};
const initialSources = {origins:"lbs",age:"lbs",distribution:"ticket"};
const lbsNote = "百度 LBS 估算，存在误差";

function sourceControl(key,name,selection) {
  if (selection.available.length < 2) return selection.name;
  return '<span class="source-control"><select data-source="' + key + '" aria-label="' + name + '数据源">' +
    selection.available.map((value) => '<option value="' + value + '"' +
      (selection.source === value ? ' selected' : '') + '>' + sourceNames[value] + '</option>').join("") + '</select></span>';
}

function selectedProfile(report,start,end,key) {
  const matching = !report.upcoming.length && [profile,referenceProfile].find((sample) =>
    start === sample.period[0] && end === sample.period[1]);
  const recent = referenceProfile.period[1] <= state.calendarDate ? referenceProfile : null;
  const lbs = matching || recent;
  const ticket = key === "stay" ? null : ticketProfileFor(report);
  const available = [ticket && "ticket", lbs && "lbs"].filter(Boolean);
  const source = available.includes(state.sources[key]) ? state.sources[key] : available[0] || "lbs";
  return {
    source, name:sourceNames[source], available, data:source === "ticket" ? ticket : lbs,
    basis:source === "ticket" ? "票务游客画像示例" : "统计区域内可识别的到访样本",
    reference:source === "lbs" && !matching && Boolean(lbs)
  };
}

function entryMetric(value,note,detailKey) {
  return metric("累计入园数",value,"人次",note,"cyan",detailKey);
}

function reservationMetric(value,note,detailKey) {
  return metric("预约入园数",value,"人次",note,"mint",detailKey);
}

function observationStrip(value,time) {
  return '<div class="observation-strip"><div><span>实时在园人数</span><strong class="num">' +
    number(value) + (value == null ? '' : '<small>人</small>') + '</strong></div><small>' +
    lbsNote + (time ? ' · ' + time : '') + '</small></div>';
}

function predictionContent(observed,forecast,observedTime) {
  const hasForecast = forecast.some((value) => value != null);
  const lines = chartMarkup(watch.hours.map((hour) => hour.slice(0,2) + "时"),[
    {name:"预测估算",values:forecast,type:"line",color:"blue",dashed:true},
    {name:"实时估算",values:observed,type:"line",color:"mint"}
  ],{label:"今日在园客流预测对比",max:8000,unit:"人",left:34,labelWidth:31});
  return '<div class="chart-legend prediction-legend"><span><i></i>预测估算</span><span><i></i>实时估算</span></div>' + lines +
    '<div class="chart-caption prediction-times"><span>更新 ' + (observedTime || "—") + '</span><span>预测发布 ' +
    (hasForecast ? watch.forecastTime : "—") + '</span></div><div class="prediction-foot">' + lbsNote + '</div>';
}

function forecastSummary(forecast) {
  const firstFuture = watch.hours.indexOf(watch.time) + 1;
  const future = forecast.slice(firstFuture).filter((value) => value != null);
  const peak = future.length ? Math.max(...future) : null;
  const peakTime = watch.hours[forecast.indexOf(peak,firstFuture)];
  return '<div class="forecast-summary"><div class="forecast-main"><strong>' + number(peak) +
    (peak == null ? '' : '<small>人</small>') + '</strong><span>' +
    (peakTime ? '预计 ' + peakTime + ' 达到在园峰值' : '暂无峰值预测') + '</span></div>' +
    rows([["预计全天累计到访",peak == null ? "暂无数据" : number(watch.estimatedVisits) + " 人次"]]) + '</div>';
}

function forecastPanel(observed,forecast,observedTime) {
  const trend = state.forecastView === "trend";
  const meta = '<div class="forecast-header"><span>百度 LBS</span><div class="forecast-tabs" role="group" aria-label="客流预测视图">' +
    button("数值","forecast-view","values","small-btn",!trend) +
    button("趋势","forecast-view","trend","small-btn",trend) + '</div></div>';
  const note = lbsNote + (forecast.some((value) => value != null) ? " · 发布 " + watch.forecastTime : "");
  const content = trend ? predictionContent(observed,forecast,observedTime) :
    forecastSummary(forecast) + '<div class="prediction-foot">' + note + '</div>';
  return panel("后续预测高峰",meta,content,"peak-panel",trend ? "chart-body" : "forecast-values");
}

function arrivalPanel(selection,detail = "",showDistribution = true) {
  const {name,data,reference} = selection;
  const label = name + (reference ? " · 近期参考" : "");
  const tabs = '<div class="rank-switch">' +
    button("省内城市","origin","inside","small-btn",state.origin === "inside") +
    button("省外省份","origin","outside","small-btn",state.origin === "outside") + '</div>';
  const split = data && showDistribution ? '<div class="origin-split" aria-label="省内外游客分布"><span>省内 <b>' +
    data.local + '%</b></span><span>省外 <b>' + (100-data.local).toFixed(1) + '%</b></span>' +
    '<div class="origin-share"><i style="--share:' + data.local + '%"></i></div></div>' : "";
  const title = showDistribution ? "客源地与分布" : "客源地";
  return panel(title,sourceControl("origins",title,selection),
    data ? split + tabs + rank(data[state.origin],"%","cyan") + '<p class="section-note num">' +
      label + ' · ' + dateRange(...data.period) + '</p>' + detail : empty("暂无客源数据"),"rank-panel arrival-panel");
}

function stayPanel(selection) {
  const {data,reference} = selection;
  return panel("游客停留时长","百度 LBS",data?.stay ?
    rank(data.stay,"%","mint") + '<p class="section-note num">' + (reference ? "近期参考 · " : "") +
    dateRange(...data.period) + '</p>' : empty("暂无停留时长"),"rank-panel stay-panel");
}

const distributionColors = {
  "西南":"#5394ff","华东":"#49dbc2","华中":"#a083ff","华南":"#ff9d78",
  "东北":"#34b8a7","华北":"#bd7edb","西北":"#efc27b","省内":"#49dbc2","省外":"#5394ff"
};

function distributionPanel() {
  const source = state.sources.distribution;
  const ticket = source === "ticket";
  const shares = ticket ?
    [["西南",61],["华东",10],["华中",8],["华南",7],["东北",6],["华北",4],["西北",3]] :
    [["省内",referenceProfile.local],["省外",Number((100-referenceProfile.local).toFixed(1))]];
  const meta = sourceControl("distribution","游客分布",{source,available:["ticket","lbs"]});
  const total = shares.reduce((sum,[,percent]) => sum + percent,0);
  let offset = 0;
  const segments = shares.map(([region,percent]) => {
    const start = offset / total * 100;
    offset += percent;
    return distributionColors[region] + " " + start + "% " + (offset / total * 100) + "%";
  }).join(",");
  const legend = shares.map(([region,percent]) =>
    '<li><span><i style="--key:' + distributionColors[region] + '"></i>' + region +
    '</span><b class="num">' + percent + '%</b></li>').join("");
  const caption = ticket ? "2026-12-03 · 原屏票务占比" :
    dateRange(...referenceProfile.period) + " · 百度 LBS 参考";
  return panel("游客分布",meta,
    '<div class="distribution"><div class="distribution-pie" aria-hidden="true" style="--segments:' +
    segments + '"></div><ul class="distribution-legend" aria-label="各区域游客占比">' + legend +
    '</ul></div><p class="section-note">' + caption + '</p>',"distribution-panel");
}

const flightTitles = {month:"月度客源飞线",quarter:"季度客源飞线",year:"全年客源飞线"};

function centerTools(view,grain) {
  const live = state.mode === "watch";
  const analytics = state.mode === "stats";
  const tabs = live ? {heat:"客流热力",flight:"今日客源飞线"} :
    analytics ? {trend:"累计客流趋势"} : {heat:"客流热力",video:"景区视频",trend:"累计客流趋势"};
  if (analytics && flightTitles[grain]) tabs.flight = "客源飞线";
  return '<div class="map-tools center-tools"><div role="group" class="center-tabs" aria-label="中央视图">' +
    Object.entries(tabs).map(([id,label]) => button(label,"center",id,"small-btn",view === id)).join("") + '</div></div>';
}

function videoPanel(grain) {
  return '<section class="panel center-video"><div class="panel-head"><h2>景区视频</h2>' + centerTools("video",grain) +
    '</div><div class="video-stage"><img src="assets/park.jpg" alt="图 1 原大屏中的黔灵山公园与贵阳市区全景"></div>' +
    '<section class="video-intro"><h3>景区介绍</h3><p>在贵阳城区的西北角，坐落着一处被誉为“黔南第一山”的城市绿洲——黔灵山公园。' +
    '这座占地200公顷的国家AAAA级旅游景区，以三岭五峰的自然奇观为屏，融千年禅意与生态美景于一体，为都市人提供了一处理想的世外桃源。</p></section></section>';
}

const hourlyLbsSample = [1100,1850,3100,3500];
const referenceDailyVisits = [52000,46500,55000,65000,51500,41000,43500,44000,47200,52800,65800,58000,48000,38200];

function dailyLbsSample(date,cutoff) {
  if (date > cutoff) return null;
  if (records[date] === dailySample) return hourlyLbsSample.reduce((sum,value) => sum+value,0);
  const referenceIndex = (Date.parse(date) - Date.parse("2026-11-18")) / 86400000;
  if (referenceDailyVisits[referenceIndex] != null) return referenceDailyVisits[referenceIndex];
  if (!records[date]) return null;
  const day = new Date(date);
  const weekday = day.getUTCDay();
  return 21900 + (weekday === 0 || weekday === 6 ? 9400 : 0) +
    (day.getUTCMonth()*1843 + day.getUTCDate()*2311) % 13600;
}

function cumulativeTrend(report,start,end,{grain,grouped,onClick,drill = "",zero = false,embedded = false} = {}) {
  const oneDay = start === end;
  const ticketTotal = (date) => date <= report.cutoff ? records[date]?.count ?? null : null;
  let labels = report.dates.map(shortDate);
  let ticket = report.dates.map(ticketTotal);
  let lbs = report.dates.map((date) => dailyLbsSample(date,report.cutoff));
  if (oneDay) {
    labels = watch.hours;
    ticket = hourlyCounts(start <= report.cutoff ? records[start] : null,start);
    const lbsDay = lbs[0];
    lbs = records[start] === dailySample && lbsDay != null ?
      labels.map((_,index) => hourlyLbsSample[index] ?? null) : hourlyCounts(lbsDay == null ? null : {count:lbsDay},start);
    if (zero) ticket = ticket.map((value) => value == null ? null : 0);
  } else if (grouped) {
    const months = monthlyTotals(report);
    const byMonth = new Map();
    report.dates.forEach((date,index) => {
      const value = lbs[index];
      const month = date.slice(0,7);
      if (value != null) byMonth.set(month,(byMonth.get(month) ?? 0) + value);
    });
    labels = months.map(({month}) => Number(month.slice(5)) + "月");
    ticket = months.map(({value}) => value);
    lbs = months.map(({month}) => byMonth.get(month) ?? null);
  }
  const cumulative = (values) => {
    let total = 0;
    return values.map((value) => value == null ? null : (total += value));
  };
  const chart = ticket.some((value) => value != null) || lbs.some((value) => value != null) ? chartMarkup(labels,[
    {name:"票务闸机 · 累计入园",values:cumulative(ticket),type:"bar",color:"blue"},
    {name:"百度 LBS · 累计到访估算",values:cumulative(lbs),type:"bar",color:"mint"}
  ],{label:"累计客流趋势，票务入园与百度 LBS 到访估算",unit:"人次",big:true,labelWidth:47,left:59,onClick}) :
    empty("暂无所选周期的客流趋势");
  const legend = '<div class="chart-legend comparison-legend"><span><i></i>票务闸机 · 累计入园</span>' +
    '<span><i></i>百度 LBS · 累计到访估算</span></div>';
  return panel("累计客流趋势",embedded ? "" : centerTools("trend",grain),legend + chart +
    '<div class="chart-caption"><span>' + dateRange(start,end) + ' · ' +
    (oneDay ? "按小时" : grouped ? "按月" : "按日") + '累计 · 人次 · 演示数据</span>' + drill + '</div>',
    embedded ? "cumulative-panel watch-trend" : "report-main cumulative-panel","chart-body");
}

const annualFlightOrigins = [
  {name:"贵州毕节",lon:105.29,lat:27.30,count:305500,local:true},
  {name:"重庆",lon:106.55,lat:29.56,count:293900,local:false},
  {name:"贵州贵阳",lon:106.63,lat:26.65,count:270900,local:true,hub:true},
  {name:"四川",lon:102.90,lat:30.30,count:190500,local:false},
  {name:"贵州安顺",lon:105.95,lat:26.25,count:166900,local:true},
  {name:"贵州黔南",lon:107.52,lat:26.26,count:108400,local:true},
  {name:"贵州黔东南",lon:107.98,lat:26.58,count:107800,local:true},
  {name:"四川成都",lon:104.07,lat:30.67,count:95490,local:false},
  {name:"湖南",lon:112.98,lat:28.20,count:86200,local:false,sample:true},
  {name:"广东",lon:113.27,lat:23.13,count:79800,local:false,sample:true}
];
const flightColors = ["#ffd060","#78d8ff","#f39ac3"];
const flightColor = (rank) => flightColors[rank-1] ?? "#5c9cae";

const todayOriginCoordinates = {
  "贵阳市":[106.63,26.65],"毕节市":[105.29,27.30],"遵义市":[106.93,27.73],
  "安顺市":[105.95,26.25],"黔南州":[107.52,26.26],"重庆市":[106.55,29.56],
  "四川省":[104.07,30.67],"湖南省":[112.98,28.20],"广东省":[113.27,23.13],"云南省":[102.71,25.04]
};

function todayFlightOrigins(report) {
  if (state.scenario === "zero") return [];
  const profile = ticketProfileFor(report);
  if (!profile) return [];
  return [[profile.inside,profile.local,true],[profile.outside,100-profile.local,false]]
    .flatMap(([origins,groupShare,local]) => origins.map(([name,share]) => {
      const [lon,lat] = todayOriginCoordinates[name];
      return {name,lon,lat,count:Math.round(profile.size * groupShare * share / 10000),local,hub:name === "贵阳市"};
    }));
}

function flightPanel(report,start,end,grain) {
  const today = grain === "day";
  const exactAnnual = grain === "year" && start.startsWith(annualTicketSnapshot.year) && report.cutoff >= ticketSnapshotDate;
  const periodNumber = Number(start.slice(5,7));
  const items = today ? todayFlightOrigins(report) : exactAnnual ? [...annualFlightOrigins] : report.total ? annualFlightOrigins.map((item,index) => ({
    ...item,count:Math.round(report.total * item.count / annualTicketSnapshot.entries * (.72 + ((periodNumber+index*7)%9)*.065))
  })) : [];
  const scope = state.flightScope;
  const visible = items.sort((first,second) => second.count-first.count).slice(0,10)
    .map((item,index) => ({...item,rank:index+1}))
    .filter((item) => scope === "all" || item.local === (scope === "inside"));
  const filters = '<div class="flight-filters" role="group" aria-label="客源飞线范围">' +
    button("全部","flight-scope","all","small-btn",scope === "all") +
    button("省内","flight-scope","inside","small-btn",scope === "inside") +
    button("省外","flight-scope","outside","small-btn",scope === "outside") + '</div>';
  const ranking = visible.length ? visible.map(({name,count,rank,sample}) =>
    '<div><span><i style="--rank-color:' + flightColor(rank) + '">' + rank + '</i>' + name +
    (exactAnnual && sample ? '<small>样例</small>' : '') +
    '</span><strong class="num">' + number(count) + '</strong></div>').join("") : '<span>暂无该周期客源</span>';
  const legend = '<span class="flight-legend">' + flightColors.map((color,index) =>
    '<span><i style="--rank-color:' + color + '"></i>第 ' + (index+1) + ' 名</span>').join("") + '</span>';
  const period = dateRange(start,end) + (today && report.asOf ? ' ' + report.asOf : '');
  const source = today ? '票务画像 · 演示样本人次' : exactAnnual ? '票务客源 · 原屏约数及补充样例' : '票务客源 · 演示人次';
  return '<section class="panel flight-panel"><div class="panel-head"><h2>' + (today ? '今日客源飞线' : flightTitles[grain]) + '</h2>' +
    centerTools("flight",grain) + '</div><div class="flight-stage"><canvas id="flight-canvas" role="img" ' +
    'data-routes="' + attr(JSON.stringify(visible)) + '" aria-label="全国票务客源前十流向黔灵山公园示意图"></canvas>' +
    '<canvas class="flight-motion" aria-hidden="true"' + (state.flightMotion ? '' : ' hidden') + '></canvas>' +
    '<div class="flight-sidebar">' + filters + '<div class="flight-rank">' + ranking +
    '</div></div></div><div class="map-footer"><span>' + period + ' · ' + source + '</span>' + legend +
    '<span class="flight-footer-tools">全国底图 DataV' +
    (visible.length ? button(state.flightMotion ? "暂停动画" : "播放动画","flight-motion","toggle") : '') +
    '</span></div></section>';
}

let flightAnimationFrame;

function routePosition(route,t) {
  const remaining = 1-t;
  return route[0].map((start,index) => remaining ** 3 * start +
    3 * remaining ** 2 * t * route[1][index] +
    3 * remaining * t ** 2 * route[2][index] + t ** 3 * route[3][index]);
}

function animateFlight(canvas,routes,park) {
  if (canvas.hidden || !routes.length) return;
  const context = canvasContext(canvas);
  if (!context) return;
  const {ctx,width,height} = context;
  let start;
  function frame(time) {
    if (!canvas.isConnected) return;
    start ??= time;
    const elapsed = time-start;
    ctx.clearRect(0,0,width,height);
    routes.forEach(({path,rank}) => {
      const duration = 3000 + rank * 170;
      const progress = ((elapsed + rank * 320) % duration) / duration;
      const [x,y] = routePosition(path,progress);
      ctx.fillStyle = flightColor(rank);
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = rank <= 3 ? 12 : 7;
      ctx.beginPath();
      ctx.arc(x,y,rank <= 3 ? 3.3 : 2.3,0,2*Math.PI);
      ctx.fill();
    });
    const pulse = (elapsed % 2400) / 2400;
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(82,220,239," + (.6*(1-pulse)) + ")";
    ctx.beginPath();
    ctx.arc(...park,9+14*pulse,0,Math.PI*2);
    ctx.stroke();
    flightAnimationFrame = requestAnimationFrame(frame);
  }
  flightAnimationFrame = requestAnimationFrame(frame);
}

function drawFlight(canvas) {
  cancelAnimationFrame(flightAnimationFrame);
  const context = canvasContext(canvas);
  if (!context) return;
  const {ctx,width,height} = context;
  const visible = JSON.parse(canvas.dataset.routes);
  const motionCanvas = canvas.nextElementSibling;
  const sidebar = motionCanvas.nextElementSibling;
  const areaWidth = width - sidebar.offsetWidth - 16;
  const scale = Math.min((areaWidth-20)/52,(height-20)/50);
  const horizontalScale = scale * .82;
  const left = (areaWidth-63*horizontalScale)/2;
  const top = (height-50*scale)/2;
  const project = (lon,lat) => [left+(lon-73)*horizontalScale,top+(54-lat)*scale];
  const [parkX,parkY] = project(106.63,26.65);
  const background = ctx.createRadialGradient(parkX,parkY,10,parkX,parkY,Math.max(width,height)*.65);
  background.addColorStop(0,"#103a53");
  background.addColorStop(1,"#071c31");
  ctx.fillStyle = background;
  ctx.fillRect(0,0,width,height);
  ctx.lineJoin = "round";
  ctx.lineWidth = .75;
  for (const province of chinaProvinceRings) {
    ctx.beginPath();
    for (const ring of province) {
      ring.forEach(([lon,lat],index) => {
        const [x,y] = project(lon,lat);
        if (index) ctx.lineTo(x,y);
        else ctx.moveTo(x,y);
      });
      ctx.closePath();
    }
    ctx.fillStyle = "#12384f";
    ctx.strokeStyle = "#42748b";
    ctx.fill("evenodd");
    ctx.stroke();
  }
  const routes = [];
  const park = [parkX,parkY];
  for (const item of [...visible].reverse()) {
    const [originX,originY] = project(item.lon,item.lat);
    const color = flightColor(item.rank);
    const lift = 16 + item.rank * 3;
    const controlX = (originX+parkX)/2 + (item.rank % 2 ? -lift : lift);
    const controlY = Math.min(originY,parkY) - lift;
    const path = item.hub ?
      [park,[parkX+30,parkY+10],[parkX+30,parkY-27],park] :
      [[originX,originY],[(originX+2*controlX)/3,(originY+2*controlY)/3],
        [(parkX+2*controlX)/3,(parkY+2*controlY)/3],park];
    routes.push({path,rank:item.rank});
    ctx.strokeStyle = color;
    ctx.lineWidth = item.rank <= 3 ? 2.2 : 1;
    ctx.beginPath();
    ctx.moveTo(...path[0]);
    ctx.bezierCurveTo(...path[1],...path[2],...path[3]);
    ctx.stroke();
    const [arrowX,arrowY] = routePosition(path,.79);
    const [nextX,nextY] = routePosition(path,.82);
    const direction = Math.atan2(nextY-arrowY,nextX-arrowX);
    ctx.beginPath();
    ctx.moveTo(arrowX-5*Math.cos(direction-.55),arrowY-5*Math.sin(direction-.55));
    ctx.lineTo(arrowX,arrowY);
    ctx.lineTo(arrowX-5*Math.cos(direction+.55),arrowY-5*Math.sin(direction+.55));
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(originX,originY,item.rank <= 3 ? 4 : 2.5,0,2*Math.PI);
    ctx.fill();
  }
  const hub = visible.find((item) => item.hub);
  ctx.strokeStyle = hub ? flightColor(hub.rank) : "#52dcef";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(parkX,parkY,9,0,2*Math.PI);
  ctx.stroke();
  for (const item of visible.filter((entry) => entry.rank <= 3)) {
    const [x,y] = project(item.lon,item.lat);
    const dx = item.hub ? 23 : item.rank % 2 ? -26 : 23;
    const dy = item.hub ? 11 : item.rank % 2 ? -18 : -30;
    ctx.strokeStyle = flightColor(item.rank);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(x+dx,y+dy);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x+dx,y+dy,8,0,2*Math.PI);
    ctx.fillStyle = "#081b30";
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 11px "Microsoft YaHei",sans-serif';
    ctx.textAlign = "center";
    ctx.fillStyle = flightColor(item.rank);
    ctx.fillText(item.rank,x+dx,y+dy+4);
  }
  ctx.font = 'bold 12px "Microsoft YaHei",sans-serif';
  ctx.textAlign = "center";
  ctx.fillStyle = "#e4faff";
  ctx.fillText("黔灵山公园",parkX,parkY+32);
  animateFlight(motionCanvas,routes,park);
}
