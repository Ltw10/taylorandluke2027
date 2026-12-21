(function () {
  const board = document.querySelector("[data-story-board]");
  const svg = document.querySelector("[data-story-path]");
  if (!board || !svg) return;

  const grid = board.querySelector(".story-grid");
  const items = [...grid.querySelectorAll(".story-polaroid")];

  function clearPlacement() {
    items.forEach((item) => {
      item.style.gridColumn = "";
      item.style.gridRow = "";
    });
  }

  function columnCount() {
    const columns = getComputedStyle(grid).gridTemplateColumns;
    if (!columns || columns === "none") return 1;
    return columns.split(" ").filter((track) => track && track !== "0px").length;
  }

  function placeItems(cols) {
    items.forEach((item, index) => {
      if (cols === 1) return;

      const row = Math.floor(index / cols);
      const offset = index % cols;
      const column = row % 2 === 0 ? offset : cols - 1 - offset;
      item.style.gridColumn = String(column + 1);
      item.style.gridRow = String(row + 1);
    });
  }

  function photoPoints() {
    const boardBox = board.getBoundingClientRect();
    return [...board.querySelectorAll(".story-photo")].map((photo) => {
      const box = photo.getBoundingClientRect();
      return {
        x: box.left + box.width / 2 - boardBox.left,
        y: box.top + box.height / 2 - boardBox.top,
      };
    });
  }

  function pathFrom(points, cols, width) {
    if (points.length < 2) return "";

    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

    for (let i = 1; i < points.length; i += 1) {
      const prev = points[i - 1];
      const curr = points[i];
      const sameRow = Math.abs(prev.y - curr.y) < 48;

      if (cols === 1 || sameRow) {
        d += ` L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
        continue;
      }

      const bulge = prev.x > width / 2 ? 42 : -42;
      d += ` C ${(prev.x + bulge).toFixed(1)} ${prev.y.toFixed(1)}, ${(curr.x + bulge).toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }

    return d;
  }

  function draw() {
    clearPlacement();
    const cols = columnCount();
    placeItems(cols);

    const box = board.getBoundingClientRect();
    const points = photoPoints();
    const d = pathFrom(points, cols, box.width);

    svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    svg.setAttribute("width", String(box.width));
    svg.setAttribute("height", String(box.height));
    svg.innerHTML = d
      ? `<path d="${d}" fill="none" stroke="rgba(255,255,255,0.82)" stroke-width="1.7" stroke-dasharray="5 8" stroke-linecap="round"></path>`
      : "";
  }

  const observer = new ResizeObserver(draw);
  observer.observe(board);
  window.addEventListener("load", draw);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(draw);
  }
  draw();
})();
