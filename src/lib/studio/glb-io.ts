import { WebIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

/**
 * Reads and writes .glb files in the browser. Knows every material extension: without that, gltf-transform silently
 * drops them, and a glass lid (KHR_materials_transmission) would come out as solid white plastic.
 */
export const gltfIo = () => new WebIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
