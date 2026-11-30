# Repo Contract

Stack pack: `hackathon-web`.
Primary directories: frontend, backend, docs.
The stack pack is a starter: begin from its layout, toolchain, preview shape and quality gates. Where the approved spec or design asks for something else (another framework or none, no database, another kind of product), follow the approved documents and change the scaffold to match: replace or remove what does not fit, never build the product twice to satisfy both. Keep everything the documents do not contradict, and say in your report what you changed in the pack and why.
The pack's toolchain versions are a starting point too. Where the documents or the repository name a version (an interpreter, a runtime, a package manager: `requires-python`, `.python-version`, `engines`, `.nvmrc`, `go.mod`), set that version in the project's own environment file (`devenv.nix`) and commit the environment's lock file with it, so every later run builds on the versions this project asked for and not on whatever the sandbox image carries that day.
Modules the pack ships (listed under "Provided modules" in the pack's AGENTS.md, for example login and logout) are already built and tested: use them and extend them, never write a second version of what they do.Run the declared checks.
