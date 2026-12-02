const formatNumber = new Intl.NumberFormat("zh-CN");
const number = (value) => value == null ? "—" : formatNumber.format(value);
const shortDate = (date) => date.slice(5);
const addDay = (date, days = 1) => new Date(Date.parse(date + "T00:00:00Z") + days * 86400000).toISOString().slice(0, 10);
const monthDate = (year, month, day = 1) => new Date(Date.UTC(Number(year),month - 1,day)).toISOString().slice(0,10);

const ticketSnapshotDate = "2026-12-01";
const demoSampleDate = "2026-12-02";
const annualTicketSnapshot = {year:"2026", entries:3935976, reservations:6286039};
const siteCapacity = 120000;
const watch = {
  time: "11:00", forecastTime: "10:50", heatTime: "10:55",
  estimatedVisits: 38337,
  hours: Array.from({length: 14}, (_, index) => String(index + 7).padStart(2, "0") + ":00"),
  observed: [780, 1520, 2460, 3710, 4320, null, null, null, null, null, null, null, null, null],
  forecast: [null, null, null, null, 4320, 5420, 6380, 6740, 6320, 5830, 4920, 3310, 2130, 1460],
  entries:5580,
  reservations:8420,
  hourlyEntries: [480, 940, 1690, 2470, null, null, null, null, null, null, null, null, null, null]
};
const dailySample = {count:watch.entries,reservations:watch.reservations,asOf:watch.time,hourly:watch.hourlyEntries};
const zones = [
  {id:"south", name:"南大门", x:53, y:81, heat:"偏高", tone:"high", camera:"南大门出口2", state:"sample", px:56, py:87,
    detail:"出入口与主游线交汇", action:"调看出口画面，核实排队范围和通行方向。"},
  {id:"north", name:"北门", x:53.8, y:15, heat:"中等", tone:"mid", camera:"北门广场（演示）", state:"offline", px:57, py:22,
    detail:"北侧出入口", action:"点位离线，联系北门现场值班人员核实。"},
  {id:"lake", name:"黔灵湖", x:35, y:45, heat:"较低", tone:"low", camera:null, state:"none",
    detail:"湖区步道", action:"暂无视频覆盖，联系湖区巡查人员核实。"},
  {id:"temple", name:"弘福寺", x:50, y:47, heat:"中等", tone:"mid", camera:null, state:"none",
    detail:"核心游览区域", action:"暂无视频覆盖，联系现场巡查人员核实。"},
  {id:"zoo", name:"动物园", x:67, y:55, heat:"中等", tone:"mid", camera:null, state:"none",
    detail:"园内游览区域", action:"暂无视频覆盖，联系现场巡查人员核实。"}
];

const holidayNames = {
  newYear:"元旦", spring:"春节", qingming:"清明节", labor:"劳动节",
  dragonBoat:"端午节", moon:"中秋节", autumn:"国庆节"
};
const holidayCalendar = {
  2025: {
    newYear:["01-01","01-01"], spring:["01-28","02-04"], qingming:["04-04","04-06"],
    labor:["05-01","05-05"], dragonBoat:["05-31","06-02"],
    moon:["10-01","10-08"], autumn:["10-01","10-08"]
  },
  2026: {
    newYear:["01-01","01-03"], spring:["02-15","02-23"], qingming:["04-04","04-06"],
    labor:["05-01","05-05"], dragonBoat:["06-19","06-21"],
    moon:["09-25","09-27"], autumn:["10-01","10-07"]
  },
  2027: {
    newYear:["01-01","01-03"], spring:["02-05","02-13"], qingming:["04-03","04-05"],
    labor:["05-01","05-05"], dragonBoat:["06-09","06-09"],
    moon:["09-15","09-15"], autumn:["10-01","10-07"]
  }
};
function holidaysFor(year) {
  return Object.entries(holidayNames).map(([id,label]) => {
    const dates = holidayCalendar[year]?.[id];
    const start = dates ? year + "-" + dates[0] : null;
    const end = dates ? year + "-" + dates[1] : null;
    return {id,label,start,end};
  });
}
const records = {
  "2026-10-01": {count:21650}, "2025-10-01": {count:19460},
  "2026-10-02": {count:27846}, "2025-10-02": {count:23900},
  "2026-10-03": {count:32480}, "2025-10-03": {count:28330},
  "2026-10-04": {count:29173}, "2025-10-04": {count:25870},
  "2026-10-05": {count:26204}, "2025-10-05": {count:24390},
  "2026-10-06": {count:21435}, "2025-10-06": {count:19785},
  "2026-10-07": {count:17854}, "2025-10-07": {count:16378},
  "2026-09-25": {count:13840}, "2026-09-27": {count:17652},
  [ticketSnapshotDate]: {count:11553,asOf:"16:00",source:"票务截图",
    hourly:[135, 420, 1086, 1650, 1736, 1535, 1422, 1460, 1270, 839, null, null, null, null]}
};
const distributionDays = [];
for (let date = annualTicketSnapshot.year + "-01-01"; date < ticketSnapshotDate; date = addDay(date)) {
  if (records[date] || date === "2026-09-26") continue;
  const weekday = new Date(date).getUTCDay();
  const month = Number(date.slice(5,7));
  const day = Number(date.slice(8));
  const weekend = weekday === 0 || weekday === 6;
  distributionDays.push({date,weight:6100 + (weekend ? 5200 : 0) + ((month * 173 + day * 97) % 2800)});
}
const existingEntries = Object.entries(records).filter(([date]) => date.startsWith(annualTicketSnapshot.year))
  .reduce((sum,[,record]) => sum + record.count,0);
const distributionTotal = annualTicketSnapshot.entries - existingEntries;
const totalWeight = distributionDays.reduce((sum,{weight}) => sum + weight,0);
let weightSoFar = 0;
let distributed = 0;
for (const {date,weight} of distributionDays) {
  weightSoFar += weight;
  const next = Math.round(distributionTotal * weightSoFar / totalWeight);
  records[date] = {count:next - distributed};
  distributed = next;
}
records[demoSampleDate] = dailySample;

function activateDailySample(date) {
  if (date >= demoSampleDate) records[date] ??= dailySample;
}

const statsGrains = {day:"日", month:"月", quarter:"季", year:"年"};
const quarterOf = (date) => Math.ceil(Number(date.slice(5,7)) / 3);
function statsRange(grain, date) {
  const year = date.slice(0,4);
  if (grain === "day") return {start:date,end:date,label:date};
  const month = Number(date.slice(5,7));
  const quarter = quarterOf(date);
  if (grain === "month") return {
    start:monthDate(year,month),end:monthDate(year,month+1,0),label:year + " 年 " + month + " 月"
  };
  if (grain === "quarter") return {
    start:monthDate(year,quarter*3-2),end:monthDate(year,quarter*3+1,0),label:year + " 年第 " + quarter + " 季度"
  };
  return {start:year + "-01-01",end:year + "-12-31",label:year + " 全年"};
}
function monthlyTotals(report) {
  const months = new Map();
  for (const date of report.dates) {
    const month = date.slice(0,7);
    if (!months.has(month)) months.set(month,null);
    if (date <= report.cutoff && records[date]) months.set(month,(months.get(month) ?? 0) + records[date].count);
  }
  return [...months].map(([month,value]) => ({month,value}));
}
const weights = [4, 12, 27, 43, 52, 48, 42, 47, 39, 27, 16, 8, 4, 1];
function hourlyCounts(record, date) {
  if (!record) return watch.hours.map(() => null);
  if (record.hourly) return record.hourly;
  const total = weights.reduce((sum, value) => sum + value, 0);
  const counts = weights.map((value) => Math.floor(value * record.count / total));
  counts[date === "2026-10-03" ? 4 : 5] += record.count - counts.reduce((sum, value) => sum + value, 0);
  return counts;
}
function reportFor(start, end, cutoff) {
  const dates = [];
  for (let date = start; date <= end; date = addDay(date)) dates.push(date);
  const elapsed = dates.filter((date) => date <= cutoff);
  const upcoming = dates.filter((date) => date > cutoff);
  const available = elapsed.filter((date) => records[date]);
  const missing = elapsed.filter((date) => !records[date]);
  const total = available.reduce((sum, date) => sum + records[date].count, 0);
  const reservationDays = elapsed.filter((date) => records[date]?.reservations != null);
  const reservations = reservationDays.reduce((sum,date) => sum + records[date].reservations,0);
  const latestDate = available.at(-1);
  const asOf = latestDate ? records[latestDate].asOf : null;
  return {dates, cutoff, available, missing, upcoming, total, reservationDays, reservations, latestDate, asOf};
}

const profile = {
  period: ["2026-10-01", "2026-10-07"], size: 28640, local: 68.4,
  inside: [["贵阳市",64.1], ["遵义市",9.7], ["毕节市",7.3], ["安顺市",5.6], ["黔南州",4.1]],
  outside: [["四川省",19.2], ["重庆市",16.4], ["广东省",13.8], ["云南省",9.2], ["湖南省",8.4]],
  age: [["18岁以下",8], ["18–24岁",14], ["25–34岁",34], ["35–44岁",23], ["45–54岁",13], ["55岁以上",8]],
  stay: [["1小时以内",23.6], ["1–2小时",34.8], ["2–3小时",23.2], ["3–4小时",11.5], ["4小时以上",6.9]],
  sex: "女性 55.1% · 男性 44.9%"
};
const referenceProfile = {
  ...profile,
  period:["2026-11-23","2026-11-29"], size:null, local:72.5,
  inside:[["贵阳市",70.2],["毕节市",7.5],["遵义市",6.8],["安顺市",4.2],["黔南州",3.7]],
  outside:[["广东省",14.2],["四川省",13.7],["浙江省",10.1],["重庆市",8.8],["福建省",7.3]],
  age:[["18岁以下",7],["18–24岁",12],["25–34岁",36],["35–44岁",24],["45–54岁",13],["55岁以上",8]],
  stay:[["1小时以内",30.4],["1–2小时",32.7],["2–3小时",20.3],["3–4小时",10.2],["4小时以上",6.4]],
  sex:"女性 53.2% · 男性 46.8%"
};
function ticketProfileFor(report) {
  if (!report.available.length) return null;
  const age = ["18岁以下","18–24岁","25–34岁","35–44岁","45–54岁","55岁以上"];
  const counts = {size:0, local:0, female:0, age:Array(6).fill(0)};
  for (const date of report.available) {
    const weekday = new Date(date).getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    const size = Math.floor(records[date].count * (weekend ? .77 : .81));
    const ageShares = weekend ? [16,14,24,25,13] : [9,15,29,24,14];
    counts.size += size;
    counts.local += Math.round(size * (weekend ? .74 : .79));
    counts.female += Math.round(size * (weekend ? .56 : .52));
    const split = ageShares.map((share) => Math.round(size * share / 100));
    split.push(size - split.reduce((sum,value) => sum + value,0));
    split.forEach((value,index) => { counts.age[index] += value; });
  }
  if (!counts.size) return null;
  const percent = (count) => Number((count / counts.size * 100).toFixed(1));
  const female = percent(counts.female);
  return {
    size:counts.size, local:percent(counts.local),
    period:[report.available[0],report.available.at(-1)],
    inside:[["贵阳市",73.5],["毕节市",8.1],["遵义市",6.5],["安顺市",4.6],["黔南州",3.2]],
    outside:[["重庆市",24.3],["四川省",19.4],["湖南省",11.5],["广东省",10.2],["云南省",7.8]],
    age:age.map((label,index) => [label,percent(counts.age[index])]),
    sex:"女性 " + female.toFixed(1) + "% · 男性 " + (100-female).toFixed(1) + "%"
  };
}
const disposition = {
  normal:"样例可用", delayed:"LBS观测延迟", missing:"LBS观测缺失", forecast:"客流预测缺失", zero:"闸机有效零值",
  heat:"热力图层缺失", restricted:"视频无访问权限"
};
