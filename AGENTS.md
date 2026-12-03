# Instructions for AI agents

## Behavior

- **Never edit code and never run builds, tests or other commands that modify the working tree unless the user explicitly asks for it.**
- Do not infer implicit requests. A bug report, error message, failing test, question or discussion is NOT a request to change anything. Only an explicit instruction (e.g. "fix it", "apply", "make the change") authorizes edits. When in doubt, ask.
- Before proposing any change, analyze the problem and describe the proposed fix (what, where, why, side effects).
- Ask the user for confirmation before applying changes. Read-only investigation (reading files, searching) is always fine.
- Do not commit or push unless explicitly requested.
- User can modify files, always use check state before edit

## Normative documents

- The BCF-XML specification is the source of truth: https://github.com/buildingSMART/BCF-XML (schemas, documentation, examples for BCF 2.1 and 3.0).
- Take it into account for every change: check required/optional elements, default values and differences between BCF 2.1 and 3.0 before changing reading, writing, validation or API behavior.

## Architecture

1. **Layers**
   - Native C++ engine (`bcfEngine`) with a plain C ABI (`bcfEngine.h`, exported functions `bcf*`). Internal implementation classes live in `bcfEngine/Implementation`.
   - Language wrappers on top of the C ABI: C# (`RDF.BCF`) and TypeScript/WebAssembly (`TSExample`, `emscripten`). Any API change must be reflected consistently in the C header, the C++ interface (`bcfAPI.h`), and both wrappers, plus tests/examples.
   - The C ABI must stay stable and free of C++ types; keep backward compatibility of existing functions.
2. **Multi-platform support**
   - The code must build and work on Windows, Linux, macOS and WebAssembly (Emscripten). Avoid platform-specific APIs outside dedicated abstraction code; keep source files portable (standard C++, no compiler-specific extensions without guards).
3. **Internal model is BCF 3.0**
   - All data is held in memory in the BCF 3.0 model. Files of older versions (2.1) are converted to this model on reading; on writing, the model is converted to the requested version.
   - Do not add version-specific storage to the model; handle version differences in read/write code only.
