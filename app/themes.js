// The palettes a person can pick in Settings. The ids match the themes in
// design/tokens.json; an empty id is the base palette, Midnight. The names
// and details go through tr() where they are shown.
const themes = [
  { id: "", name: "Midnight", detail: "Night blue. The default." },
  { id: "forest", name: "Forest", detail: "Deep teal." },
  { id: "graphite", name: "Graphite", detail: "Neutral grey." },
  { id: "ocean", name: "Ocean", detail: "Sea blue." },
  { id: "plum", name: "Plum", detail: "Violet." },
];
const isTheme = (value) => themes.some((t) => t.id === value);
module.exports = { themes, isTheme };
