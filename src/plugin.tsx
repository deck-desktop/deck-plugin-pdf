// PDF — a viewer and editor for PDFs, as a Deck plugin.
//
// `opens` makes Deck hand this plugin every .pdf it is asked to open, each in a tab of its own
// showing `PaneView` with the file. The default export is the PDF tab from the + picker.
import { lazy, Suspense } from "react";
import Home from "./Home";

// The viewer brings PDF.js, most of this 5MB bundle. Imported on the first PDF opened rather than
// with the plugin, so Deck does not run it at every start: a plugin is one file, but esbuild still
// defers a module reached only through import() until that import runs.
let pdf: typeof import("./pdfjs") | undefined;
const Viewer = lazy(() => import("./Viewer").then(async (m) => {
  pdf = await import("./pdfjs");
  return { default: m.Viewer };
}));

export default Home;

export const opens = [".pdf"];

/** A PDF in a pane; without one (picked from "open as pane"), the same page as the PDF tab. */
export function PaneView({ file }: { file?: string }) {
  return file ? <Suspense fallback={null}><Viewer key={file} file={file} /></Suspense> : <Home />;
}

// Defaults only; a rebinding in Settings > Keybindings wins. They hold while a PDF pane has focus.
export const keybindings = () => [
  { id: "save", title: "Save the PDF", defaultChord: "ctrl+s" },
  { id: "save-as", title: "Save the PDF as…", defaultChord: "ctrl+shift+s" },
  { id: "find", title: "Find in the PDF", defaultChord: "ctrl+f" },
  { id: "zoom-in", title: "Zoom in", defaultChord: "ctrl+=" },
  { id: "zoom-out", title: "Zoom out", defaultChord: "ctrl+-" },
  { id: "fit-width", title: "Fit the page width", defaultChord: "ctrl+0" },
  { id: "next-page", title: "Next page", defaultChord: "pagedown" },
  { id: "prev-page", title: "Previous page", defaultChord: "pageup" },
  { id: "undo", title: "Undo the last change", defaultChord: "ctrl+z" },
  { id: "redo", title: "Redo", defaultChord: "ctrl+y" },
];

export function dispose() { pdf?.stopWorker(); }

// Its tab on Deck's phone app: the PDFs opened lately or in Downloads, read on the phone (mobile/Mobile.tsx).
export { Mobile } from "./mobile/Mobile";
