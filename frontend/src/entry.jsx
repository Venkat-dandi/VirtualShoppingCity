const guide = new URLSearchParams(location.search).get("view") === "guide";
const container = document.getElementById("root");
const status = container.querySelector("[role=status]");
status.textContent = guide ? "Loading walkthrough…" : "Loading Market Street…";

// Fetch the selected experience alongside React DOM on the first navigation.
const loadExperience = {
  guide: () => import("./Walkthrough.jsx"),
  game: () => import("./main.jsx")
};
Promise.all([
  loadExperience[guide ? "guide" : "game"](),
  import("react-dom/client"),
  import("react")
]).then(([{default: Experience}, {createRoot}, {createElement}]) => {
  createRoot(container).render(createElement(Experience));
}).catch(() => {
  status.textContent = "Loading failed. Refresh to try again.";
});
