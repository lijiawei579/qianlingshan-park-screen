const bookingHours = Array.from({length:24},(_,hour) => String(hour).padStart(2,"0") + ":00");
const bookingHourValues = [98600,21230,13600,9454,32400,107600,146000,277600,391200,580500,743800,629800,562400,600500,544800,407200,196600,110300,93200,86400,106200,112800,130000,146200];
const bookingLeadLabels = ["1天内","2–3天","4–5天","6–7天","7天以上"];
const bookingLeadValues = [5784000,220500,102100,57380,121600];

function bookingPanel(selected, split = false) {
  const hour = selected === "hours";
  const tabs = split ? "" : '<div class="booking-tabs" role="group" aria-label="预约分析维度">' +
    button("预约时段","booking","hours","small-btn",hour) +
    button("提前天数","booking","lead","small-btn",!hour) + "</div>";
  const chart = chartMarkup(hour ? bookingHours : bookingLeadLabels,[
    {name:"预约票",values:hour ? bookingHourValues : bookingLeadValues,type:"bar",color:hour ? "blue" : "cyan"}
  ],{label:hour ? "预约票时间段统计" : "预约提前天数",unit:"人次",left:40,labelWidth:hour ? 48 : 37});
  return panel(split ? hour ? "预约时段" : "提前预约天数" : "预约分析","票务 · 原屏全年",tabs + chart +
    '<div class="chart-caption"><span>' + (hour ? "按预约操作时间" : "距预约入园日期") + '</span><span>单位 人次</span></div>',
    "booking-panel","chart-body");
}

function capacityStrip() {
  return '<div class="capacity-strip"><span>单日最大承载量</span><strong class="num">' + (siteCapacity / 10000) + '</strong><span>万人</span></div>';
}
