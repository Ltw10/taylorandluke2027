(function () {
  const node = document.querySelector("[data-countdown]");
  if (!node) return;

  const parts = (node.dataset.countdown || "").split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !part)) return;

  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((target.getTime() - today.getTime()) / 86400000);

  if (days > 1) node.textContent = days + " days to go";
  else if (days === 1) node.textContent = "Tomorrow";
  else if (days === 0) node.textContent = "Today";
})();
