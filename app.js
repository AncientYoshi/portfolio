const root = document.documentElement;
const themeButton = document.querySelector(".theme");

function readTheme() {
  try {
    return localStorage.getItem("portfolio-theme") === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function setTheme(theme) {
  root.dataset.theme = theme;
  const light = theme === "light";
  const label = light ? "Use dark theme" : "Use light theme";
  themeButton.setAttribute("aria-label", label);
  themeButton.title = label;
  themeButton.firstElementChild.textContent = light ? "☾" : "☼";
}

setTheme(readTheme());
themeButton.hidden = false;
themeButton.addEventListener("click", () => {
  setTheme(root.dataset.theme === "light" ? "dark" : "light");
  try {
    localStorage.setItem("portfolio-theme", root.dataset.theme);
  } catch {
    // The theme still applies when browser storage is unavailable.
  }
  drawStack();
});

const canvas = document.getElementById("stack");
const pen = canvas.getContext("2d");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let elapsed = 0;
let lastFrame = null;
let frame = null;
let inView = !("IntersectionObserver" in window);

// All three enclosures share a projection so the connectors align between layers.
function drawStack() {
  if (!pen || !canvas.clientWidth) return;
  const width = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 3));
  const height = Math.round(width * 2 / 3);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, width, height);
  pen.setTransform(width / 600, 0, 0, canvas.height / 400, 0, 0);
  pen.lineJoin = "round";
  const light = root.dataset.theme === "light";
  const edge = light ? "#536f9a" : "#7898c6";
  const bright = light ? "#2858ad" : "#96baff";
  const trace = light ? "#9eaec8" : "#41516c";
  const top = light ? "#dde6f5" : "#263349";
  const face = light ? "#b3c3db" : "#1e293c";
  const side = light ? "#c5d2e6" : "#192336";
  const iso = (x, z, y) => [274 + x - z, y + (x + z) * .465];

  function path(points, color, fill, weight = 1) {
    pen.beginPath();
    points.forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y));
    if (fill) {
      pen.closePath();
      pen.fillStyle = fill;
      pen.fill();
    }
    if (color) {
      pen.strokeStyle = color;
      pen.lineWidth = weight;
      pen.stroke();
    }
  }
  function dot(x, y, radius, color) {
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
    pen.fillStyle = color;
    pen.fill();
  }
  function plane(x, z, sizeX, sizeZ, y, stroke, fill) {
    path([iso(x,z,y), iso(x+sizeX,z,y), iso(x+sizeX,z+sizeZ,y), iso(x,z+sizeZ,y)], stroke, fill);
  }
  function enclosure(y, highlight) {
    const corners = [[-71,-71],[71,-71],[71,71],[-71,71]];
    const [back,right,front,left] = corners.map(([x,z]) => iso(x,z,y));
    const lower = ([x,h]) => [x,h+19];
    path([left,front,lower(front),lower(left)], edge, face);
    path([front,right,lower(right),lower(front)], edge, side);
    path([back,right,front,left], highlight ? bright : edge, top, 1.4);
    plane(-65,-65,130,130,y,trace,null);
    // Rack vents and indicator lights on the two vertical faces.
    for (let x = -55; x < 30; x += 6) {
      path([iso(x,71,y+6),iso(x,71,y+13)], edge, null, 1.6);
    }
    for (let z = -52; z < 18; z += 6) {
      path([iso(71,z,y+6),iso(71,z,y+12)], trace, null, 1.4);
    }
    [43,51,59].forEach(x => dot(...iso(x,71,y+10),1.7,bright));
    for (const [x,z] of corners) {
      dot(...iso(x*.84,z*.84,y),1.5,edge);
    }
  }

  // Circuit traces fan out from the data layer on the ground plane.
  for (let i = 0; i < 4; i++) {
    const lane = 11 * i;
    const leftRoute = [[179,288+lane],[122,315+lane],[92-lane,315+lane],[69-lane,327+lane]];
    const rightRoute = [[370,292+lane],[431,322+lane],[479+lane,322+lane],[497+lane,331+lane]];
    [leftRoute,rightRoute].forEach(points => {
      path(points,trace,null);
      dot(...points[points.length-1],2.2,edge);
    });
  }
  const lift = reducedMotion.matches ? 0 : Math.sin(elapsed * Math.PI * 2 / 6);
  const apiY = 125 - 11 * lift;
  const servicesY = 196 - 4 * lift;
  const storageY = 267 + 2 * lift;
  enclosure(storageY,false);
  for (const [y, below] of [[servicesY, storageY], [apiY, servicesY]]) {
    pen.setLineDash([3,4]);
    for (const [x,z] of [[-62,62],[62,62],[62,-62],[-62,-62]]) {
      path([iso(x,z,y+18),iso(x,z,below)],edge,null);
    }
    pen.setLineDash([]);
    enclosure(y, y === apiY);
  }

  // Connect the processor to its board, then draw the package and its pins.
  for (const dir of [-1,1]) {
    for (let i = -3; i <= 3; i++) {
      const lane = i * 7;
      const end = 48 + (Math.abs(i) % 3) * 4;
      path([iso(28*dir,lane,apiY),iso(39*dir,lane,apiY),iso(45*dir,lane+4,apiY),iso(end*dir,lane+4,apiY)],edge,null,.8);
      path([iso(lane,28*dir,apiY),iso(lane,39*dir,apiY),iso(lane-4,45*dir,apiY),iso(lane-4,end*dir,apiY)],edge,null,.8);
      dot(...iso(end*dir,lane+4,apiY),1.1,edge);
    }
  }
  plane(-28,-28,56,56,apiY-1,bright,face);
  plane(-23,-23,46,46,apiY-3,edge,top);
  pen.save();
  pen.transform(1,.465,-1,.465,274,apiY-3);
  pen.fillStyle = bright;
  pen.font = "bold 19px monospace";
  pen.textAlign = "center";
  pen.fillText("</>",0,6);
  pen.restore();

  // Route traffic beside the stack so the plates never obscure the arrow.
  const railX = 99;
  const ports = [apiY + 9, servicesY + 9, storageY + 9];
  path([[railX, ports[0]], [railX, ports[2]]], edge, null);
  for (const portY of ports) {
    path([[railX, portY], [132, portY]], edge, null);
    dot(132, portY, 2, edge);
  }

  function trafficArrow(centerY, direction) {
    const color = direction === 1 ? bright : (light ? "#9d470e" : "#ffb477");
    const tipY = centerY + direction * 8;
    path([[railX, centerY - direction * 8], [railX, tipY]], color, null, 2.6);
    path([[railX - 5, tipY - direction * 6], [railX, tipY],
          [railX + 5, tipY - direction * 6]], color, null, 2.6);
    pen.save();
    pen.fillStyle = color;
    pen.font = "600 13px ui-monospace, monospace";
    pen.textAlign = "right";
    pen.fillText(direction === 1 ? "Request" : "Response", railX - 12, centerY + 4);
    pen.restore();
  }

  if (reducedMotion.matches) {
    trafficArrow((ports[0] + ports[1]) / 2, 1);
    trafficArrow((ports[1] + ports[2]) / 2, -1);
  } else {
    const route = [0, 1, 2, 1, 0];
    const phase = (elapsed / 1.25) % 4;
    const leg = Math.floor(phase);
    const from = ports[route[leg]];
    const to = ports[route[leg + 1]];
    const progress = (1 - Math.cos(Math.PI * (phase - leg))) / 2;
    trafficArrow(from + (to - from) * progress, Math.sign(to - from));
  }

  function callout(points, label) {
    path(points,edge,null,.85);
    dot(...points[0],2.4,bright);
    const [x,y] = points[points.length-1];
    pen.font = "12px ui-monospace, monospace";
    pen.fillStyle = light ? "#384e71" : "#b2c4de";
    pen.fillText(label,x+7,y+4);
  }
  callout([[376,apiY-20],[417,83],[440,83]],"API layer");
  callout([[395,servicesY+10],[429,188],[451,188]],"Services");
  callout([[390,storageY+15],[427,263],[450,263]],"Storage");
}

function animate(timestamp) {
  if (lastFrame !== null) elapsed += (timestamp - lastFrame) / 1000;
  lastFrame = timestamp;
  drawStack();
  frame = requestAnimationFrame(animate);
}

function syncMotion() {
  cancelAnimationFrame(frame);
  lastFrame = null;
  if (pen && inView && !document.hidden) {
    drawStack();
    if (!reducedMotion.matches) frame = requestAnimationFrame(animate);
  }
}

reducedMotion.addEventListener("change", syncMotion);
document.addEventListener("visibilitychange", syncMotion);
if ("IntersectionObserver" in window) {
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncMotion();
  }).observe(canvas);
}
if ("ResizeObserver" in window) {
  new ResizeObserver(drawStack).observe(canvas);
} else {
  window.addEventListener("resize", drawStack);
}
syncMotion();
