const palette = {cyan:"#52dcef", mint:"#46e5bc", blue:"#559dff", gold:"#f0c56d"};
const graphDefinitions = [];

function canvasContext(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return null;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio,0,0,ratio,0,0);
  return {ctx,width,height};
}

function chartMarkup(labels, series, options = {}) {
  const id = graphDefinitions.push({labels, series, options}) - 1;
  const description = options.label ?? "统计图";
  return '<div class="chart-holder"><canvas role="img" aria-label="' + description + '" data-graph="' + id + '"></canvas><div class="chart-tooltip" hidden></div></div>';
}

function drawCharts(root = document) {
  root.querySelectorAll("[data-graph]").forEach((canvas) => {
    const def = graphDefinitions[Number(canvas.dataset.graph)];
    const context = canvasContext(canvas);
    if (!def || !context) return;
    const {ctx,width,height} = context;
    const {labels,series,options} = def;
    const left = options.spark ? 5 : options.left ?? 42;
    const right = options.spark ? 7 : 16;
    const top = options.spark ? 7 : 15;
    const bottom = options.spark ? 7 : 25;
    const plotWidth = Math.max(1,width-left-right);
    const plotHeight = Math.max(1,height-top-bottom);
    const max = Math.max(1,...series.flatMap((item) => item.values.filter((value) => value != null)));
    const step = options.step ?? (max > 15000 ? 10000 : max > 3000 ? 2000 : max > 900 ? 500 : max > 100 ? 50 : 10);
    const cap = options.max ?? Math.ceil(max / step) * step;
    const slot = plotWidth / Math.max(1,labels.length);
    const plotX = (index) => left + (index + .5) * slot;
    const plotY = (value) => top + plotHeight * (1 - value / cap);
    const key = plotY(0);
    ctx.font = '11px "Microsoft YaHei", sans-serif';
    ctx.lineWidth = 1;

    if (!options.spark) {
      for (let tick = 0; tick <= 4; tick++) {
        const value = cap * tick / 4;
        const y = plotY(value);
        ctx.strokeStyle = tick === 0 ? "#3b6382" : "#2e54726f";
        ctx.setLineDash(tick === 0 ? [] : [4,4]);
        ctx.beginPath(); ctx.moveTo(left,y); ctx.lineTo(width-right,y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#91afc8";
        ctx.textAlign = "right";
        const axisLabel = options.percent ? Math.round(value) + "%" : value >= 10000 ? (value/10000).toFixed(1).replace(/\.0$/,"") + "万" : Math.round(value);
        ctx.fillText(axisLabel,left-7,y+3);
      }
      ctx.textAlign = "center";
      const stride = Math.max(1,Math.ceil(labels.length / Math.max(1,Math.floor(plotWidth/(options.labelWidth ?? 42)))));
      labels.forEach((label,index) => {
        if (index % stride === 0 && (index === labels.length - 1 || labels.length - 1 - index >= stride)
          || index === labels.length - 1) {
          ctx.fillStyle = options.selected === index ? "#a6f5ff" : "#9bb8d0";
          ctx.fillText(label,plotX(index),height-7);
        }
      });
    }
    if (options.divider != null) {
      const x = plotX(options.divider);
      ctx.fillStyle = "#608ee313"; ctx.fillRect(x,top,width-right-x,plotHeight);
      ctx.strokeStyle = "#90bedb75"; ctx.setLineDash([4,4]);
      ctx.beginPath(); ctx.moveTo(x,top); ctx.lineTo(x,key); ctx.stroke();
      ctx.setLineDash([]);
    }

    const bars = series.filter((item) => item.type === "bar");
    series.forEach((item) => {
      const color = palette[item.color] ?? palette.cyan;
      if (item.type === "bar") {
        const groupWidth = Math.min(options.big ? 64 : 25,slot * (bars.length > 1 ? .8 : .55));
        const barWidth = groupWidth / bars.length;
        const barOffset = barWidth * (bars.indexOf(item) - (bars.length - 1) / 2);
        item.values.forEach((value,index) => {
          const x = plotX(index) + barOffset;
          if (value == null) {
            if (options.missing?.includes(index)) {
              ctx.fillStyle = palette.gold; ctx.textAlign = "center"; ctx.fillText("缺数",x,key-11);
            }
            return;
          }
          const y = plotY(value);
          const active = index === options.selected || index === options.highlight;
          const barColor = active ? palette.gold : color;
          const gradient = ctx.createLinearGradient(0,top,0,key);
          gradient.addColorStop(0,barColor);
          gradient.addColorStop(1,active ? "#ae713c" : bars.length > 1 ? color + "3d" : "#154979");
          ctx.fillStyle = gradient;
          const width = bars.length > 1 ? Math.max(1,barWidth-1) : barWidth;
          ctx.fillRect(x-width/2,y,width,Math.max(0,key-y));
          ctx.fillStyle = barColor;
          if (value) ctx.fillRect(x-width/2,y,width,2);
          if ((options.values && slot > 47) || (index === options.highlight && options.showHighlight)) {
            ctx.fillStyle = active ? palette.gold : "#cce6f5";
            ctx.textAlign = "center";
            ctx.font = '13px Bahnschrift, "Microsoft YaHei", sans-serif';
            ctx.fillText(number(value) + (options.percent ? "%" : ""),x,Math.max(12,y-7));
          }
        });
        return;
      }
      const points = item.values.map((value,index) => value == null ? null : [plotX(index),plotY(value)]);
      const segments = [];
      let segment = [];
      points.concat(null).forEach((point) => {
        if (point) segment.push(point);
        else if (segment.length) { segments.push(segment); segment = []; }
      });
      segments.forEach((part) => {
        if (item.fill) {
          const gradient = ctx.createLinearGradient(0,top,0,key);
          gradient.addColorStop(0,color+"57"); gradient.addColorStop(1,color+"03");
          ctx.beginPath(); ctx.moveTo(part[0][0],key);
          part.forEach(([x,y]) => ctx.lineTo(x,y));
          ctx.lineTo(part.at(-1)[0],key); ctx.closePath();
          ctx.fillStyle = gradient; ctx.fill();
        }
        ctx.beginPath();
        part.forEach(([x,y],index) => index ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
        ctx.lineWidth = options.spark ? 1.8 : 2.2; ctx.strokeStyle = color;
        if (item.dashed) ctx.setLineDash([6,4]);
        ctx.stroke(); ctx.setLineDash([]);
        if (!options.spark) part.forEach(([x,y]) => {
          ctx.beginPath(); ctx.arc(x,y,2.5,0,Math.PI*2); ctx.fillStyle = color; ctx.fill();
        });
      });
    });

    const tooltip = canvas.nextElementSibling;
    const indexFor = (event) => {
      const bounds = canvas.getBoundingClientRect();
      const x = (event.clientX-bounds.left) * width / bounds.width;
      return Math.max(0,Math.min(labels.length-1,Math.floor((x-left)/slot)));
    };
    canvas.dataset.clickable = Boolean(options.onClick);
    canvas.onpointermove = (event) => {
      const index = indexFor(event);
      tooltip.textContent = labels[index] + "　" + series.map((item) => item.name + " " + (item.values[index] == null ? "暂无" : number(item.values[index]) + (options.percent ? "%" : (options.unit ?? "")))).join("　");
      tooltip.hidden = false;
      tooltip.style.left = Math.max(0,Math.min(width-tooltip.offsetWidth,plotX(index)-18)) + "px";
      tooltip.style.top = "1px";
    };
    canvas.onpointerleave = () => { tooltip.hidden = true; };
    canvas.onclick = options.onClick ? (event) => options.onClick(indexFor(event)) : null;
  });
}

const parkBoundary = "M493 54 L577 46 L635 69 L657 104 L701 115 L725 169 L766 193 L780 239 L752 265 L766 303 L714 345 L667 345 L624 381 L562 389 L519 417 L467 404 L432 374 L380 361 L343 328 L290 332 L260 296 L252 252 L282 225 L268 180 L298 150 L319 108 L371 112 L410 83 L459 91 Z";
const mainRoads = [
  "M-25 311 C90 273 116 233 171 222 S230 236 261 211 C318 169 307 112 370 93 S455 77 506 40 L535 -15",
  "M16 434 C138 412 193 358 232 318 S300 333 329 369 C359 402 411 399 455 419 S550 412 623 418 C695 425 744 370 806 357 S904 387 1025 328",
  "M628 -10 C649 46 688 58 708 87 S718 146 748 163 C797 192 833 172 855 209 S911 254 1024 220",
  "M897 -15 C874 55 827 89 838 153 S863 220 848 260 S803 309 813 361 S850 406 845 468",
  "M179 -15 C188 80 168 139 182 179 S206 237 191 292 S159 366 192 462",
  "M554 -8 C579 96 651 103 685 148 S732 245 698 296 S595 371 567 473"
];
const secondaryRoads = [
  "M-5 159 C117 176 172 128 251 139 S327 173 393 152",
  "M-12 115 C105 131 133 75 205 67 S265 110 316 108",
  "M20 357 C122 358 156 307 225 309 M99 448 C141 348 134 305 168 263",
  "M91 -8 C128 69 87 112 111 180 S158 249 127 315 M292 0 C270 53 280 74 328 111",
  "M781 -10 C753 68 775 101 836 121 M1020 77 C930 65 886 125 838 108 M1017 157 C951 143 891 166 860 201",
  "M882 217 C918 266 895 317 865 352 M980 211 C940 264 955 311 922 463",
  "M1000 279 C945 299 874 282 821 313 S749 352 705 364 M774 369 C779 404 735 425 715 454",
  "M217 389 C284 386 307 429 321 460 M374 402 L370 452 M446 421 L420 470 M667 401 L672 459"
];
const paths = [
  "M534 68 C531 113 569 148 538 173 S461 182 474 220 S550 235 548 275 S510 325 533 378",
  "M330 207 C359 200 398 175 426 190 S468 242 525 247 S622 210 674 235 S717 282 693 313",
  "M345 274 C369 290 417 302 460 283 S483 249 511 244",
  "M428 119 C451 145 430 181 448 205 M527 294 C574 302 618 274 671 260",
  "M518 351 C488 363 451 353 420 329 S363 337 339 310 M554 145 C611 146 660 171 691 215"
];
const shapes = [
  ["M262 255 Q314 175 427 160 T562 142 T744 193 Q675 257 668 290 T562 361 Q510 330 437 351 T260 317 Z","#16493d"],
  ["M320 148 Q380 119 441 97 L485 95 Q556 96 596 74 L653 111 Q594 137 562 172 T420 181 Z","#1b513f"],
  ["M355 278 Q432 224 471 259 T557 266 Q608 249 634 217 T713 227 Q694 304 637 314 T541 356 Q475 324 402 341 Z","#1c4e40"],
  ["M437 361 Q444 306 486 309 T558 303 Q577 362 625 374 L560 389 L519 417 Z","#16483b"],
  ["M298 198 C321 187 330 200 344 196 C363 190 372 169 391 177 C414 187 402 209 390 223 C379 235 353 231 346 249 C339 265 318 258 309 245 C301 231 278 218 298 198 Z","#115070"]
];
function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (Math.imul(1664525,value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
function drawMap(canvas) {
  const context = canvasContext(canvas);
  if (!context) return;
  const {ctx,width,height} = context;
  ctx.scale(width / 1000, height / 450);
  const gradient = ctx.createLinearGradient(50,0,840,460);
  gradient.addColorStop(0,"#0d2434"); gradient.addColorStop(.5,"#143542"); gradient.addColorStop(1,"#0c2234");
  ctx.fillStyle = gradient; ctx.fillRect(0,0,1000,450);
  const random = seededRandom(821);
  const boundary = new Path2D(parkBoundary);
  for (let index = 0; index < 530; index++) {
    const x = random()*1000, y = random()*450;
    const cellWidth = 4+random()*28, cellHeight = 2+random()*14;
    ctx.fillStyle = index % 4 === 0 ? "#41647725" : "#1a3a4b";
    ctx.fillRect(x,y,cellWidth,cellHeight);
    if (index % 5 === 0) {
      ctx.strokeStyle = "#53718430"; ctx.lineWidth = .55;
      ctx.strokeRect(x,y,cellWidth,cellHeight);
    }
  }
  ctx.lineCap = "round";
  secondaryRoads.forEach((road) => {
    const path = new Path2D(road);
    ctx.strokeStyle = "#42607576"; ctx.lineWidth = 4; ctx.stroke(path);
    ctx.strokeStyle = "#5e7c8e62"; ctx.lineWidth = 1; ctx.stroke(path);
  });
  mainRoads.forEach((road) => {
    const path = new Path2D(road);
    ctx.strokeStyle = "#544c4d"; ctx.lineWidth = 7; ctx.stroke(path);
    ctx.strokeStyle = "#aa987365"; ctx.lineWidth = 2; ctx.stroke(path);
  });
  ctx.save(); ctx.clip(boundary);
  ctx.fillStyle = "#183e38"; ctx.fillRect(230,35,560,395);
  shapes.forEach(([path,color]) => { ctx.fillStyle = color; ctx.fill(new Path2D(path)); });
  for (let index = 0; index < 31; index++) {
    const x = 255+random()*510, y = 65+random()*335;
    for (let line = 1; line <= 4; line++) {
      ctx.beginPath(); ctx.ellipse(x,y,line*8+3,line*4+2,-.35,0,Math.PI*2);
      ctx.strokeStyle = "#78a77d20"; ctx.lineWidth = .65; ctx.stroke();
    }
  }
  paths.forEach((road,i) => {
    const path = new Path2D(road);
    ctx.strokeStyle = i === 0 ? "#93b49b98" : "#81ab9470";
    ctx.lineWidth = i === 0 ? 2.8 : 1.6;
    if (i > 1) ctx.setLineDash([4,3]);
    ctx.stroke(path); ctx.setLineDash([]);
  });
  ctx.restore();
  ctx.strokeStyle = "#48c0bb29"; ctx.lineWidth = 6; ctx.stroke(boundary);
  ctx.strokeStyle = "#66decebd"; ctx.lineWidth = 1.5; ctx.setLineDash([6,5]); ctx.stroke(boundary); ctx.setLineDash([]);
  ctx.font = '18px "Microsoft YaHei", sans-serif'; ctx.textAlign = "center";
  ctx.fillStyle = "#9ae4c68a"; ctx.fillText("黔灵山公园",512,290);
  ctx.font = '13px "Microsoft YaHei", sans-serif'; ctx.fillStyle = "#9db6c7b0";
  [["八鸽岩路",781,64],["北京西路",239,401],["枣山路",682,413],["北京路",839,292]].forEach(([label,x,y]) => ctx.fillText(label,x,y));
}
function drawHeat(canvas) {
  const context = canvasContext(canvas);
  if (!context) return;
  const {ctx,width,height} = context;
  ctx.scale(width/1000,height/450);
  const spots = [[529,367,103,0],[489,379,55,1],[559,383,57,1],[538,66,69,1],[506,91,45,2],[502,211,65,2],[669,250,57,2],[348,207,57,3],[416,316,45,3]];
  const colors = [
    ["#ff805fd9","#ffbc68be","#65dfa794","#2782ff48"],
    ["#f0bd66b8","#b8df6ca5","#3cd5af81","#3988f848"],
    ["#b2e98c9c","#69df9c90","#339fc374","#3879fc32"],
    ["#58e7b888","#57bdde72","#2778f04c","#3879fc21"]
  ];
  for (const [x,y,radius,level] of spots) {
    const tint = ctx.createRadialGradient(x,y,0,x,y,radius);
    [0,.23,.46,.72].forEach((stop,index) => tint.addColorStop(stop,colors[level][index]));
    tint.addColorStop(1,"transparent");
    ctx.fillStyle = tint;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
}
