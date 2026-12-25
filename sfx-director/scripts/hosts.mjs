/** The two editions of the plugin. One source: only the layer that talks to the host is exchanged. */
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";

export const HOSTS = {
  premiere: { dist: "dist", file: "SFX-Director" },
  aftereffects: { dist: "dist-ae", file: "SFX-Director-AfterEffects", manifest: { id: "com.mamzzone.sfxdirector.ae", host: { app: "aftereffects", minVersion: "27.1.0" } } },
};

/** Every module in src/premiere has a counterpart of the same name in src/aftereffects. */
export const useHost = (host) => ({
  name: "host",
  setup(b) {
    if (host !== "premiere") b.onResolve({ filter: /^\.{1,2}\// }, (a) => {
      const path = resolve(a.resolveDir || dirname(a.importer), a.path);
      if (!/[\\/]src[\\/]premiere[\\/]/.test(path)) return undefined;
      const other = path.replace(/([\\/]src[\\/])premiere([\\/])/, `$1${host}$2`);
      if (!existsSync(other)) return { errors: [{ text: `${host} has no counterpart for ${a.path}` }] };
      return { path: other };
    });
  },
});
