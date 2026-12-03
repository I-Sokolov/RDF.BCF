// Force-included when compiling the IFC engine sources.
// The engine marks all its API with EMSCRIPTEN_KEEPALIVE, which exports ~560 functions (sdai*, engi*, owl*, ...).
// BCF needs them only internally, so they must not be exported from RDF.BCF.wasm; this lets the linker drop unused code.
#include <emscripten/emscripten.h>

#undef EMSCRIPTEN_KEEPALIVE
#define EMSCRIPTEN_KEEPALIVE
