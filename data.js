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
  time: "11:00", forecastTime: "06:50", heatTime: "10:55",
  estimatedVisits: 38337,
  hours: Array.from({length: 14}, (_, index) => String(index + 7).padStart(2, "0") + ":00"),
  observed: [780, 1520, 2460, 3710, 4320, null, null, null, null, null, null, null, null, null],
  forecast: [950, 1700, 2560, 3540, 4600, 5420, 6380, 6740, 6320, 5830, 4920, 3310, 2130, 1460],
  entries:5580,
  reservations:8420,
  hourlyEntries: [480, 940, 1690, 2470, null, null, null, null, null, null, null, null, null, null]
};
const dailySample = {count:watch.entries,reservations:watch.reservations,asOf:watch.time,hourly:watch.hourlyEntries};
const zones = [
  {id:"south", name:"南大门", x:53, y:81, heat:"偏高", tone:"high", detail:"出入口与主游线交汇"},
  {id:"north", name:"北门", x:53.8, y:15, heat:"中等", tone:"mid", detail:"北侧出入口"},
  {id:"lake", name:"黔灵湖", x:35, y:45, heat:"较低", tone:"low", detail:"湖区步道"},
  {id:"temple", name:"弘福寺", x:50, y:47, heat:"中等", tone:"mid", detail:"核心游览区域"},
  {id:"zoo", name:"动物园", x:67, y:55, heat:"中等", tone:"mid", detail:"园内游览区域"}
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
  for (let day = demoSampleDate; day < date; day = addDay(day)) {
    if (!records[day] || records[day] === dailySample) {
      const value = 6800 + (Number(day.slice(8))*791 % 4200);
      records[day] = {count:value,reservations:Math.round(value*1.45)};
    }
  }
  if (date >= demoSampleDate) records[date] = dailySample;
}

const annualReservationDays = Object.keys(records).filter(date => date >= "2026-01-01" && date <= ticketSnapshotDate).sort();
let reservationWeight = 0;
let allocatedReservations = 0;
for (const date of annualReservationDays) {
  reservationWeight += records[date].count;
  const next = Math.round(annualTicketSnapshot.reservations * reservationWeight / annualTicketSnapshot.entries);
  records[date].reservations = next - allocatedReservations;
  allocatedReservations = next;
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
function monthlyTotals(dates,values) {
  const months = new Map();
  dates.forEach((date,index) => {
    const month = date.slice(0,7);
    if (!months.has(month)) months.set(month,null);
    const value = values[index];
    if (value != null) months.set(month,(months.get(month) ?? 0) + value);
  });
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

const dailyProfileDimensions = [
  {key:"age",title:"年龄结构",group:"人口结构",labels:referenceProfile.age.map(([name])=>name),weights:[7,12,36,24,13,8]},
  {key:"sex",title:"性别结构",group:"人口结构",labels:["女性","男性"],weights:[53,47]},
  {key:"stay",title:"游客停留时长",group:"游览行为",labels:referenceProfile.stay.map(([name])=>name),weights:[30,33,20,10,7]},
  {key:"career",title:"职业分布",group:"社会属性",labels:["管理者及企业主","服务人员","文职人员","生产操作人员","个体经营者","专业技术人员"],weights:[2,19,26,2,6,45]},
  {key:"industry",title:"行业分布",group:"社会属性",labels:["住宿餐饮","医疗卫生","交通运输","教育","社会公共管理","IT及电子","日化百货","其他行业"],weights:[14,12,12,11,9,7,7,28]},
  {key:"education",title:"教育水平",group:"社会属性",labels:["高中及以下","大专","本科及以上"],weights:[69,24,7]},
  {key:"life",title:"人生阶段标签",group:"社会属性",labels:["家有小学生","大学生","家有1–3岁小孩","家有初中生","家有高中生","家有3–6岁小孩","孕期","其他阶段"],weights:[70,39,36,27,21,15,12,8],multiple:true},
  {key:"consumption",title:"消费水平",group:"消费能力",labels:["低","中","高"],weights:[9,54,37]},
  {key:"income",title:"收入水平",group:"消费能力",labels:["2499及以下","2500–3999","4000–7999","8000–19999","20000及以上"],weights:[44,9,36,7,4]},
  {key:"car",title:"车辆属性",group:"消费能力",labels:["有车","无车"],weights:[24,76]}
];

function allocateCounts(total,weights) {
  const sum = weights.reduce((result,weight)=>result+weight,0);
  let accumulated = 0;
  let assigned = 0;
  return weights.map(weight => {
    accumulated += weight;
    const next = Math.round(total*accumulated/sum);
    const count = next-assigned;
    assigned = next;
    return count;
  });
}

function dailyLbsProfile(date) {
  if (date < "2026-01-01") return null;
  const seed = Number(date.slice(5).replace("-",""));
  const weekend = [0,6].includes(new Date(date).getUTCDay());
  const sample = 2800 + (seed*137 % 5700) + (weekend ? 2200 : 0);
  const dimensions = dailyProfileDimensions.map((dimension,index) => {
    const weights = dimension.weights.map((weight,position) => weight * (.78 + ((seed*13+index*11+position*7)%45)/100));
    const valid = Math.round(sample*(.83+((seed+index*7)%17)/100));
    const counts = dimension.multiple ? weights.map(weight=>Math.round(valid*Math.min(weight,100)/100)) : allocateCounts(valid,weights);
    return {...dimension,valid,counts};
  });
  return {sample,dimensions};
}

function lbsProfileFor(report) {
  const dates = report.dates.filter(date => date <= report.cutoff && date >= "2026-01-01");
  if (!dates.length) return null;
  const dimensions = dailyProfileDimensions.map(dimension=>({...dimension,valid:0,counts:dimension.labels.map(()=>0)}));
  let size = 0;
  for(const date of dates) {
    const daily = dailyLbsProfile(date);
    size += daily.sample;
    daily.dimensions.forEach((dimension,index)=>{
      dimensions[index].valid += dimension.valid;
      dimension.counts.forEach((count,position)=>{dimensions[index].counts[position] += count;});
    });
  }
  const percent = (count,valid)=>Number((count*100/valid).toFixed(1));
  for(const dimension of dimensions) dimension.values = dimension.labels.map((label,index)=>[label,percent(dimension.counts[index],dimension.valid)]);
  const values = key=>dimensions.find(dimension=>dimension.key===key).values;
  const sexShares = values("sex");
  const sex = sexShares.map(([name,value])=>name+" "+value.toFixed(1)+"%").join(" · ");
  return {period:[dates[0],dates.at(-1)],days:dates.length,size,dimensions,age:values("age"),stay:values("stay"),sexShares,sex};
}

function weeklyProfiles(calendarDate) {
  const weeks = [];
  for(let start = "2026-01-05"; addDay(start,6) < calendarDate; start = addDay(start,7)) {
    const end = addDay(start,6);
    if (start === referenceProfile.period[0]) {
      weeks.push({...referenceProfile,source:"原周度参考"});
      continue;
    }
    const seed = Number(start.slice(5).replace("-",""));
    const adjust = (items,offset) => {
      const other = 100-items.reduce((sum,[,share])=>sum+share,0);
      const weights = items.map(([,value],index)=>value*(.83+((seed+index*11+offset)%30)/100));
      const counts = allocateCounts(1000,[...weights,other]);
      return items.map(([name],index)=>[name,counts[index]/10]).sort((first,second)=>second[1]-first[1]);
    };
    weeks.push({period:[start,end],local:65+(seed%105)/10,inside:adjust(referenceProfile.inside,0),outside:adjust(referenceProfile.outside,7),source:"周度演示"});
  }
  return weeks.reverse();
}

function ticketDistributionFor(report) {
  const labels = ["西南","华东","华中","华南","东北","华北","西北"];
  const totals = labels.map(()=>0);
  let size = 0;
  for(const date of report.available) {
    const total = records[date].count;
    const seed = Number(date.slice(5).replace("-",""));
    const base = [61,10,8,7,6,4,3];
    const weights = base.map((weight,index)=>weight*(.85+((seed+index*7)%30)/100));
    allocateCounts(total,weights).forEach((count,index)=>{totals[index]+=count;});
    size += total;
  }
  return size ? {period:[report.available[0],report.available.at(-1)],shares:labels.map((label,index)=>[label,Number((totals[index]*100/size).toFixed(1))])} : null;
}
function ticketProfileFor(report) {
  if (!report.available.length) return null;
  const age = ["18岁以下","18–24岁","25–34岁","35–44岁","45–54岁","55岁以上"];
  const inside = [["贵阳市",73.5],["毕节市",8.1],["遵义市",6.5],["安顺市",4.6],["黔南州",3.2]];
  const outside = [["重庆市",24.3],["四川省",19.4],["湖南省",11.5],["广东省",10.2],["云南省",7.8]];
  const counts = {size:0, local:0, female:0, age:Array(6).fill(0)};
  const originGroups = [{items:inside,counts:inside.map(()=>0)},{items:outside,counts:outside.map(()=>0)}];
  for (const date of report.available) {
    const weekday = new Date(date).getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    const size = Math.floor(records[date].count * (weekend ? .77 : .81));
    const local = Math.round(size * (weekend ? .74 : .79));
    const seed = Number(date.slice(5).replace("-",""));
    const ageShares = weekend ? [16,14,24,25,13] : [9,15,29,24,14];
    counts.size += size;
    counts.local += local;
    originGroups.forEach(({items,counts:totals},group)=>{
      const other = 100-items.reduce((sum,[,share])=>sum+share,0);
      const weights = items.map(([,share],index)=>share*(.78+((seed+group*19+index*13)%45)/100));
      allocateCounts(group === 0 ? local : size-local,[...weights,other]).slice(0,items.length)
        .forEach((value,index)=>{totals[index]+=value;});
    });
    counts.female += Math.round(size * (weekend ? .56 : .52));
    const split = ageShares.map((share) => Math.round(size * share / 100));
    split.push(size - split.reduce((sum,value) => sum + value,0));
    split.forEach((value,index) => { counts.age[index] += value; });
  }
  if (!counts.size) return null;
  const percent = (count) => Number((count / counts.size * 100).toFixed(1));
  const female = percent(counts.female);
  const rankings = originGroups.map(({items,counts:totals},group)=>{
    const total = group === 0 ? counts.local : counts.size-counts.local;
    return items.map(([name],index)=>[name,total ? Number((totals[index]*100/total).toFixed(1)) : 0])
      .sort((first,second)=>second[1]-first[1]);
  });
  return {
    size:counts.size, local:percent(counts.local),
    period:[report.available[0],report.available.at(-1)],
    inside:rankings[0],outside:rankings[1],
    originCounts:originGroups.flatMap(({items,counts:totals},group)=>
      items.map(([name],index)=>({name,count:totals[index],local:group===0}))),
    age:age.map((label,index) => [label,percent(counts.age[index])]),
    sexShares:[["女性",female],["男性",Number((100-female).toFixed(1))]],
    sex:"女性 " + female.toFixed(1) + "% · 男性 " + (100-female).toFixed(1) + "%"
  };
}
const disposition = {
  normal:"样例可用", delayed:"LBS观测延迟", missing:"LBS观测缺失", forecast:"客流预测缺失", zero:"闸机有效零值",
  heat:"热力图层缺失"
};
