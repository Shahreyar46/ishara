sky.on("mark", (name) => {
  if (name !== "press") return;
  const svg = document.querySelector("svg");
  svg.classList.remove("press");
  svg.getBoundingClientRect();
  svg.classList.add("press");
});
