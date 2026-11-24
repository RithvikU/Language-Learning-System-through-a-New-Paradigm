import golf from "./modules/golf.json" with { type: "json" };
import kitchenZh from "./modules/kitchen-zh.json" with { type: "json" };
import kitchen from "./modules/kitchen.json" with { type: "json" };
import { createStaticContentSource } from "./static-source.ts";

/** Raw module documents bundled with the app. Add new modules here. */
export const bundledModules: readonly unknown[] = [kitchen, kitchenZh, golf];

export { createStaticContentSource };

/** Content source backed by the bundled modules. */
export const createBundledContentSource = () => createStaticContentSource(bundledModules);
