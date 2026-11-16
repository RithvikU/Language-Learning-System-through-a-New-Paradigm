import { registerBuiltInDiagrams } from "./renderers/index.ts";

registerBuiltInDiagrams();

export { Diagram, DIAGRAM_ASPECT_RATIO, type DiagramProps } from "./diagram.tsx";
export {
  diagramPlaysWithReducedMotion,
  hasDiagramRenderer,
  registerDiagram,
  registeredDiagramKinds,
  renderDiagram,
  type RegisterDiagramOptions,
} from "./registry.ts";
export type { DiagramRenderer, DiagramRendererProps } from "./types.ts";
