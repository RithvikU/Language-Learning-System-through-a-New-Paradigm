import { registerBuiltInDiagrams } from "./renderers/index.ts";

registerBuiltInDiagrams();

export { Diagram, DIAGRAM_ASPECT_RATIO, type DiagramProps } from "./diagram.tsx";
export {
  hasDiagramRenderer,
  registerDiagram,
  registeredDiagramKinds,
  renderDiagram,
} from "./registry.ts";
export type { DiagramRenderer, DiagramRendererProps } from "./types.ts";
