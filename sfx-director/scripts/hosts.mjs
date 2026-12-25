/** The editions of the plugin. One source: only the layer that talks to the host is exchanged. */
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";

export const HOSTS = {
  premiere: { dist: "dist", file: "SFX-Director" },
  aftereffects: { dist: "dist-ae", file: "SFX-Director-AfterEffects-Beta", manifest: { id: "com.mamzzone.sfxdirector.ae", host: { app: "aftereffects", minVersion: "27.1.0" } } },
  // After Effects before 27.1 knows only the older kind of panel: a browser with Node, talking to a script.
  cep: { dist: "dist-cep", file: "SFX-Director-AfterEffects", cep: true, entry: "src/cep/index.js" },
};
export const EDITIONS = Object.keys(HOSTS);

/**
 * Every module in src/premiere has a counterpart of the same name in
 * src/aftereffects. The older panel shares what does not touch the host, and
 * has its own version of the rest in src/cep.
 */
export const useHost = (host) => ({
  name: "host",
  setup(b) {
    if (host !== "premiere") b.onResolve({ filter: /^\.{1,2}\// }, (a) => {
      const path = resolve(a.resolveDir || dirname(a.importer), a.path);
      if (!/[\\/]src[\\/](premiere|aftereffects)[\\/]/.test(path)) return undefined;
      const from = (folder) => path.replace(/([\\/]src[\\/])(premiere|aftereffects)([\\/])/, `$1${folder}$3`);
      // A module of src/cep that builds on its counterpart really means that one.
      const other = host === "cep" && existsSync(from("cep")) && !/[\\/]src[\\/]cep[\\/]/.test(a.importer) ? from("cep") : from("aftereffects");
      if (!existsSync(other)) return { errors: [{ text: `${host} has no counterpart for ${a.path}` }] };
      return { path: other };
    });
  },
});
