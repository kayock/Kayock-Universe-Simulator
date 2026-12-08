# Rebuilding Cinematic View
This is an integration of algometrix’s MIT-licensed [blackhole-sim](https://github.com/algometrix/blackhole-sim), pinned to commit `0ee5541ec4ffcd9ca708f37c080bf00b7f3ef6d1`. The upstream renderer, simulation, and shaders are unchanged; the patch adds a preset picker, lab navigation, the WebGL2 fallback, and browser zoom permission.

Clone that source, check out the pinned commit, apply `kayock-integration.patch`, install the locked development dependencies with `npm ci`, then run `npm run build`. The build emits a single JavaScript module. From the lab folder, run `python cinematic-source/inline-build.py /path/to/blackhole-sim/dist/index.html cinematic.html` to inline the module and rebuild the offline preview. The inline module has no external imports or assets; this is what allows opening it directly from disk. Keep `CINEMATIC-NOTICES.txt` next to it.

The upstream [theory notes](https://github.com/algometrix/blackhole-sim/blob/0ee5541ec4ffcd9ca708f37c080bf00b7f3ef6d1/docs/THEORY.md) explain where the renderer uses GR and where its other simulations use approximations.
